import { fallbackWaveform } from "./formatting.js";
import { normalizeGlossaryTerms } from "./find-replace";

var initialModels = [
    {
      id: "faster-whisper-large-v3-turbo",
      name: "Whisper Large v3 Turbo",
      family: "whisper",
      engine: "faster-whisper",
      format: "CTranslate2",
      sizeMB: 1547,
      languages: "多语种",
      speedLabel: "快速",
      accuracyLabel: "高精度",
      description: "日常音视频转写",
      recommended: true,
      repoId: "mobiuslabsgmbh/faster-whisper-large-v3-turbo",
      status: "downloaded",
      progress: 100,
      sha256Short: "本地权重",
    },
    {
      id: "faster-whisper-large-v3",
      name: "Whisper Large v3",
      family: "whisper",
      engine: "faster-whisper",
      format: "CTranslate2",
      sizeMB: 2948,
      languages: "多语种",
      speedLabel: "标准",
      accuracyLabel: "高精度",
      description: "完整参数多语种模型",
      recommended: false,
      repoId: "Systran/faster-whisper-large-v3",
      status: "downloaded",
      progress: 100,
      sha256Short: "本地权重",
    },
    {
      id: "paraformer-zh-int8",
      name: "Paraformer 中文极速版",
      family: "chinese",
      engine: "onnxruntime",
      format: "ONNX INT8",
      sizeMB: 228,
      languages: "中文 / 中英混合",
      speedLabel: "极快",
      accuracyLabel: "中文高精度",
      description: "纯 CPU 也可极速转写，支持中文字级时间戳、标点与分句",
      recommended: false,
      repoId: "csukuangfj/sherpa-onnx-paraformer-zh-int8-2025-10-07",
      status: "not_downloaded",
      progress: 0,
      sha256Short: "本地权重",
    },
  ],
  sampleRecords = [
    {
      id: "rec-demo-tauri-arch",
      title: "本地语音桌面端 v1.0 架构评审纪要",
      sourceFileName: "20261121_tauri_architecture_review.m4a",
      fileSizeBytes: 842e4,
      durationSec: 258,
      sampleRate: 48e3,
      createdAt: "2026-11-21T15:20:00.000Z",
      modelId: "whisper-large-v3-turbo-q5",
      modelName: "Whisper Large v3 Turbo",
      language: "zh-en",
      starred: !0,
      waveform: fallbackWaveform("rec-demo-tauri-arch", 72),
      segments: [
        {
          id: "seg-a1",
          startSec: 0,
          endSec: 28,
          text: "今天主要确认一下 Tauri 本地音频转文字应用的第一个版本边界。核心原则很明确：所有音频处理与模型推理必须完全在用户本地完成，不强制联网，不上传隐私录音。",
        },
        {
          id: "seg-a2",
          startSec: 28,
          endSec: 64,
          text: "推理引擎这块我建议采用双后端方案。Whisper 系列通过 whisper-rs 绑定 GGML 量化模型，在 macOS 上直接开启 Metal 加速；中文长会议场景同时集成 sherpa-onnx，支持 SenseVoice 和 Paraformer。",
        },
        {
          id: "seg-a3",
          startSec: 64,
          endSec: 112,
          text: "模型下载体验很关键。国内用户直连 Hugging Face 经常断流，所以模型管理页必须支持切换 HF-Mirror 和 ModelScope 镜像源，同时支持断点续传和下载完成后的 SHA-256 校验。",
        },
        {
          id: "seg-a4",
          startSec: 112,
          endSec: 168,
          text: "同意。转录记录我们直接用本地 SQLite 归档元数据，原文正文支持全文检索、点击时间戳回听定位，以及在界面里直接修改错别字。",
        },
        {
          id: "seg-a5",
          startSec: 168,
          endSec: 215,
          text: "导出方面先做扎实：一键导出带元数据的 Markdown 文档，方便直接放进 Obsidian 或 Notion；再提供一个纯净的 TXT 导出选项，允许用户自由决定要不要保留时间戳。",
        },
        {
          id: "seg-a6",
          startSec: 215,
          endSec: 258,
          text: "没问题，界面风格统一采用黑白高对比极简设计，去掉多余装饰，让工具回归安静、高效、顺手的桌面软件体验。",
        },
      ],
      notes: "下周二前完成 Rust 侧 download_model 断点续传与进度事件推送。",
    },
    {
      id: "rec-demo-podcast-notes",
      title: "独立开发访谈：离线优先工具的产品思考",
      sourceFileName: "indie_podcast_ep42_clip.mp3",
      fileSizeBytes: 519e4,
      durationSec: 184,
      sampleRate: 44100,
      createdAt: "2026-11-20T10:05:00.000Z",
      modelId: "sensevoice-small-int8",
      modelName: "SenseVoice Small",
      language: "zh",
      starred: !1,
      waveform: fallbackWaveform("rec-demo-podcast-notes", 72),
      segments: [
        {
          id: "seg-b1",
          startSec: 0,
          endSec: 36,
          text: "很多用户对云端转录服务的顾虑其实并不是价格，而是会议录音、访谈素材和个人灵感本身具有很强的私密性。",
        },
        {
          id: "seg-b2",
          startSec: 36,
          endSec: 88,
          text: "当本地量化模型已经可以在普通笔记本上做到实时率五倍以上的速度时，一个安装包不到 15 MB 的本地桌面工具，反而比复杂的网页端更有安全感。",
        },
        {
          id: "seg-b3",
          startSec: 88,
          endSec: 140,
          text: "做工具类产品最怕功能堆砌。打开软件，拖入音频，几秒钟拿到干净的 Markdown 文稿，这个闭环只要足够快、足够稳，用户就会每天用它。",
        },
        {
          id: "seg-b4",
          startSec: 140,
          endSec: 184,
          text: "而且纯黑白的视觉克制能大幅降低长时间整理文字时的疲劳感，让注意力始终停留在内容本身。",
        },
      ],
    },
  ],
  defaultSettings = {
    theme: "light",
    followPlayback: false,
    readingFontSize: "md",
    modelsDir: "",
    archiveDir: "",
    computeDevice: monoMacOS ? "cpu" : "auto",
    cpuThreads: monoMacOS ? 4 : 8,
    mirrorSource: "hf-mirror",
    defaultExportFormat: "markdown",
    defaultExportOptions: {
      includeMetadata: !0,
      includeTimestamps: !0,
    },
    closeAction: "ask",
    globalTerms: [],
  };

