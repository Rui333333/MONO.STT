function formatDuration(e) {
  if (!Number.isFinite(e) || e < 0) return "00:00";
  let a = Math.floor(e),
    t = Math.floor(a / 3600),
    l = Math.floor((a % 3600) / 60),
    u = a % 60;
  return t > 0
    ? `${String(t).padStart(2, "0")}:${String(l).padStart(2, "0")}:${String(u).padStart(2, "0")}`
    : `${String(l).padStart(2, "0")}:${String(u).padStart(2, "0")}`;
}

function formatSrtTime(e) {
  if (!Number.isFinite(e) || e < 0) return "00:00:00,000";
  let a = Math.round(e * 1e3),
    t = Math.floor(a / 36e5),
    l = Math.floor((a % 36e5) / 6e4),
    u = Math.floor((a % 6e4) / 1e3),
    o = a % 1e3;
  return `${String(t).padStart(2, "0")}:${String(l).padStart(2, "0")}:${String(u).padStart(2, "0")},${String(o).padStart(3, "0")}`;
}

function formatFileSize(e) {
  return !Number.isFinite(e) || e <= 0
    ? "0 B"
    : e < 1024
      ? `${e} B`
      : e < 1024 * 1024
        ? `${(e / 1024).toFixed(1)} KB`
        : e < 1024 * 1024 * 1024
          ? `${(e / (1024 * 1024)).toFixed(1)} MB`
          : `${(e / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatModelSize(e) {
  return e >= 1024 ? `${(e / 1024).toFixed(2)} GB` : `${Math.round(e)} MB`;
}

function formatDateTime(e, includeSeconds = false) {
  let a = new Date(e);
  if (Number.isNaN(a.getTime())) return e;
  let t = a.getFullYear(),
    l = String(a.getMonth() + 1).padStart(2, "0"),
    u = String(a.getDate()).padStart(2, "0"),
    o = String(a.getHours()).padStart(2, "0"),
    n = String(a.getMinutes()).padStart(2, "0");
  const seconds = includeSeconds ? `:${String(a.getSeconds()).padStart(2, "0")}` : "";
  return `${t}-${l}-${u} ${o}:${n}${seconds}`;
}

function formatShortDateTime(e) {
  let a = new Date(e);
  if (Number.isNaN(a.getTime())) return e;
  let t = String(a.getMonth() + 1).padStart(2, "0"),
    l = String(a.getDate()).padStart(2, "0"),
    u = String(a.getHours()).padStart(2, "0"),
    o = String(a.getMinutes()).padStart(2, "0");
  return `${t}-${l} ${u}:${o}`;
}

function countTranscriptWords(e) {
  let a = e.trim();
  if (!a) return 0;
  let t = a.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || [],
    u = a
      .replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, " ")
      .split(/\s+/)
      .map((o) => o.replace(/[^a-zA-Z0-9'-]/g, ""))
      .filter(Boolean);
  return t.length + u.length;
}

function fallbackWaveform(e, a = 72) {
  let t = 2166136261;
  for (let u = 0; u < e.length; u++)
    ((t ^= e.charCodeAt(u)), (t = Math.imul(t, 16777619)));
  let l = [];
  for (let u = 0; u < a; u++) {
    ((t ^= t << 13), (t ^= t >>> 17), (t ^= t << 5));
    let o = ((t >>> 0) % 1e3) / 1e3,
      n = Math.sin((u / a) * Math.PI),
      d = Math.max(0.14, Math.min(1, 0.2 + o * 0.65 * (0.45 + 0.55 * n)));
    l.push(Number(d.toFixed(3)));
  }
  return l;
}

async function readAudioMetadata(e, a = 72) {
  let t = window.AudioContext || window.webkitAudioContext;
  if (!t)
    return {
      durationSec: 0,
      sampleRate: 16e3,
      waveform: fallbackWaveform("fallback", a),
    };
  let l = new t();
  try {
    let u = await e.arrayBuffer(),
      o = await l.decodeAudioData(u),
      n = o.getChannelData(0),
      d = Math.max(1, Math.floor(n.length / a)),
      f = [],
      s = 0.001;
    for (let g = 0; g < a; g++) {
      let i = g * d,
        p = Math.min(i + d, n.length),
        C = 0,
        I = Math.max(1, Math.floor((p - i) / 120)),
        D = 0;
      for (let r = i; r < p; r += I) {
        let m = n[r];
        ((C += m * m), D++);
      }
      let c = D > 0 ? Math.sqrt(C / D) : 0;
      (f.push(c), c > s && (s = c));
    }
    let x = f.map((g) => Number(Math.max(0.1, Math.min(1, g / s)).toFixed(3)));
    return {
      durationSec: Number(o.duration.toFixed(1)),
      sampleRate: o.sampleRate,
      waveform: x,
    };
  } catch {
    return {
      durationSec: 0,
      sampleRate: 16e3,
      waveform: fallbackWaveform(String(e.size), a),
    };
  } finally {
    await l.close().catch(() => {});
  }
}
export {
  formatDuration,
  formatSrtTime,
  formatFileSize,
  formatModelSize,
  formatDateTime,
  formatShortDateTime,
  countTranscriptWords,
  fallbackWaveform,
  readAudioMetadata,
};
