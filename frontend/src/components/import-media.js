import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { Upload } from "lucide-react";

var importLanguages = [
  {
    value: "auto",
    label: "自动",
  },
  {
    value: "zh",
    label: "中文",
  },
  {
    value: "zh-en",
    label: "中英混合",
  },
  {
    value: "en",
    label: "English",
  },
  {
    value: "ja",
    label: "日本語",
  },
];

function ImportMediaPage({
  activeModel: e,
  options: a,
  onChangeOptions: t,
  onTriggerFilePicker: u,
  onPickFolder,
  onPasteFiles,
  dragging,
  onOpenModelsSheet: o,
}) {
  const mod = /Mac/.test(navigator.platform) ? "⌘" : "Ctrl+";
  React.useEffect(() => {
    function open(event) {
      if (
        event.defaultPrevented ||
        document.querySelector('[role="dialog"]') ||
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "o"
      )
        return;
      event.preventDefault();
      u();
    }
    function paste(event) {
      if (
        event.defaultPrevented ||
        document.querySelector('[role="dialog"]') ||
        event.target.closest?.("input, textarea, [contenteditable=true]")
      )
        return;
      const files = Array.from(event.clipboardData?.files || []);
      if (files.length) {
        event.preventDefault();
        onPasteFiles(files);
      }
    }
    window.addEventListener("keydown", open);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("keydown", open);
      window.removeEventListener("paste", paste);
    };
  }, [u, onPasteFiles]);
  const el = jsxRuntime.jsx,
    group = jsxRuntime.jsxs;
  function action(label, handler, icon, primary = false) {
    return group("button", {
      type: "button",
      className: "media-import-action" + (primary ? " primary" : ""),
      onClick: handler,
      children: [
        el("svg", {
          width: 14,
          height: 14,
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.8,
          strokeLinejoin: "round",
          "aria-hidden": true,
          children: el("path", {
            d: icon,
          }),
        }),
        label,
      ],
    });
  }
  return group("div", {
    className: "h-full flex flex-col bg-white dark:bg-neutral-950",
    children: [
      el("section", {
        className: "media-import",
        "aria-labelledby": "media-import-heading",
        children: group("div", {
          className: "media-import-canvas" + (dragging ? " dragging" : ""),
          children: [
            group("div", {
              className: "media-import-center",
              children: [
                el("div", {
                  className: "media-import-symbol",
                  "aria-hidden": true,
                  children: el(Upload, {
                    size: 24,
                    strokeWidth: 1.8,
                  }),
                }),
                el("h2", {
                  id: "media-import-heading",
                  children: "导入音视频开始转写",
                }),
                el("p", {
                  children: "拖拽文件至此区域，支持批量导入与自动队列处理",
                }),
                group("div", {
                  className: "media-import-actions",
                  children: [
                    action(
                      "选择本地文件",
                      u,
                      "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6",
                      true,
                    ),
                    action(
                      "导入文件夹",
                      onPickFolder,
                      "M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z",
                    ),
                    !e &&
                      el("button", {
                        type: "button",
                        className: "media-import-action",
                        onClick: o,
                        children: "下载本地模型",
                      }),
                  ],
                }),
              ],
            }),
            group("div", {
              className: "media-import-info",
              children: [
                el("span", {
                  children: "MP3 · WAV · M4A · FLAC · MP4 · MKV · MOV",
                }),
                group("div", {
                  children: [
                    el("kbd", {
                      children: mod + "O",
                    }),
                    " 打开\u3000",
                    el("kbd", {
                      children: mod + "V",
                    }),
                    " 粘贴文件",
                  ],
                }),
              ],
            }),
          ],
        }),
      }),
      jsxRuntime.jsxs("div", {
        className:
          "h-12 px-5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-950 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[12px] text-neutral-600 dark:text-[var(--dark-text-secondary)] shrink-0",
        children: [
          jsxRuntime.jsxs("div", {
            className: "flex items-center gap-2",
            children: [
              jsxRuntime.jsx("span", {
                className: "text-neutral-400 dark:text-[var(--dark-text-muted)]",
                children: "语种",
              }),
              jsxRuntime.jsx("div", {
                className: "flex items-center gap-1",
                children: importLanguages.map((R) =>
                  jsxRuntime.jsx(
                    "button",
                    {
                      type: "button",
                      onClick: () =>
                        t({
                          ...a,
                          language: R.value,
                        }),
                      className: `px-2 py-0.5 rounded border transition-colors whitespace-nowrap ${a.language === R.value ? "bg-neutral-950 border-neutral-950 text-white dark:bg-[#23252a] dark:border-[#4b4f58] dark:text-[var(--dark-text-strong)] font-medium" : "border-transparent hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)]"}`,
                      children: R.label,
                    },
                    R.value,
                  ),
                ),
              }),
            ],
          }),
          jsxRuntime.jsxs("div", {
            className: "flex items-center gap-4",
            children: [
              jsxRuntime.jsxs("label", {
                className:
                  "inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap",
                children: [
                  jsxRuntime.jsx("input", {
                    type: "checkbox",
                    checked: a.includeTimestamps,
                    onChange: (R) =>
                      t({
                        ...a,
                        includeTimestamps: R.target.checked,
                      }),
                    className:
                      "w-3.5 h-3.5 accent-neutral-950 dark:accent-[#9aa4b4]",
                  }),
                  jsxRuntime.jsx("span", {
                    children: "时间戳",
                  }),
                ],
              }),
              jsxRuntime.jsxs("label", {
                className:
                  "inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap",
                children: [
                  jsxRuntime.jsx("input", {
                    type: "checkbox",
                    checked: a.vadFilter,
                    onChange: (R) =>
                      t({
                        ...a,
                        vadFilter: R.target.checked,
                      }),
                    className:
                      "w-3.5 h-3.5 accent-neutral-950 dark:accent-[#9aa4b4]",
                  }),
                  jsxRuntime.jsx("span", {
                    children: "VAD 降噪",
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
export { ImportMediaPage };
