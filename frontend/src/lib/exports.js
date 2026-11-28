import { subtitleCues, renderCharacterJson } from './subtitles';
import {
  formatDuration,
  formatSrtTime,
  formatDateTime,
  countTranscriptWords,
} from "./formatting.js";
function renderMarkdown(e, a) {
  let t = [],
    l = e.segments.map((o) => o.text).join(`
`),
    u = countTranscriptWords(l);
  if (
    (t.push(`# ${e.title}`),
    t.push(""),
    a.includeMetadata &&
      (t.push(`- **\u6765\u6E90\u6587\u4EF6**\uFF1A\`${e.sourceFileName}\``),
      t.push(`- **\u8BC6\u522B\u6A21\u578B**\uFF1A${e.modelName}`),
      t.push(
        `- **\u97F3\u9891\u65F6\u957F**\uFF1A${formatDuration(e.durationSec)}`,
      ),
      t.push(
        `- **\u8F6C\u5F55\u65F6\u95F4**\uFF1A${formatDateTime(e.createdAt)}`,
      ),
      t.push(
        `- **\u5B57\u6570\u7EDF\u8BA1**\uFF1A${u.toLocaleString()} \u5B57`,
      ),
      t.push(""),
      t.push("---"),
      t.push("")),
    a.includeTimestamps)
  )
    for (let o of e.segments) {
      let n = `\`[${formatDuration(o.startSec)}]\``;
      t.push(`- ${n} ${o.text}`);
    }
  else
    for (let o of e.segments) {
      (t.push(o.text), t.push(""));
    }
  return (
    e.notes &&
      e.notes.trim() &&
      (t.push(""), t.push("## 备注"), t.push(""), t.push(e.notes.trim())),
    t
      .join(
        `
`,
      )
      .trim() +
      `
`
  );
}

function renderPlainText(e, a) {
  let t = [],
    l = e.segments.map((o) => o.text).join(`
`),
    u = countTranscriptWords(l);
  a.includeMetadata &&
    (t.push(e.title),
    t.push("=".repeat(Math.min(40, Math.max(12, e.title.length * 2)))),
    t.push(`\u6765\u6E90\u6587\u4EF6\uFF1A${e.sourceFileName}`),
    t.push(`\u8BC6\u522B\u6A21\u578B\uFF1A${e.modelName}`),
    t.push(`\u97F3\u9891\u65F6\u957F\uFF1A${formatDuration(e.durationSec)}`),
    t.push(`\u8F6C\u5F55\u65F6\u95F4\uFF1A${formatDateTime(e.createdAt)}`),
    t.push(`\u5B57\u6570\u7EDF\u8BA1\uFF1A${u.toLocaleString()} \u5B57`),
    t.push(""));
  for (let o of e.segments) {
    let n = [];
    a.includeTimestamps && n.push(`[${formatDuration(o.startSec)}]`);
    let d = n.length > 0 ? `${n.join(" ")} ` : "";
    (t.push(`${d}${o.text}`), a.includeTimestamps || t.push(""));
  }
  return (
    e.notes &&
      e.notes.trim() &&
      (t.push(""), t.push(`\u5907\u6CE8\uFF1A${e.notes.trim()}`)),
    t
      .join(
        `
`,
      )
      .trim() +
      `
`
  );
}

function renderSrt(record) {
  return (
    subtitleCues(record.segments)
      .map(
        (cue, index) =>
          `${index + 1}\n${formatSrtTime(cue.start)} --> ${formatSrtTime(cue.end)}\n${cue.text}`,
      )
      .join("\n\n") + "\n"
  );
}

function exportFileStem(e) {
  return (
    e
      .replace(/[\\/:*?"<>|]/g, "_")
      .replace(/\s+/g, "_")
      .slice(0, 80) || "transcript"
  );
}

async function exportTranscript(e, a, t) {
  let l = "",
    u = "md",
    o = "text/markdown;charset=utf-8";
  a === "markdown"
    ? ((l = renderMarkdown(e, t)),
      (u = "md"),
      (o = "text/markdown;charset=utf-8"))
    : a === "txt"
      ? ((l = renderPlainText(e, t)),
        (u = "txt"),
        (o = "text/plain;charset=utf-8"))
      : a === "json"
        ? ((l = renderCharacterJson(e, t)), (u = "json"))
        : ((l = renderSrt(e, t)),
          (u = "srt"),
          (o = "application/x-subrip;charset=utf-8"));
  return desktop.invoke("export_file", {
    name: `${exportFileStem(e.title)}.${u}`,
    content: l,
  });
}
export {
  renderMarkdown,
  renderPlainText,
  renderSrt,
  exportFileStem,
  exportTranscript,
};
