"""Convert the first audio stream to a seekable WAV and emit JSON lines."""
import errno
import gc
import hashlib
import shutil
import json
import os
import ctypes
from math import isfinite
import re
from pathlib import Path
import site
import sys
import wave


def emit(kind, **fields):
    print(json.dumps({"kind": kind, **fields}, ensure_ascii=True), flush=True)


def _refresh_windows_env_dirs():
    """Read fresh PATH and CUDA_PATH* entries from the Windows registry.

    A running desktop app keeps the environment snapshot from before CUDA was
    installed, so re-detecting CUDA without restarting needs the live registry.
    """
    import winreg

    cuda_dirs = []
    path_dirs = []
    roots = (
        (winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Control\Session Manager\Environment"),
        (winreg.HKEY_CURRENT_USER, r"Environment"),
    )
    for hive, subkey in roots:
        try:
            with winreg.OpenKey(hive, subkey) as key:
                index = 0
                while True:
                    try:
                        name, value, _ = winreg.EnumValue(key, index)
                    except OSError:
                        break
                    index += 1
                    if not isinstance(value, str) or not value.strip():
                        continue
                    upper = name.upper()
                    if upper.startswith("CUDA_PATH"):
                        base = Path(os.path.expandvars(value.strip()))
                        for candidate in (base / "bin", base / "bin" / "x64", base):
                            if candidate.is_dir():
                                cuda_dirs.append(str(candidate))
                    elif upper == "PATH":
                        for entry in value.split(os.pathsep):
                            expanded = os.path.expandvars(entry.strip().strip('"'))
                            if expanded:
                                path_dirs.append(expanded)
        except OSError:
            continue
    return cuda_dirs, path_dirs


def configure_dll_search():
    handles = []
    if os.name == "nt":
        seen_dll_dirs = set()
        current_path = os.environ.get("PATH", "")
        seen_path = {
            os.path.normcase(os.path.normpath(p))
            for p in current_path.split(os.pathsep)
            if p
        }

        def add_dir(folder_str, *, add_dll=True):
            folder = Path(folder_str)
            if not folder.is_dir():
                return
            norm = os.path.normcase(os.path.normpath(str(folder)))
            if norm not in seen_path:
                os.environ["PATH"] = str(folder) + os.pathsep + os.environ.get("PATH", "")
                seen_path.add(norm)
            if add_dll and norm not in seen_dll_dirs:
                try:
                    handles.append(os.add_dll_directory(str(folder)))
                    seen_dll_dirs.add(norm)
                except OSError:
                    pass

        roots = site.getsitepackages()
        local = os.environ.get("LOCALAPPDATA")
        # Reuse the existing MONO.STT runtime when the installer omits CUDA DLLs.
        if local:
            roots.append(str(Path(local) / "InkVoice" / "runtime" / "Lib" / "site-packages"))
        for root in dict.fromkeys(roots):
            for folder in Path(root).glob("nvidia/*/bin"):
                add_dir(folder)
        program_files = os.environ.get("ProgramFiles")
        if program_files:
            toolkit = Path(program_files) / "NVIDIA GPU Computing Toolkit" / "CUDA"
            for pattern in ("v12.*/bin", "v12.*/bin/x64"):
                for folder in sorted(toolkit.glob(pattern), reverse=True):
                    add_dir(folder)
        reg_cuda_dirs, reg_path_dirs = _refresh_windows_env_dirs()
        for folder in reg_cuda_dirs:
            add_dir(folder)
        for folder in reg_path_dirs:
            add_dir(folder, add_dll="cuda" in folder.lower())
    return handles


def cuda_modes():
    import ctranslate2

    preference = ("int8_float16", "int8_float32", "float16", "float32")
    devices = []
    for index in range(ctranslate2.get_cuda_device_count()):
        supported = ctranslate2.get_supported_compute_types("cuda", index)
        mode = next((mode for mode in preference if mode in supported), None)
        if mode:
            devices.append((index, mode))
    if not devices:
        raise RuntimeError("推理引擎未找到可用的 CUDA 设备")
    if os.name == "nt":
        try:
            ctypes.WinDLL("cublas64_12.dll", winmode=0x00001000)
        except OSError:
            # Also accept libraries installed system-wide or found on PATH.
            try:
                ctypes.WinDLL("cublas64_12.dll", winmode=0)
            except OSError as error:
                raise RuntimeError("缺少 CUDA 12 cuBLAS 运行库（cublas64_12.dll）") from error
    return devices


def probe_cuda():
    try:
        devices = cuda_modes()
        return {"cudaAvailable": True, "computeTypes": sorted({mode for _, mode in devices})}
    except (ImportError, OSError, RuntimeError, ValueError) as error:
        return {"cudaAvailable": False, "reason": str(error)}


def probe_runtime():
    import av
    import ctranslate2
    import numpy
    import onnxruntime
    import faster_whisper

    from opencc import OpenCC
    if sys.platform == "darwin":
        import mlx.core as mx
        # Hosted macOS runners can package the runtime without a Metal device.
        metal_available = mx.metal.is_available()
    else:
        metal_available = False
    if OpenCC("t2s").convert("繁體") != "繁体":
        raise RuntimeError("繁简转换字典不可用")
    return {"av": av.__version__, "ctranslate2": ctranslate2.__version__,
            "numpy": numpy.__version__, "onnxruntime": onnxruntime.__version__,
            "fasterWhisper": faster_whisper.__version__, "metalAvailable": metal_available}


_ASCII_LOWERCASE = str.maketrans("ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz")


def transcription_terms(options):
    replacements = {}
    hints = {}
    for term in options.get("terms") or []:
        original = term.get("from", "").strip()
        corrected = term.get("to", "").strip()
        if corrected:
            hints[corrected] = None
            if original and original != corrected:
                replacements[original.translate(_ASCII_LOWERCASE)] = corrected
            elif not original and corrected.isascii() and any(ch.isalpha() for ch in corrected):
                # Normalize casing for ASCII-only hint terms (e.g. paraformer emits lowercase 'whisper' -> 'Whisper').
                replacements.setdefault(corrected.translate(_ASCII_LOWERCASE), corrected)
    originals = sorted(replacements, key=len, reverse=True)
    pattern = re.compile("|".join(map(re.escape, originals)), re.IGNORECASE | re.ASCII) if originals else None
    return ", ".join(hints) or None, pattern, replacements


SAMPLE_RATE = 16000
DISK_RESERVE = 128 * 1024 * 1024
MAX_WAV_DATA = (1 << 32) - 64
RESUME_OVERLAP = 12
CPU_WINDOW_THRESHOLD_SEC = 600.0
CPU_WINDOW_SEC = 300.0
CPU_WINDOW_OVERLAP_SEC = 2.0
CPU_WINDOW_SEARCH_RADIUS_SEC = 15.0
CT_PUNC_NAME = "ct-punc.int8.onnx"
CT_PUNC_SIZE = 75_519_198
CT_PUNC_SHA256 = "65a3fb9f5ad7bfb96bf69e0dc4481df97f6ee60513c1d94ce981ba6effd524b1"


def effective_cpu_threads(options, platform=None, cpu_count=None):
    plat = sys.platform if platform is None else platform
    cores = (os.cpu_count() or 4) if cpu_count is None else max(1, int(cpu_count))
    default_threads = 4 if plat == "darwin" else 8
    requested = max(1, int(options.get("cpuThreads", default_threads)))
    if plat == "darwin":
        cap = 4 if cores <= 10 else max(4, cores // 2)
        return min(requested, cap)
    return requested


def configure_worker_limits(options):
    threads = effective_cpu_threads(options)
    if sys.platform == "darwin":
        for var in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "VECLIB_MAXIMUM_THREADS"):
            os.environ[var] = str(threads)
        try:
            os.nice(10)
        except OSError:
            pass
    return threads


def find_quiet_split(wav_path, target_sec, duration, search_radius=CPU_WINDOW_SEARCH_RADIUS_SEC):
    """Find the quietest ~300ms pause near target_sec so windows split between sentences."""
    import numpy as np

    lo = max(0.0, target_sec - search_radius)
    hi = min(duration, target_sec + search_radius)
    if hi - lo < 0.6:
        return target_sec
    start_sec, audio = read_wav_window(wav_path, lo, hi)
    step = int(0.05 * SAMPLE_RATE)       # 50ms hop
    win_blocks = 6                        # 300ms silence window
    n_blocks = audio.size // step
    if n_blocks <= win_blocks:
        return target_sec
    energies = (audio[: n_blocks * step].reshape(n_blocks, step) ** 2).mean(axis=1)
    csum = np.concatenate(([0.0], np.cumsum(energies, dtype=np.float64)))
    rolling = (csum[win_blocks:] - csum[:-win_blocks]) / win_blocks
    best_idx = int(np.argmin(rolling))
    return start_sec + (best_idx + win_blocks / 2.0) * 0.05


def plan_audio_windows(duration, boundary=0.0, window_sec=CPU_WINDOW_SEC, overlap_sec=CPU_WINDOW_OVERLAP_SEC,
                       split_finder=None):
    start = max(0.0, boundary - RESUME_OVERLAP) if boundary > 0 else 0.0
    if start >= duration:
        return []
    windows = []
    cursor = start
    while cursor < duration:
        target = cursor + window_sec
        if target >= duration - 15.0:
            windows.append((cursor, duration))
            break
        split_at = split_finder(target) if split_finder else target
        split_at = max(cursor + 30.0, min(duration, float(split_at)))
        windows.append((cursor, split_at))
        if split_at >= duration:
            break
        cursor = max(cursor + 1.0, split_at - overlap_sec)
    return windows


def read_wav_window(wav_path, start_sec, end_sec):
    import numpy as np

    with wave.open(str(wav_path), "rb") as wav:
        total_frames = wav.getnframes()
        start_frame = max(0, min(total_frames, int(round(start_sec * SAMPLE_RATE))))
        end_frame = max(start_frame, min(total_frames, int(round(end_sec * SAMPLE_RATE))))
        wav.setpos(start_frame)
        samples = np.frombuffer(wav.readframes(end_frame - start_frame), dtype="<i2")
    audio = samples.astype(np.float32)
    del samples
    audio /= 32768.0
    return start_frame / SAMPLE_RATE, audio


def trim_overlap(segment, offset, boundary, previous, display_text=str):
    """Align a segment that straddles the last committed audio timestamp."""
    start, end = segment.start + offset, segment.end + offset
    if end <= boundary:
        return None
    if start >= boundary:
        return start, end, segment.text.strip(), segment.words or []
    words = segment.words or []
    normalize = lambda text: "".join(char.casefold() for char in text if char.isalnum())
    suffix = normalize(previous)
    prefix = ""
    matched = 0
    for index, word in enumerate(words):
        if word.end + offset > boundary + 0.6:
            break
        prefix += word.word
        candidate = normalize(display_text(prefix))
        if len(candidate) >= 2 and suffix.endswith(candidate):
            matched = index + 1
    if matched:
        words = words[matched:]
    elif words:
        words = [word for word in words if (word.start + word.end) / 2 + offset >= boundary]
    if not words:
        return None
    return max(boundary, words[0].start + offset), end, "".join(word.word for word in words).strip(), words


def timed_words(words, offset, start, end, text, convert):
    items = []
    for word in words:
        begin = max(start, word.start + offset)
        finish = min(end, max(begin, word.end + offset))
        if begin <= finish and isfinite(begin) and isfinite(finish):
            items.append(dict(text=convert(word.word), startSec=begin, endSec=finish))
    if not items:
        return []
    items[0]["text"] = items[0]["text"].lstrip()
    items[-1]["text"] = items[-1]["text"].rstrip()
    return items if "".join(item["text"] for item in items) == text else []


def correct_timed_words(text, words, pattern, replacements):
    if pattern is None:
        return text, words
    if not words or "".join(word["text"] for word in words) != text:
        return pattern.sub(lambda match: replacements[match.group().translate(_ASCII_LOWERCASE)], text), []
    matches = list(pattern.finditer(text))
    if not matches:
        return text, words

    # Source offsets refer to the original display text, even when replacements change its length.
    # Each interval is consumed once, preserving intact model words verbatim.
    source = iter(word for word in words if word["text"])
    word = next(source, None)
    word_start = 0
    position = 0
    corrected = []

    def consume(stop, preserve):
        nonlocal position, word, word_start
        first_time = last_time = None
        while position < stop:
            size = len(word["text"])
            word_end = word_start + size
            portion_end = min(stop, word_end)
            if preserve and position == word_start and portion_end == word_end:
                corrected.append(word)
            else:
                start, end = word["startSec"], word["endSec"]
                scale = (end - start) / size
                begin = start if position == word_start else start + (position - word_start) * scale
                finish = end if portion_end == word_end else start + (portion_end - word_start) * scale
                if first_time is None:
                    first_time = begin
                last_time = finish
                if preserve:
                    corrected.append(dict(text=text[position:portion_end], startSec=begin,
                                          endSec=finish, estimated=True))
            position = portion_end
            if position == word_end:
                word = next(source, None)
                word_start = word_end
        return first_time, last_time

    for match in matches:
        consume(match.start(), preserve=True)
        begin, finish = consume(match.end(), preserve=False)
        corrected.append(dict(text=replacements[match.group().translate(_ASCII_LOWERCASE)], startSec=begin,
                              endSec=max(begin, finish), estimated=True))
    consume(len(text), preserve=True)
    return "".join(word["text"] for word in corrected), corrected


def verify_model_file(folder, name, size, digest):
    path = folder / name
    if not path.is_file():
        raise ValueError(f"缺少模型文件：{path}")
    if path.stat().st_size != size:
        raise ValueError(f"模型文件大小不匹配：{path}")
    with path.open("rb") as file:
        if hashlib.file_digest(file, "sha256").hexdigest() != digest:
            raise ValueError(f"模型文件 SHA-256 校验失败：{path}")


MLX_MODELS = {
    "faster-whisper-large-v3-turbo": (
        (268, "b34fc29e4e11e0a25e812775dd67f4dd16fc2c8eb43d28ae25ff7d660ecb6379"),
        ("weights.safetensors", 1613977612, "951ed3fc1203e6a62467abb2144a96ce7eafca8fa77e3704fdb8635ff3e7f8a6"),
    ),
    "faster-whisper-large-v3": (
        (269, "34982ce6ae286095000f82ae9583b3431639e8b092bf60c961f203745e6500e3"),
        ("weights.npz", 3083520416, "05ff791ce3630fae47e7c51004e9666204d786246ec07cac6110af768099b40d"),
    ),
}


class ResumeInterrupted(RuntimeError):
    pass


def check_mac_memory_pressure():
    # Darwin exposes the same normal/warn/critical levels as memory-pressure events.
    level = ctypes.c_int()
    size = ctypes.c_size_t(ctypes.sizeof(level))
    rc = ctypes.CDLL(None).sysctlbyname(b"kern.memorystatus_vm_pressure_level",
                                        ctypes.byref(level), ctypes.byref(size), None, 0)
    if rc == 0 and level.value >= 4:
        raise RuntimeError("macOS 内存压力过高，已停止转录。请退出占用内存较多的应用后重试。")


def mac_whisper_chunks(audio, boundary):
    import numpy as np

    with wave.open(str(audio), "rb") as wav:
        frame = max(0, int((boundary - RESUME_OVERLAP) * SAMPLE_RATE))
        total = wav.getnframes()
        while frame < total:
            check_mac_memory_pressure()
            wav.setpos(frame)
            pcm = np.frombuffer(wav.readframes(60 * SAMPLE_RATE), dtype="<i2")
            count = len(pcm)
            if not count:
                raise ValueError("音轨提前结束，请重新导入文件")
            if frame + count < total:
                # Prefer a quiet 20 ms interval within the last two seconds.
                width = SAMPLE_RATE // 50
                tail = pcm[-2 * SAMPLE_RATE:].astype(np.float32).reshape(-1, width)
                quiet = int(np.argmin(np.mean(tail * tail, axis=1)))
                count -= tail.size - quiet * width - width // 2
            samples = pcm[:count].astype(np.float32)
            samples /= 32768.0
            yield frame / SAMPLE_RATE, samples, (frame + count) / SAMPLE_RATE
            frame += count


def recognize(audio, model_dir, device, duration, options, compute_type="int8", device_index=0):
    label = f"CUDA · {compute_type}" if device == "cuda" else ("Apple Metal" if device == "metal" else "CPU")
    emit("reset")
    boundary = options.get("_resumeAt", 0)
    if boundary:
        emit("status", message=f"从检查点继续 · {label} · {min(99, int(100 * boundary / duration))}%")
    else:
        emit("status", message=f"加载模型 · {label}")
    hotwords, correction_pattern, replacements = transcription_terms(options)
    mac_windows = sys.platform == "darwin"
    if mac_windows:
        check_mac_memory_pressure()
    use_windows = mac_windows or (
        device == "cpu"
        and isinstance(audio, (str, Path))
        and (duration - boundary) > CPU_WINDOW_THRESHOLD_SEC
    )
    offset = 0.0
    model_audio = str(audio)
    if boundary > 0 and not use_windows:
        import numpy as np
        with wave.open(str(audio), "rb") as wav:
            frame = max(0, int((boundary - RESUME_OVERLAP) * SAMPLE_RATE))
            wav.setpos(frame)
            offset = frame / SAMPLE_RATE
            samples = np.frombuffer(wav.readframes(wav.getnframes() - frame), dtype="<i2")
        model_audio = samples.astype(np.float32)
        del samples
        model_audio /= 32768.0
    requested_language = options.get("language")
    language = options.get("_resumeLanguage") or (requested_language if requested_language in {"zh", "en", "ja"} else None)
    prompt = "以下是普通话录音的简体中文逐字稿，保留口语内容并使用中文标点。" if language == "zh" else None
    if device == "metal":
        import mlx.core as mx
        import mlx_whisper
        import numpy as np
        from types import SimpleNamespace

        if hasattr(mx, "set_cache_limit"):
            mx.set_cache_limit(512 * 1024 * 1024)
        mlx_dir = model_dir.parent / (model_dir.name + "-mlx")
        config, weights = MLX_MODELS[model_dir.name]
        verify_model_file(mlx_dir, "config.json", *config)
        verify_model_file(mlx_dir, *weights)
        for other in ("model.safetensors", "weights.safetensors", "weights.npz"):
            if other != weights[0] and (mlx_dir / other).exists():
                raise ValueError(f"请移除当前 MLX 模型目录里的其他权重文件：{other}")
        def decode_metal(samples, language):
            try:
                transcription = mlx_whisper.transcribe(
                    samples, path_or_hf_repo=str(mlx_dir), language=language, verbose=None,
                    initial_prompt=" ".join(value for value in (prompt, hotwords) if value) or None,
                    word_timestamps=True,
                )
            finally:
                if hasattr(mx, "clear_cache"):
                    mx.clear_cache()
            info = SimpleNamespace(language=transcription["language"])
            segments = (SimpleNamespace(start=row["start"], end=row["end"], text=row["text"],
                                        words=[SimpleNamespace(**word) for word in row.get("words", [])])
                        for row in transcription["segments"])
            return segments, info
    else:
        from faster_whisper import WhisperModel
        threads = effective_cpu_threads(options)
        model = WhisperModel(str(model_dir), device=device, device_index=device_index,
                             compute_type=compute_type,
                             local_files_only=True, cpu_threads=threads)
        if not use_windows:
            segments, info = model.transcribe(model_audio, beam_size=3, vad_filter=options.get("vadFilter", True),
                                              hotwords=hotwords, language=language,
                                              initial_prompt=prompt, word_timestamps=True)
            emit("language", language=info.language)

    def make_converter(lang):
        if lang == "zh":
            from opencc import OpenCC
            return OpenCC("t2s").convert
        return lambda text: text

    result = None if options.get("_streamSegmentsOnly") else []
    last_progress = -1
    emitted = False
    detected_language = None if use_windows else info.language
    convert = make_converter(detected_language) if detected_language is not None else (lambda text: text)

    def display_text(text):
        return correct_timed_words(convert(text), [], correction_pattern, replacements)[0]

    def process_segments(seg_iter, seg_offset, active_boundary, prev_text, limit=duration):
        nonlocal last_progress, emitted
        last_end = active_boundary
        tail_text = prev_text
        for segment in seg_iter:
            if not isfinite(segment.start) or not isfinite(segment.end):
                continue
            if active_boundary and segment.start + seg_offset < active_boundary:
                row = trim_overlap(segment, seg_offset, active_boundary, tail_text, display_text)
                if row is None:
                    continue
                start, end, text, words = row
            else:
                start, end, text = segment.start + seg_offset, segment.end + seg_offset, segment.text.strip()
                words = segment.words or []
            start, end = max(0.0, start), min(limit, end)
            if start >= end:
                continue
            if text:
                text = convert(text)
                aligned = timed_words(words, seg_offset, start, end, text, convert)
                text, aligned = correct_timed_words(text, aligned, correction_pattern, replacements)
                row = dict(start=start, end=end, text=text, words=aligned)
                if result is not None:
                    result.append(row)
                emit("segment", **row)
                emitted = True
                last_end = max(last_end, end)
                tail_text = text
            progress = min(99, int(100 * end / duration))
            if progress > last_progress:
                emit("status", message=f"正在转写 · {label} · {progress}%")
                last_progress = progress
        return last_end, tail_text

    try:
        if use_windows:
            active_boundary = boundary
            tail_text = options.get("_resumeText", "")
            if mac_windows:
                chunks = mac_whisper_chunks(audio, boundary)
            else:
                windows = plan_audio_windows(
                    duration, boundary,
                    split_finder=lambda target: find_quiet_split(audio, target, duration),
                )
                chunks = ((*read_wav_window(audio, start, end), end) for start, end in windows)
            for win_offset, win_audio, win_end in chunks:
                if device == "metal":
                    win_segments, win_info = decode_metal(win_audio, detected_language or language)
                else:
                    win_segments, win_info = model.transcribe(
                        win_audio, beam_size=3, vad_filter=options.get("vadFilter", True),
                        hotwords=hotwords, language=detected_language or language,
                        initial_prompt=prompt, word_timestamps=True,
                    )
                if detected_language is None:
                    detected_language = win_info.language
                    emit("language", language=detected_language)
                    convert = make_converter(detected_language)
                active_boundary, tail_text = process_segments(win_segments, win_offset, active_boundary, tail_text, win_end)
                del win_audio
                gc.collect()
                win_progress = min(99, int(100 * win_end / duration))
                if win_progress > last_progress:
                    emit("status", message=f"正在转写 · {label} · {win_progress}%")
                    last_progress = win_progress
        else:
            process_segments(segments, offset, boundary, options.get("_resumeText", ""))
    except (RuntimeError, ValueError) as error:
        if boundary and emitted:
            raise ResumeInterrupted(str(error)) from error
        raise
    summary = dict(duration=duration, language=detected_language or language or "zh", device=device, computeType=compute_type)
    if result is not None:
        summary["segments"] = result
    return summary


def paraformer_mel_filterbank(num_bins=80, sample_rate=16000, n_fft=512, low_freq=20.0, high_freq=8000.0):
    import numpy as np

    def hz_to_mel(hz):
        return 1127.0 * np.log(1.0 + hz / 700.0)

    num_fft_bins = n_fft // 2 + 1
    fft_bin_width = sample_rate / n_fft
    mel_low = hz_to_mel(low_freq)
    mel_high = hz_to_mel(high_freq)
    mel_delta = (mel_high - mel_low) / (num_bins + 1)
    freqs = np.arange(num_fft_bins, dtype=np.float32) * fft_bin_width
    mels = hz_to_mel(freqs)
    bins = np.zeros((num_bins, num_fft_bins), dtype=np.float32)
    for i in range(num_bins):
        left = mel_low + i * mel_delta
        center = mel_low + (i + 1) * mel_delta
        right = mel_low + (i + 2) * mel_delta
        up = (mels - left) / (center - left)
        down = (right - mels) / (right - center)
        bins[i] = np.maximum(0.0, np.minimum(up, down))
    return bins


def paraformer_fbank(samples_pcm16, mel_bank):
    import numpy as np

    frame_length = 400
    frame_shift = 160
    n_fft = 512
    if samples_pcm16.size < frame_length:
        samples_pcm16 = np.pad(samples_pcm16, (0, frame_length - samples_pcm16.size))
    num_frames = 1 + (samples_pcm16.size - frame_length) // frame_shift
    strides = (samples_pcm16.strides[0] * frame_shift, samples_pcm16.strides[0])
    frames = np.lib.stride_tricks.as_strided(
        samples_pcm16, shape=(num_frames, frame_length), strides=strides
    ).astype(np.float32, copy=True)
    # Kaldi fbank: remove DC offset -> preemphasis 0.97 -> Hamming window -> power spectrum -> Mel log energy
    frames -= frames.mean(axis=1, keepdims=True)
    frames[:, 1:] -= 0.97 * frames[:, :-1]
    frames[:, 0] *= 1.0 - 0.97
    window = np.hamming(frame_length).astype(np.float32)
    frames *= window[None, :]
    spec = np.fft.rfft(frames, n=n_fft, axis=1)
    power = (spec.real ** 2 + spec.imag ** 2).astype(np.float32)
    mel_energy = np.maximum(power @ mel_bank.T, np.finfo(np.float32).eps)
    return np.log(mel_energy).astype(np.float32)


def paraformer_lfr(feats, lfr_m=7, lfr_n=6):
    import numpy as np

    t_in, dim = feats.shape
    t_lfr = int(np.ceil(t_in / lfr_n))
    left_pad = np.repeat(feats[0:1], (lfr_m - 1) // 2, axis=0)
    padded = np.vstack([left_pad, feats])
    total_len = padded.shape[0]
    out = np.empty((t_lfr, dim * lfr_m), dtype=np.float32)
    for i in range(t_lfr):
        start = i * lfr_n
        end = start + lfr_m
        if end <= total_len:
            out[i] = padded[start:end].reshape(-1)
        else:
            tail = padded[start:total_len]
            pad_count = end - total_len
            pad = np.repeat(padded[-1:], pad_count, axis=0)
            out[i] = np.vstack([tail, pad]).reshape(-1)
    return out


def paraformer_load_tokens(path):
    tokens = {}
    with open(path, "r", encoding="utf-8") as handle:
        for index, line in enumerate(handle):
            parts = line.rstrip("\r\n").split()
            if len(parts) >= 2 and parts[-1].isdigit():
                tokens[int(parts[-1])] = " ".join(parts[:-1])
            elif parts:
                tokens[index] = parts[0]
    return tokens


def paraformer_split_chunks(pcm_float, pcm_int16, sample_rate, use_vad, max_sec=22.0):
    import numpy as np

    total_samples = pcm_int16.size
    if total_samples == 0:
        return []
    raw_spans = []
    if use_vad:
        try:
            from faster_whisper.vad import VadOptions, get_speech_timestamps

            vad_opts = VadOptions(
                min_silence_duration_ms=400,
                speech_pad_ms=200,
                max_speech_duration_s=max_sec,
            )
            stamps = get_speech_timestamps(pcm_float, vad_opts, sampling_rate=sample_rate)
            for item in stamps:
                s = max(0, int(item["start"]))
                e = min(total_samples, int(item["end"]))
                if e - s >= int(0.15 * sample_rate):
                    raw_spans.append((s, e))
        except Exception:
            raw_spans = []
    if not raw_spans:
        raw_spans = [(0, total_samples)]

    max_samples = int(max_sec * sample_rate)
    final_spans = []
    for start, end in raw_spans:
        cursor = start
        while end - cursor > max_samples:
            # Find lowest-energy split point near the target window end.
            search_start = cursor + int(max_samples * 0.75)
            search_end = min(end, cursor + max_samples)
            window = pcm_float[search_start:search_end]
            step = int(0.05 * sample_rate)
            if window.size > step:
                n_blocks = window.size // step
                energies = (window[: n_blocks * step].reshape(n_blocks, step) ** 2).mean(axis=1)
                split_at = search_start + int(np.argmin(energies)) * step
            else:
                split_at = search_end
            final_spans.append((cursor, split_at))
            cursor = split_at
        if end - cursor >= int(0.12 * sample_rate):
            final_spans.append((cursor, end))
    return final_spans


def paraformer_decode_piece(token_ids, tokens_map, chunk_start, chunk_end, alphas=None, frame_shift_sec=0.06):
    # Filter special tokens: <blank>=0, <s>=1, </s>=2, <unk>
    valid_tokens = []
    for tid in token_ids:
        if tid == 2:
            break
        if tid in (0, 1):
            continue
        piece = tokens_map.get(int(tid), "")
        if not piece or piece in ("<blank>", "<s>", "</s>", "<unk>"):
            continue
        valid_tokens.append(piece)
    if not valid_tokens:
        return "", []

    # Merge subword BPE tokens ending with '@@' into whole words while tracking token spans.
    groups = []
    buf = ""
    buf_count = 0
    for piece in valid_tokens:
        if piece.endswith("@@"):
            buf += piece[:-2]
            buf_count += 1
        elif buf:
            groups.append((buf + piece, buf_count + 1))
            buf = ""
            buf_count = 0
        else:
            groups.append((piece, 1))
    if buf:
        groups.append((buf, buf_count))

    # Build display pieces with natural spaces between ASCII words.
    def is_ascii_word(s):
        return bool(s) and s[0].isascii() and s[0].isalnum()

    rendered = []
    for index, (word, count) in enumerate(groups):
        prefix = " " if index > 0 and is_ascii_word(word) and is_ascii_word(groups[index - 1][0]) else ""
        rendered.append((prefix + word, count))

    # Map token-level timestamps via CIF alphas when available, otherwise proportional within chunk.
    token_times = []
    total_tokens = sum(count for _, count in rendered)
    if alphas is not None and len(alphas) > 0 and total_tokens > 0:
        import numpy as np

        arr = np.asarray(alphas, dtype=np.float32).reshape(-1)
        peaks = []
        acc = 0.0
        for idx, val in enumerate(arr):
            acc += float(val)
            if acc >= 1.0 - 1e-4:
                peaks.append(idx)
                acc -= 1.0
        if len(peaks) >= total_tokens:
            peaks = peaks[:total_tokens]
            for i, frame_idx in enumerate(peaks):
                t_start = chunk_start + frame_idx * frame_shift_sec
                if i + 1 < len(peaks):
                    t_end = chunk_start + peaks[i + 1] * frame_shift_sec
                else:
                    t_end = min(chunk_end, t_start + max(frame_shift_sec, 0.18))
                t_start = max(chunk_start, min(chunk_end, t_start))
                t_end = max(t_start, min(chunk_end, t_end))
                token_times.append((t_start, t_end))

    if len(token_times) != total_tokens:
        span = max(0.05, chunk_end - chunk_start)
        step = span / max(1, total_tokens)
        token_times = [
            (chunk_start + i * step, min(chunk_end, chunk_start + (i + 1) * step))
            for i in range(total_tokens)
        ]

    words = []
    cursor = 0
    for text_piece, count in rendered:
        t_start = token_times[cursor][0]
        t_end = token_times[min(len(token_times) - 1, cursor + count - 1)][1]
        cursor += count
        words.append(dict(text=text_piece, startSec=round(t_start, 3), endSec=round(t_end, 3)))

    full_text = "".join(item["text"] for item in words).strip()
    if words:
        words[0]["text"] = words[0]["text"].lstrip()
        words[-1]["text"] = words[-1]["text"].rstrip()
    return full_text, words


def trim_paraformer_overlap(words, boundary):
    remaining = [
        {**word, "startSec": max(boundary, word["startSec"])}
        for word in words
        if word["endSec"] > boundary and (word["startSec"] + word["endSec"]) / 2 >= boundary
    ]
    if not remaining:
        return "", []
    remaining[0]["text"] = remaining[0]["text"].lstrip()
    return "".join(word["text"] for word in remaining), remaining


class ParaformerPunctuation:
    def __init__(self, path):
        import numpy as np
        import onnxruntime as ort

        options = ort.SessionOptions()
        options.intra_op_num_threads = 1
        self.session = ort.InferenceSession(str(path), options, providers=["CPUExecutionProvider"])
        self.np = np
        metadata = self.session.get_modelmeta().custom_metadata_map
        self.tokens = {text: i for i, text in enumerate(metadata["tokens"].split("|"))}
        self.unknown = self.tokens[metadata["unk_symbol"]]
        self.labels = metadata["punctuations"].split("|")
        self.inputs = [item.name for item in self.session.get_inputs()]

    def predict(self, text):
        tokens = [
            token for token in re.finditer(r"[A-Za-z0-9]+(?:['.-][A-Za-z0-9]+)*|[^\x00-\x7f]", text)
            if token.group().isalnum() or token.group().isascii()
        ]
        marks = {}
        # The recognizer's chunks bound the context. Cap individual ONNX calls
        # as well for corrected text that expands substantially.
        for start in range(0, len(tokens), 200):
            block = tokens[start:start + 200]
            ids = [self.tokens.get(token.group().lower(), self.unknown) for token in block]
            logits, *_ = self.session.run(None, {
                self.inputs[0]: self.np.asarray([ids], dtype=self.np.int32),
                self.inputs[1]: self.np.asarray([len(ids)], dtype=self.np.int32),
            })
            for token, label in zip(block, logits[0].argmax(axis=-1)):
                mark = self.labels[label]
                if mark in {"，", "。", "？", "、"}:
                    marks[token.end()] = mark
        return marks


def paraformer_punctuation_dirs(model_dir):
    worker_dir = Path(__file__).resolve().parent
    candidates = [
        worker_dir,
        worker_dir / "runtime",
        worker_dir.parent / "runtime",
        Path(sys.executable).resolve().parent,
        model_dir.parent,
    ]
    return list(dict.fromkeys(candidates))


def load_paraformer_punctuation(model_dir):
    for directory in paraformer_punctuation_dirs(model_dir):
        path = directory / CT_PUNC_NAME
        if path.is_file():
            try:
                verify_model_file(directory, CT_PUNC_NAME, CT_PUNC_SIZE, CT_PUNC_SHA256)
            except ValueError:
                continue
            return ParaformerPunctuation(path)
    return None


def paraformer_sentences(text, words, start, end, predict, finish_sentence):
    if not words or "".join(word["text"] for word in words) != text:
        return [dict(start=start, end=end, text=text, words=words)]

    marks = predict(text)
    punctuation = frozenset("，。！？、；：,.!?;:")
    terminal = frozenset("。！？.!?")
    segments = []
    sentence = []
    offset = 0
    row_start = start
    for index, word in enumerate(words):
        offset += len(word["text"])
        piece = word["text"]
        if not sentence:
            piece = piece.lstrip()
        sentence.append({**word, "text": piece})
        last = index == len(words) - 1
        mark = marks.get(offset, "")
        if last and finish_sentence and not piece.rstrip().endswith(tuple(punctuation)) and mark not in terminal:
            mark = "。"
        if mark and not piece.rstrip().endswith(tuple(punctuation)) and text[offset:offset + 1] not in punctuation:
            timestamp = word["endSec"]
            sentence.append(dict(text=mark, startSec=timestamp, endSec=timestamp))
        if last or (sentence[-1]["text"].rstrip().endswith(tuple(terminal)) and row_start < word["endSec"] < end):
            row_end = end if last else word["endSec"]
            segments.append(dict(start=row_start, end=row_end,
                                 text="".join(piece["text"] for piece in sentence), words=sentence))
            row_start = row_end
            sentence = []
    return segments


def _fuzzy_pinyin(py):
    if py.startswith(("zh", "ch", "sh")):
        py = py[0] + py[2:]
    if py.endswith(("ang", "eng", "ing")):
        py = py[:-1]
    return py


_PINYIN_MAP_CACHE = None


def _load_pinyin_map():
    global _PINYIN_MAP_CACHE
    if _PINYIN_MAP_CACHE is not None:
        return _PINYIN_MAP_CACHE
    import base64
    import zlib

    mapping = {}
    data_path = Path(__file__).resolve().parent / "pinyin_data.txt"
    if data_path.is_file():
        try:
            raw = zlib.decompress(base64.b85decode(data_path.read_text(encoding="ascii"))).decode("utf-8")
            for line in raw.splitlines():
                py, _, chars = line.partition(":")
                if not py or not chars:
                    continue
                for ch in chars:
                    mapping.setdefault(ch, []).append(py)
        except Exception:
            mapping = {}
    _PINYIN_MAP_CACHE = mapping
    return mapping


def _build_paraformer_homophone_rules(options):
    pmap = _load_pinyin_map()
    if not pmap:
        return []
    seen = set()
    rules = []
    for term in options.get("terms") or []:
        target = (term.get("to") or "").strip()
        if len(target) < 2 or target in seen:
            continue
        if not all("\u4e00" <= ch <= "\u9fff" for ch in target):
            continue
        seen.add(target)
        use_fuzzy = len(target) >= 3
        seq = []
        valid = True
        for ch in target:
            pys = pmap.get(ch)
            if not pys:
                valid = False
                break
            seq.append(frozenset(_fuzzy_pinyin(p) if use_fuzzy else p for p in pys))
        if valid:
            rules.append((len(target), target, use_fuzzy, tuple(seq)))
    rules.sort(key=lambda item: item[0], reverse=True)
    return rules


def _apply_span_replacements(text, words, spans):
    if not spans:
        return text, words
    if not words or "".join(word["text"] for word in words) != text:
        out = []
        cursor = 0
        for start, end, replacement in spans:
            out.append(text[cursor:start])
            out.append(replacement)
            cursor = end
        out.append(text[cursor:])
        return "".join(out), []

    source = iter(word for word in words if word["text"])
    word = next(source, None)
    word_start = 0
    position = 0
    corrected = []

    def consume(stop, preserve):
        nonlocal position, word, word_start
        first_time = last_time = None
        while position < stop and word is not None:
            size = len(word["text"])
            word_end = word_start + size
            portion_end = min(stop, word_end)
            if preserve and position == word_start and portion_end == word_end:
                corrected.append(word)
            else:
                start_t, end_t = word["startSec"], word["endSec"]
                scale = (end_t - start_t) / size
                begin = start_t if position == word_start else start_t + (position - word_start) * scale
                finish = end_t if portion_end == word_end else start_t + (portion_end - word_start) * scale
                if first_time is None:
                    first_time = begin
                last_time = finish
                if preserve:
                    corrected.append(dict(text=text[position:portion_end], startSec=begin,
                                          endSec=finish, estimated=True))
            position = portion_end
            if position == word_end:
                word = next(source, None)
                word_start = word_end
        return first_time, last_time

    for start, end, replacement in spans:
        consume(start, preserve=True)
        begin, finish = consume(end, preserve=False)
        if begin is not None:
            corrected.append(dict(text=replacement, startSec=begin,
                                  endSec=max(begin, finish), estimated=True))
    consume(len(text), preserve=True)
    return "".join(w["text"] for w in corrected), corrected


def paraformer_homophone_correct(text, words, rules):
    if not rules or not text:
        return text, words
    pmap = _load_pinyin_map()
    if not pmap:
        return text, words

    n = len(text)
    exact_pys = [frozenset(pmap.get(ch, ())) if "\u4e00" <= ch <= "\u9fff" else None for ch in text]
    fuzzy_pys = [
        frozenset(_fuzzy_pinyin(p) for p in pys) if pys else None
        for pys in exact_pys
    ]

    spans = []
    i = 0
    while i < n:
        if not exact_pys[i]:
            i += 1
            continue
        matched = None
        for length, target, use_fuzzy, target_seq in rules:
            end = i + length
            if end > n:
                continue
            if text[i:end] == target:
                matched = (i, end, None)
                break
            pool = fuzzy_pys if use_fuzzy else exact_pys
            ok = True
            for offset_idx in range(length):
                char_set = pool[i + offset_idx]
                if not char_set or not (char_set & target_seq[offset_idx]):
                    ok = False
                    break
            if ok:
                matched = (i, end, target)
                break
        if matched:
            start, end, replacement = matched
            if replacement is not None:
                spans.append((start, end, replacement))
            i = end
        else:
            i += 1

    return _apply_span_replacements(text, words, spans)


def recognize_paraformer(wav_path, folder, requested_device, duration, options):
    import numpy as np
    import onnxruntime as ort

    onnx_path = folder / "model.int8.onnx"
    tokens_path = folder / "tokens.txt"
    if not onnx_path.is_file() or not tokens_path.is_file():
        raise ValueError(f"Paraformer 模型文件不完整：{folder}")

    available = ort.get_available_providers()
    sess_opts = ort.SessionOptions()
    sess_opts.intra_op_num_threads = effective_cpu_threads(options)
    sess_opts.inter_op_num_threads = 1
    sess_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL

    device = "cpu"
    providers = ["CPUExecutionProvider"]
    if requested_device in ("auto", "cuda") and "CUDAExecutionProvider" in available:
        providers = ["CUDAExecutionProvider", "CPUExecutionProvider"]
        device = "cuda"

    label = "ONNX · CUDA" if device == "cuda" else "ONNX · CPU"
    emit("status", message=f"正在加载 Paraformer（{label}）")
    try:
        session = ort.InferenceSession(str(onnx_path), sess_options=sess_opts, providers=providers)
    except Exception:
        if device == "cuda":
            device = "cpu"
            label = "ONNX · CPU"
            session = ort.InferenceSession(str(onnx_path), sess_options=sess_opts, providers=["CPUExecutionProvider"])
        else:
            raise

    meta = session.get_modelmeta().custom_metadata_map or {}
    lfr_m = int(meta.get("lfr_window_size", "7"))
    lfr_n = int(meta.get("lfr_window_shift", "6"))
    neg_mean = np.fromstring(meta["neg_mean"], sep=",", dtype=np.float32) if "neg_mean" in meta else None
    inv_stddev = np.fromstring(meta["inv_stddev"], sep=",", dtype=np.float32) if "inv_stddev" in meta else None
    input_names = [item.name for item in session.get_inputs()]
    output_names = [item.name for item in session.get_outputs()]
    tokens_map = paraformer_load_tokens(tokens_path)
    mel_bank = paraformer_mel_filterbank()
    punctuation = load_paraformer_punctuation(folder)

    _, correction_pattern, replacements = transcription_terms(options)
    homophone_rules = _build_paraformer_homophone_rules(options)
    from opencc import OpenCC
    convert = OpenCC("t2s").convert

    boundary = max(0.0, float(options.get("_resumeAt", 0)))
    if boundary:
        emit("status", message=f"正在从 {int(boundary // 60):02d}:{int(boundary % 60):02d} 继续转写 · {label}")
    else:
        emit("status", message=f"正在转写 · {label} · 0%")

    with wave.open(str(wav_path), "rb") as wav:
        raw_bytes = wav.readframes(wav.getnframes())
    pcm_int16 = np.frombuffer(raw_bytes, dtype="<i2")
    pcm_float = pcm_int16.astype(np.float32) / 32768.0

    # A checkpoint must reuse the same source-aligned chunks as a full run.
    spans = paraformer_split_chunks(
        pcm_float, pcm_int16, SAMPLE_RATE, bool(options.get("vadFilter", True))
    )
    del pcm_float
    emit("language", language="zh")

    result = None if options.get("_streamSegmentsOnly") else []
    last_progress = -1
    emitted = False
    frame_shift_sec = lfr_n * 0.01

    try:
        for index, (s_idx, e_idx) in enumerate(spans):
            chunk_start = s_idx / SAMPLE_RATE
            chunk_end = min(duration, e_idx / SAMPLE_RATE)
            if boundary and chunk_end <= boundary:
                continue
            chunk_pcm = pcm_int16[s_idx:e_idx].astype(np.float32)
            feats = paraformer_fbank(chunk_pcm, mel_bank)
            feats = paraformer_lfr(feats, lfr_m=lfr_m, lfr_n=lfr_n)
            if neg_mean is not None and inv_stddev is not None and feats.shape[1] == neg_mean.size:
                feats = (feats + neg_mean) * inv_stddev

            speech = feats[None, :, :].astype(np.float32)
            speech_lengths = np.array([feats.shape[0]], dtype=np.int32)
            feeds = {input_names[0]: speech}
            if len(input_names) > 1:
                feeds[input_names[1]] = speech_lengths
            outputs = session.run(output_names, feeds)

            logits = outputs[0][0]
            token_ids = np.argmax(logits, axis=-1).tolist()
            alphas = None
            for out_name, out_val in zip(output_names[1:], outputs[1:]):
                if any(key in out_name.lower() for key in ("alpha", "cif", "peak")) and getattr(out_val, "ndim", 0) >= 2:
                    alphas = out_val[0]
                    break

            text, words = paraformer_decode_piece(
                token_ids, tokens_map, chunk_start, chunk_end, alphas=alphas, frame_shift_sec=frame_shift_sec
            )
            if text:
                text = convert(text)
                if words:
                    for w in words:
                        w["text"] = convert(w["text"])
                text, words = correct_timed_words(text, words, correction_pattern, replacements)
                text, words = paraformer_homophone_correct(text, words, homophone_rules)
                if punctuation:
                    finish_sentence = index + 1 == len(spans) or spans[index + 1][0] - e_idx >= SAMPLE_RATE
                    rows = paraformer_sentences(text, words, chunk_start, chunk_end,
                                                punctuation.predict, finish_sentence)
                else:
                    rows = [dict(start=chunk_start, end=chunk_end, text=text, words=words)]
                for row in rows:
                    if row["end"] <= boundary:
                        continue
                    if row["start"] < boundary:
                        row["start"] = boundary
                        row["text"], row["words"] = trim_paraformer_overlap(row["words"], boundary)
                    if not row["text"]:
                        continue
                    if result is not None:
                        result.append(row)
                    emit("segment", **row)
                    emitted = True

            progress = min(99, int(100 * chunk_end / duration))
            if progress > last_progress:
                emit("status", message=f"正在转写 · {label} · {progress}%")
                last_progress = progress
    except (RuntimeError, ValueError) as error:
        if boundary and emitted:
            raise ResumeInterrupted(str(error)) from error
        raise

    summary = dict(duration=duration, language="zh", device=device, computeType="int8")
    if result is not None:
        summary["segments"] = result
    return summary


def extract_audio(source, output):
    import av

    free = shutil.disk_usage(output.parent).free
    if free < DISK_RESERVE + 1024 * 1024:
        raise ValueError("保存音轨的磁盘空间不足，请释放空间后重试")
    written = 0
    checked = 0
    try:
        with av.open(str(source)) as media:
            if not media.streams.audio:
                raise ValueError("文件没有音轨")
            resampler = av.AudioResampler(format="s16", layout="mono", rate=SAMPLE_RATE)
            with wave.open(str(output), "wb") as wav:
                wav.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))

                def write_samples(samples):
                    nonlocal written, checked
                    for sample in samples:
                        data = sample.to_ndarray().tobytes()
                        if written + len(data) > MAX_WAV_DATA:
                            raise ValueError("音轨超出 WAV 大小上限，请拆分文件后重试")
                        if written - checked + len(data) >= 1024 * 1024:
                            if shutil.disk_usage(output.parent).free < DISK_RESERVE + len(data):
                                raise ValueError("提取音轨时磁盘空间不足，请释放空间后重试")
                            checked = written
                        wav.writeframesraw(data)
                        written += len(data)

                for frame in media.decode(audio=0):
                    write_samples(resampler.resample(frame))
                write_samples(resampler.resample(None))
                return wav.getnframes() / SAMPLE_RATE
    except av.FFmpegError as error:
        raise ValueError(f"音频解码失败：{error}") from error
    except OSError as error:
        if error.errno == errno.ENOSPC:
            raise ValueError("提取音轨时磁盘空间不足，请释放空间后重试") from error
        raise


