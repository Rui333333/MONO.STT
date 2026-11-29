import { createReadingTimeline, createReadingPreview, createReadingMenu } from '../lib/reading-position';
import { renderCharacterJson } from '../lib/subtitles';
import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { formatDateTime, formatDuration } from "../lib/formatting.js";
import { Trash2, Star, Check, Copy } from "lucide-react";
import { renderMarkdown, renderPlainText, renderSrt } from "../lib/exports.js";
import { loadSettings } from "../lib/preferences-store.js";

const MonoDropdown = createDropdown(React, jsxRuntime.jsx);

const MonoGpuStatus = createGpuStatus(React, jsxRuntime.jsx);

const MonoReadingTimeline = createReadingTimeline(
  React,
  jsxRuntime.jsx,
  formatDuration,
  Trash2,
);

const MonoReadingMenu = createReadingMenu(React, jsxRuntime.jsx, {
  star: Star,
  check: Check,
  copy: Copy,
});

const MonoReadingPreview = createReadingPreview(
  React,
  jsxRuntime.jsx,
  renderMarkdown,
  renderPlainText,
);

const MonoFeishuExport = createFeishuExport(React, jsxRuntime.jsx);

const MonoBatchExport = createBatchExport(React, jsxRuntime.jsx, {
  renderSrt: renderSrt,
  renderTxt: renderPlainText,
  renderJson: renderCharacterJson,
  formatRecordTime: (createdAt) => formatDateTime(createdAt, true),
  exportOptions: () => loadSettings().defaultExportOptions,
});
export {
  MonoDropdown,
  MonoBatchExport,
  MonoReadingMenu,
  MonoFeishuExport,
  MonoReadingTimeline,
  MonoReadingPreview,
  MonoGpuStatus,
};
