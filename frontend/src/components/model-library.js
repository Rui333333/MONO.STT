import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { formatModelSize } from "../lib/formatting.js";
import { X, Search, Download, Check, Trash2, FolderOpen } from "lucide-react";
import { MonoDropdown } from "./widgets.js";

var modelSources = [
  {
    id: "hf-mirror",
    label: "HF-Mirror 国内镜像",
  },
  {
    id: "huggingface",
    label: "Hugging Face",
  },
];

function ModelLibrary({
  open: e,
  onClose: a,
  models: t,
  activeModelId: l,
  modelsDir: u,
  onPickModelsDir: pickModelDirectory,
  mirrorSource: o,
  onChangeMirrorSource: n,
  onStartDownload: d,
  onCancelDownload: x,
  onSetActiveModel: g,
  onDeleteModel: i,
}) {
  let [p, C] = React.useState("all"),
    [I, D] = React.useState(""),
    [c, r] = React.useState(null);
  React.useEffect(() => {
    if (!e) return;
    let S = (b) => {
      b.key === "Escape" && a();
    };
    return (
      window.addEventListener("keydown", S),
      () => window.removeEventListener("keydown", S)
    );
  }, [e, a]);
  let m = t.filter((S) => S.status === "downloaded"),
    h = m.reduce((S, b) => S + b.sizeMB, 0),
    y = React.useMemo(() => {
      let S = I.trim().toLowerCase();
      return t.filter((b) =>
        (p === "downloaded" && b.status !== "downloaded") ||
        (p === "whisper" && b.family !== "whisper" && b.family !== "distil") ||
        (p === "chinese" && b.family !== "chinese")
          ? !1
          : S
            ? b.name.toLowerCase().includes(S) ||
              b.description.toLowerCase().includes(S) ||
              b.format.toLowerCase().includes(S)
            : !0,
      );
    }, [t, p, I]);
  return e
    ? jsxRuntime.jsx("div", {
        className:
          "fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-neutral-950/35 backdrop-blur-[2px]",
        onMouseDown: (S) => {
          S.target === S.currentTarget && a();
        },
        children: jsxRuntime.jsxs("div", {
          role: "dialog",
          "aria-modal": "true",
          "aria-label": "本地模型库",
          className:
            "w-full max-w-2xl max-h-[82vh] flex flex-col rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-2xl overflow-hidden",
          children: [
            jsxRuntime.jsxs("div", {
              className:
                "h-12 px-5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4 shrink-0",
              children: [
                jsxRuntime.jsxs("div", {
                  className: "flex items-baseline gap-2.5 min-w-0",
                  children: [
                    jsxRuntime.jsx("h2", {
                      className:
                        "text-[14px] font-semibold text-neutral-950 dark:text-[var(--dark-text-strong)] whitespace-nowrap",
                      children: "本地语音模型库",
                    }),
                    jsxRuntime.jsxs("span", {
                      className:
                        "text-[12px] font-mono tabular-nums text-neutral-400 dark:text-[var(--dark-text-muted)] truncate",
                      children: [
                        "已安装 ",
                        m.length,
                        " 个 · 占用 ",
                        formatModelSize(h),
                      ],
                    }),
                  ],
                }),
                jsxRuntime.jsx("button", {
                  type: "button",
                  onClick: a,
                  "aria-label": "关闭窗口",
                  className:
                    "p-1 text-neutral-400 hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] rounded transition-colors",
                  children: jsxRuntime.jsx(X, {
                    className: "w-4 h-4",
                  }),
                }),
              ],
            }),
            jsxRuntime.jsxs("div", {
              className:
                "px-5 py-3 border-b border-neutral-100 dark:border-neutral-900 flex flex-wrap items-center justify-between gap-2.5 bg-neutral-50/60 dark:bg-neutral-950 shrink-0",
              children: [
                jsxRuntime.jsx("div", {
                  className: "flex items-center gap-3 text-[12px]",
                  children: [
                    {
                      id: "all",
                      label: "全部",
                    },
                    {
                      id: "downloaded",
                      label: "已安装",
                    },
                    {
                      id: "whisper",
                      label: "Whisper",
                    },
                    {
                      id: "chinese",
                      label: "中文专精",
                    },
                  ].map((S) =>
                    jsxRuntime.jsx(
                      "button",
                      {
                        type: "button",
                        onClick: () => C(S.id),
                        className: `transition-colors whitespace-nowrap ${p === S.id ? "font-semibold text-neutral-950 dark:text-[var(--dark-text-strong)]" : "text-neutral-500 hover:text-neutral-900 dark:hover:text-[var(--dark-text)]"}`,
                        children: S.label,
                      },
                      S.id,
                    ),
                  ),
                }),
                jsxRuntime.jsxs("div", {
                  className: "flex items-center gap-2",
                  children: [
                    jsxRuntime.jsxs("div", {
                      className: "relative",
                      children: [
                        jsxRuntime.jsx(Search, {
                          className:
                            "w-3 h-3 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none",
                        }),
                        jsxRuntime.jsx("input", {
                          type: "text",
                          value: I,
                          onChange: (S) => D(S.target.value),
                          placeholder: "筛选模型...",
                          className:
                            "w-36 sm:w-44 h-7 pl-7 pr-2.5 text-[12px] bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-900 dark:text-[var(--dark-text-strong)] focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-300",
                        }),
                      ],
                    }),
                    jsxRuntime.jsx(MonoDropdown, {
                      label: "下载镜像源",
                      value: o,
                      align: "end",
                      minWidth: 180,
                      items: modelSources.map((source) => ({
                        value: source.id,
                        label: source.label,
                      })),
                      onChange: n,
                    }),
                  ],
                }),
              ],
            }),
            jsxRuntime.jsx("div", {
              className:
                "flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-900",
              children:
                y.length === 0
                  ? jsxRuntime.jsx("div", {
                      className:
                        "py-12 text-center text-[13px] text-neutral-500",
                      children: "未找到匹配的模型",
                    })
                  : y.map((S) => {
                      let b = l === S.id && S.status === "downloaded",
                        T = (S.sizeMB * S.progress) / 100;
                      return jsxRuntime.jsxs(
                        "div",
                        {
                          className:
                            "px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/80 dark:hover:bg-neutral-900/30 transition-colors",
                          children: [
                            jsxRuntime.jsxs("div", {
                              className: "min-w-0 flex-1 space-y-1",
                              children: [
                                jsxRuntime.jsxs("div", {
                                  className:
                                    "flex flex-wrap items-baseline gap-2",
                                  children: [
                                    jsxRuntime.jsx("span", {
                                      className:
                                        "text-[13.5px] font-semibold text-neutral-950 dark:text-[var(--dark-text-strong)]",
                                      children: S.name,
                                    }),
                                    jsxRuntime.jsxs("span", {
                                      className:
                                        "text-[11.5px] font-mono tabular-nums text-neutral-400 dark:text-[var(--dark-text-muted)]",
                                      children: [
                                        S.format,
                                        " · ",
                                        formatModelSize(S.sizeMB),
                                        " · ",
                                        S.languages,
                                      ],
                                    }),
                                  ],
                                }),
                                jsxRuntime.jsx("p", {
                                  className:
                                    "text-[12.5px] text-neutral-500 dark:text-[var(--dark-text-secondary)] leading-snug",
                                  children: S.description,
                                }),
                                (S.status === "downloading" ||
                                  S.status === "paused" ||
                                  S.status === "verifying") &&
                                  jsxRuntime.jsxs("div", {
                                    className: "pt-1.5 max-w-md space-y-1",
                                    children: [
                                      jsxRuntime.jsx("div", {
                                        className:
                                          "h-1 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden",
                                        children: jsxRuntime.jsx("div", {
                                          style: {
                                            width: `${S.progress}%`,
                                          },
                                          className: `h-full transition-[width] duration-200 ${S.status === "paused" ? "bg-neutral-400 dark:bg-neutral-600" : "bg-neutral-950 dark:bg-[var(--dark-control)]"}`,
                                        }),
                                      }),
                                      jsxRuntime.jsxs("div", {
                                        className:
                                          "flex items-center justify-between text-[11px] font-mono tabular-nums text-neutral-500 dark:text-[var(--dark-text-secondary)]",
                                        children: [
                                          jsxRuntime.jsx("span", {
                                            children:
                                              S.status === "verifying"
                                                ? `\u6821\u9A8C SHA-256 (${S.sha256Short})...`
                                                : S.status === "paused"
                                                  ? `\u5DF2\u6682\u505C \xB7 ${formatModelSize(T)} / ${formatModelSize(S.sizeMB)}`
                                                  : S.downloadVerifying
                                                    ? "正在校验模型文件"
                                                    : `${formatModelSize(T)} / ${formatModelSize(S.sizeMB)} \xB7 ${(S.downloadSpeedMBs || 0).toFixed(1)} MB/s`,
                                          }),
                                          jsxRuntime.jsxs("span", {
                                            children: [
                                              Math.round(S.progress),
                                              "%",
                                            ],
                                          }),
                                        ],
                                      }),
                                    ],
                                  }),
                              ],
                            }),
                            jsxRuntime.jsxs("div", {
                              className: "flex items-center gap-1.5 shrink-0",
                              children: [
                                S.status === "not_downloaded" &&
                                  jsxRuntime.jsxs("button", {
                                    type: "button",
                                    onClick: () => d(S.id),
                                    className:
                                      "h-7 px-3 inline-flex items-center gap-1.5 rounded-md bg-neutral-950 text-white dark:bg-[var(--dark-control)] dark:text-[#111317] dark:hover:bg-[var(--dark-control-hover)] text-[12px] font-medium hover:opacity-90 transition-all whitespace-nowrap",
                                    children: [
                                      jsxRuntime.jsx(Download, {
                                        className: "w-3 h-3",
                                      }),
                                      jsxRuntime.jsx("span", {
                                        children: "下载",
                                      }),
                                    ],
                                  }),
                                S.status === "downloading" &&
                                  jsxRuntime.jsx("button", {
                                    type: "button",
                                    onClick: () => x(S.id),
                                    "aria-label": "取消下载",
                                    className:
                                      "p-1.5 text-neutral-400 hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)]",
                                    children: jsxRuntime.jsx(X, {
                                      className: "w-3.5 h-3.5",
                                    }),
                                  }),
                                S.status === "downloaded" &&
                                  jsxRuntime.jsxs(jsxRuntime.Fragment, {
                                    children: [
                                      b
                                        ? jsxRuntime.jsxs("span", {
                                            className:
                                              "h-7 px-2.5 inline-flex items-center gap-1 rounded-md border border-neutral-950 dark:border-neutral-200 text-[12px] font-medium text-neutral-950 dark:text-[var(--dark-text-strong)] whitespace-nowrap",
                                            children: [
                                              jsxRuntime.jsx(Check, {
                                                className: "w-3 h-3",
                                              }),
                                              jsxRuntime.jsx("span", {
                                                children: "使用中",
                                              }),
                                            ],
                                          })
                                        : jsxRuntime.jsx("button", {
                                            type: "button",
                                            onClick: () => g(S.id),
                                            className:
                                              "h-7 px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 text-[12px] text-neutral-700 dark:text-[var(--dark-text)] hover:border-neutral-950 dark:hover:border-neutral-200 hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] transition-colors whitespace-nowrap",
                                            children: "切换使用",
                                          }),
                                      c === S.id
                                        ? jsxRuntime.jsxs("div", {
                                            className:
                                              "flex items-center gap-1 text-[11.5px]",
                                            children: [
                                              jsxRuntime.jsx("button", {
                                                type: "button",
                                                onClick: () => {
                                                  (i(S.id), r(null));
                                                },
                                                className:
                                                  "h-7 px-2 rounded bg-neutral-950 text-white dark:bg-[var(--dark-control)] dark:text-[#111317] font-medium whitespace-nowrap",
                                                children: "移除",
                                              }),
                                              jsxRuntime.jsx("button", {
                                                type: "button",
                                                onClick: () => r(null),
                                                className:
                                                  "px-1.5 text-neutral-500 hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)]",
                                                children: "取消",
                                              }),
                                            ],
                                          })
                                        : jsxRuntime.jsx("button", {
                                            type: "button",
                                            onClick: () => r(S.id),
                                            "aria-label": `\u79FB\u9664 ${S.name}`,
                                            className:
                                              "p-1.5 text-neutral-400 hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] transition-colors",
                                            children: jsxRuntime.jsx(Trash2, {
                                              className: "w-3.5 h-3.5",
                                            }),
                                          }),
                                    ],
                                  }),
                              ],
                            }),
                          ],
                        },
                        S.id,
                      );
                    }),
            }),
            jsxRuntime.jsxs("div", {
              className:
                "h-9 px-5 border-t border-neutral-100 dark:border-neutral-900 bg-neutral-50/70 dark:bg-neutral-950 flex items-center justify-between gap-4 text-[11px] font-mono text-neutral-400 dark:text-[var(--dark-text-muted)] shrink-0",
              children: [
                jsxRuntime.jsxs("button", {
                  type: "button",
                  onClick: pickModelDirectory,
                  title: "更改模型目录 · " + u,
                  className:
                    "flex items-center gap-1.5 min-w-0 hover:underline",
                  children: [
                    jsxRuntime.jsx(FolderOpen, {
                      className: "w-3 h-3 shrink-0",
                    }),
                    jsxRuntime.jsx("span", {
                      className: "truncate",
                      children: u,
                    }),
                  ],
                }),
                jsxRuntime.jsx("span", {
                  className: "shrink-0",
                  children: "关闭窗口后下载将在后台继续",
                }),
              ],
            }),
          ],
        }),
      })
    : null;
}
export { ModelLibrary };