def main():
    options = json.loads(sys.argv[4]) if len(sys.argv)>4 else {}
    configure_worker_limits(options)
    source, folder, output = map(Path, sys.argv[1:4])
    is_paraformer = folder.name == "paraformer-zh-int8"
    if not (folder / "model.bin").is_file() and not is_paraformer:
        raise ValueError(f"找不到模型文件：{folder}")
    retained = options.get("_retainedAudio")
    if options.get("_reuseAudio"):
        output = Path(retained)
        emit("status", message="正在读取已保存音轨")
        with wave.open(str(output), "rb") as wav:
            if (wav.getnchannels(), wav.getsampwidth(), wav.getframerate()) != (1, 2, SAMPLE_RATE):
                raise ValueError("已保存音轨格式不匹配，请从头转录")
            duration = wav.getnframes() / SAMPLE_RATE
        file_size = options["_sourceSize"]
    else:
        emit("status", message="正在提取音轨")
        duration = extract_audio(source, output)
        if duration <= 0:
            raise ValueError("音轨为空")
        file_size = source.stat().st_size
        if retained:
            target = Path(retained)
            os.replace(output, target)
            output = target
    if duration <= 0 or options.get("_resumeAt", 0) > duration:
        raise ValueError("已保存音轨无效，请从头转录")
    # Sample equal time intervals without loading the whole recording.
    import numpy as np
    with wave.open(str(output),"rb") as wav:
        frames=wav.getnframes()
        peaks=[]
        for i in range(72):
            wav.setpos(i*frames//72)
            samples=np.frombuffer(wav.readframes(max(1,min(2048,frames//72))),dtype="<i2")
            peaks.append(float(np.abs(samples.astype(float)).max()) if samples.size else 0)
    scale=max(max(peaks),1)
    metadata=dict(fileSizeBytes=file_size,waveform=[max(.08,p/scale) for p in peaks])
    emit("metadata", duration=duration, **metadata)
    device = options.get("computeDevice","auto")
    if is_paraformer:
        return dict(recognize_paraformer(output, folder, device, duration, options), **metadata)
    if sys.platform == "darwin" and device == "metal":
        return dict(recognize(output, folder, "metal", duration, options, "mlx"), **metadata)
    if os.name == "nt" and device in ("auto", "cuda"):
        try:
            devices = cuda_modes()
            for index, mode in devices:
                try:
                    return dict(recognize(output, folder, "cuda", duration, options, mode, index), **metadata)
                except ResumeInterrupted:
                    raise
                except (RuntimeError, ValueError) as error:
                    last_failure = str(error)
            raise RuntimeError(last_failure)
        except ResumeInterrupted:
            raise
        except (RuntimeError, ValueError) as err:
            if device == "cuda":
                raise RuntimeError(f"CUDA 转写失败：{err}") from err
            emit("status", message=f"CUDA 转写失败，已切换到 CPU：{err}")
    return dict(recognize(output, folder, "cpu", duration, options), **metadata)


if __name__ == "__main__":
    handles = configure_dll_search()
    try:
        if sys.argv[1:] == ["--probe-runtime"]:
            emit("result", **probe_runtime())
        else:
            emit("result", **(probe_cuda() if sys.argv[1:] == ["--probe-cuda"] else main()))
    except Exception as exc:
        emit("error", message=str(exc))
        sys.exit(1)
