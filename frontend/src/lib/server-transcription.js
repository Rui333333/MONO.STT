function readFileBase64(e) {
  return new Promise((a, t) => {
    let l = new FileReader();
    ((l.onload = () => {
      let u = l.result;
      if (typeof u == "string") {
        let o = u.indexOf(",");
        a(o >= 0 ? u.slice(o + 1) : u);
      } else t(new Error("无法读取音频文件"));
    }),
      (l.onerror = () => t(new Error("读取音频文件失败"))),
      l.readAsDataURL(e));
  });
}

async function transcribeViaServer(e) {
  if (typeof window < "u" && window.location.protocol === "file:")
    throw new Error(
      "当前以离线单文件 ui.html 打开，无本地推理服务。接入 Tauri Rust 后端或在服务模式下运行即可执行音频转录。",
    );
  let a = await readFileBase64(e.file),
    t = await fetch("/api/transcribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: e.signal,
      body: JSON.stringify({
        audioBase64: a,
        mimeType: e.file.type || "audio/wav",
        fileName: e.file.name,
        language: e.options.language,
        includeTimestamps: e.options.includeTimestamps,
        durationSec: e.durationSec,
      }),
    }),
    l = await t.json().catch(() => ({}));
  if (!t.ok)
    throw new Error(
      l.error || `\u8F6C\u5F55\u8BF7\u6C42\u5931\u8D25 (HTTP ${t.status})`,
    );
  if (!Array.isArray(l.segments) || l.segments.length === 0)
    throw new Error("未识别到有效转录内容，请确认音频内包含人声。");
  return {
    rawText: l.rawText || "",
    segments: l.segments,
  };
}