var storeKeys = {
  models: "inkvoice_models_v1",
  records: "inkvoice_records_v1",
  settings: "inkvoice_settings_v1",
  activeModelId: "inkvoice_active_model_v1",
};

function loadModels() {
  return modelLibrary.initial(initialModels);
}

function loadActiveModelId(e) {
  try {
    let t = window.MonoStore.getItem(storeKeys.activeModelId);
    if (t && e.some((l) => l.id === t && l.status === "downloaded")) return t;
  } catch {}
  let a = e.find((t) => t.status === "downloaded");
  return a ? a.id : "";
}

function saveActiveModelId(e) {
  try {
    window.MonoStore.setItem(storeKeys.activeModelId, e);
  } catch {}
}

function loadRecords() {
  return desktop.load(sampleRecords);
}

function saveRecords(e) {
  desktop.save(e);
}

function loadSettings() {
  try {
    let e = window.MonoStore.getItem(storeKeys.settings);
    if (!e)
      return {
        ...defaultSettings,
        ...modelLibrary.settings(),
        archiveDir: window.MonoStore.directory,
      };
    let a = JSON.parse(e);
    return {
      ...defaultSettings,
      ...modelLibrary.settings(a),
      archiveDir: window.MonoStore.directory,
      defaultExportOptions: {
        ...defaultSettings.defaultExportOptions,
        ...(a.defaultExportOptions || {}),
      },
      closeAction: ["ask", "tray", "quit"].includes(a.closeAction)
        ? a.closeAction
        : "ask",
      globalTerms: normalizeGlossaryTerms(a.globalTerms),
    };
  } catch {
    return defaultSettings;
  }
}

function saveSettings(e) {
  try {
    window.MonoStore.setItem(storeKeys.settings, JSON.stringify(e));
  } catch {}
}
export {
  loadModels,
  loadActiveModelId,
  loadRecords,
  loadSettings,
  saveSettings,
  saveActiveModelId,
  saveRecords,
  initialModels,
  sampleRecords,
};
