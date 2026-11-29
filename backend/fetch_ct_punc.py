"""Download the pinned CT-Transformer INT8 punctuation model for packaging."""

import sys
import tempfile
from pathlib import Path
from urllib.request import urlopen

from transcribe import CT_PUNC_NAME, CT_PUNC_SHA256, CT_PUNC_SIZE, verify_model_file


# The digest matches model.int8.onnx from the official sherpa-onnx
# punctuation-models release for CT-Transformer zh-en vocab272727 INT8.
REPOSITORY = (
    "lorneluo/sherpa-onnx-punct-ct-transformer-zh-en-vocab272727-2024-04-12-int8"
    "/resolve/fc2be466e3c11927b306a31cdee23c9c38da44cc/model.int8.onnx"
)


def fetch(destination):
    destination.mkdir(parents=True, exist_ok=True)
    try:
        verify_model_file(destination, CT_PUNC_NAME, CT_PUNC_SIZE, CT_PUNC_SHA256)
        return
    except ValueError:
        pass

    with tempfile.TemporaryDirectory(dir=destination) as temporary:
        stage = Path(temporary)
        last_error = None
        for base in ("https://huggingface.co", "https://hf-mirror.com"):
            try:
                with urlopen(f"{base}/{REPOSITORY}", timeout=45) as source, (stage / CT_PUNC_NAME).open("wb") as target:
                    remaining = CT_PUNC_SIZE + 1
                    while remaining and (chunk := source.read(min(remaining, 1024 * 1024))):
                        target.write(chunk)
                        remaining -= len(chunk)
                verify_model_file(stage, CT_PUNC_NAME, CT_PUNC_SIZE, CT_PUNC_SHA256)
            except (OSError, ValueError) as error:
                last_error = error
                continue
            (stage / CT_PUNC_NAME).replace(destination / CT_PUNC_NAME)
            return
        raise RuntimeError("无法下载或校验 CT-Punc 标点模型") from last_error


if __name__ == "__main__":
    fetch(Path(sys.argv[1]))
