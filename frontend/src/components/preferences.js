import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { X, RotateCcw } from "lucide-react";
import { MonoGpuStatus } from "./widgets.js";

var settingsLanguages = [
  {
    id: "auto",
    label: "自动检测",
    note: "优先本机 GPU，不支持时自动回退 CPU",
  },
  {
    id: "metal",
    label: "Apple Metal",
    note: "Apple Silicon (M1–M4) 统一内存加速",
  },
  {
    id: "cuda",
    label: "NVIDIA CUDA",
    note: "NVIDIA 独立显卡加速推理",
  },
  {
    id: "cpu",
    label: "CPU 多线程",
    note: "纯 CPU 推理，无显卡依赖",
  },
];

function Preferences({
  open: e,
  onClose: a,
  settings: t,
  onChangeSettings: l,
  onChangeTheme,
  onResetSampleData: u,
  onPickModelsDir: pickModelDirectory,
  onResetModelsDir: resetModelDirectory,
}) {
  let [o, n] = React.useState("general"),
    [d, f] = React.useState(!1);
  return (
    React.useEffect(() => {
      if (!e) return;
      let s = (x) => {
        x.key === "Escape" && a();
      };
      return (
        window.addEventListener("keydown", s),
        () => window.removeEventListener("keydown", s)
      );
    }, [e, a]),
    e
      ? jsxRuntime.jsx("div", {
          className:
            "fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/35 backdrop-blur-[2px]",
          onMouseDown: (s) => {
            s.target === s.currentTarget && a();
          },
          children: jsxRuntime.jsxs("div", {
            role: "dialog",
            "aria-modal": "true",
            "aria-label": "偏好设置",
            className:
              "w-full max-w-lg rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-2xl overflow-hidden",
            children: [
              jsxRuntime.jsxs("div", {
                className:
                  "px-5 pt-4 pb-3 border-b border-neutral-200 dark:border-neutral-800 space-y-3 bg-neutral-50/70 dark:bg-neutral-950",
                children: [
                  jsxRuntime.jsxs("div", {
                    className: "flex items-center justify-between",
                    children: [
                      jsxRuntime.jsx("h2", {
                        className:
                          "text-[14px] font-semibold text-neutral-950 dark:text-[var(--dark-text-strong)]",
                        children: "偏好设置",
                      }),
                      jsxRuntime.jsx("button", {
                        type: "button",
                        onClick: a,
                        "aria-label": "关闭设置",
                        className:
                          "p-1 text-neutral-400 hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] rounded",
                        children: jsxRuntime.jsx(X, {
                          className: "w-4 h-4",
                        }),
                      }),
                    ],
                  }),
                  jsxRuntime.jsx("div", {
                    className:
                      "flex items-center gap-1 p-0.5 bg-neutral-200/60 dark:bg-neutral-900 rounded-md",
                    children: [
                      {
                        id: "general",
                        label: "通用",
                      },
                      {
                        id: "engine",
                        label: "推理引擎",
                      },
                      {
                        id: "export",
                        label: "导出规则",
                      },
                    ].map((s) =>
                      jsxRuntime.jsx(
                        "button",
                        {
                          type: "button",
                          onClick: () => n(s.id),
                          className: `flex-1 py-1 text-[12px] font-medium rounded transition-colors whitespace-nowrap ${o === s.id ? "bg-white dark:bg-neutral-800 text-neutral-950 dark:text-[var(--dark-text-strong)] shadow-xs" : "text-neutral-500 hover:text-neutral-900 dark:hover:text-[var(--dark-text)]"}`,
                          children: s.label,
                        },
                        s.id,
                      ),
                    ),
                  }),
                ],
              }),
              jsxRuntime.jsxs("div", {
                className: "p-5 min-h-[290px]",
                children: [
                  o === "general" &&
                    jsxRuntime.jsxs("div", {
                      className: "space-y-5",
                      children: [
                        jsxRuntime.jsxs("div", {
                          className: "flex items-center justify-between gap-3",
                          children: [
                            jsxRuntime.jsx("span", {
                              className: "text-[13px] font-medium",
                              children: "软件更新",
                            }),
                            jsxRuntime.jsx("button", {
                              type: "button",
                              className: "update-check-button",
                              onClick: MonoUpdates.open,
                              children: "检查更新",
                            }),
                          ],
                        }),
                        jsxRuntime.jsxs("div", {
                          className: "flex items-center justify-between",
                          children: [
                            jsxRuntime.jsxs("div", {
                              children: [
                                jsxRuntime.jsx("div", {
                                  className:
                                    "text-[13px] font-medium text-neutral-900 dark:text-[var(--dark-text-strong)]",
                                  children: "外观主题",
                                }),
                                jsxRuntime.jsx("div", {
                                  className: "text-[12px] text-neutral-500",
                                  children: "纯黑白高对比度界面",
                                }),
                              ],
                            }),
                            jsxRuntime.jsx("div", {
                              className:
                                "inline-flex p-0.5 bg-neutral-100 dark:bg-neutral-900 rounded-md",
                              children: [
                                {
                                  id: "light",
                                  label: "浅色",
                                },
                                {
                                  id: "dark",
                                  label: "深色",
                                },
                              ].map((s) =>
                                jsxRuntime.jsx(
                                  "button",
                                  {
                                    type: "button",
                                    onClick: (event) =>
                                      onChangeTheme(s.id, event),
                                    className: `px-3 py-1 text-[12px] font-medium rounded transition-colors ${t.theme === s.id ? "bg-white dark:bg-neutral-800 text-neutral-950 dark:text-[var(--dark-text-strong)] shadow-xs" : "text-neutral-500"}`,
                                    children: s.label,
                                  },
                                  s.id,
                                ),
                              ),
                            }),
                          ],
                        }),
                        jsxRuntime.jsxs("div", {
                          className: "flex items-center justify-between gap-3",
                          children: [
                            jsxRuntime.jsxs("div", {
                              children: [
                                jsxRuntime.jsx("div", {
                                  className:
                                    "text-[13px] font-medium text-neutral-900 dark:text-[var(--dark-text-strong)]",
                                  children: "关闭主窗口时",
                                }),
                                jsxRuntime.jsx("div", {
                                  className: "text-[12px] text-neutral-500",
                                  children: "点击右上角关闭按钮的默认行为",
                                }),
                              ],
                            }),
                            jsxRuntime.jsx("div", {
                              className:
                                "inline-flex p-0.5 bg-neutral-100 dark:bg-neutral-900 rounded-md shrink-0",
                              children: [
                                { id: "ask", label: "每次询问" },
                                { id: "tray", label: "最小化到托盘" },
                                { id: "quit", label: "直接退出" },
                              ].map((s) =>
                                jsxRuntime.jsx(
                                  "button",
                                  {
                                    type: "button",
                                    onClick: () =>
                                      l({
                                        ...t,
                                        closeAction: s.id,
                                      }),
                                    className: `px-2.5 py-1 text-[12px] font-medium rounded transition-colors whitespace-nowrap ${(t.closeAction || "ask") === s.id ? "bg-white dark:bg-neutral-800 text-neutral-950 dark:text-[var(--dark-text-strong)] shadow-xs" : "text-neutral-500"}`,
                                    children: s.label,
                                  },
                                  s.id,
                                ),
                              ),
                            }),
                          ],
                        }),
                        jsxRuntime.jsxs("div", {
                          className: "space-y-1.5",
                          children: [
                            jsxRuntime.jsx("label", {
                              className:
                                "block text-[12.5px] font-medium text-neutral-800 dark:text-[var(--dark-text)]",
                              children: "本地模型目录",
                            }),
                            jsxRuntime.jsx("div", {
                              className:
                                "font-mono text-[12px] overflow-wrap-anywhere",
                              style: {
                                overflowWrap: "anywhere",
                              },
                              children: modelLibrary.displayDir(t.modelsDir),
                            }),
                            jsxRuntime.jsxs("div", {
                              className: "flex gap-3",
                              children: [
                                jsxRuntime.jsx("button", {
                                  type: "button",
                                  className: "text-[12px] underline",
                                  onClick: pickModelDirectory,
                                  children: "选择目录",
                                }),
                                jsxRuntime.jsx("button", {
                                  type: "button",
                                  className: "text-[12px] underline",
                                  onClick: resetModelDirectory,
                                  children: "恢复默认",
                                }),
                              ],
                            }),
                          ],
                        }),
                        jsxRuntime.jsxs("div", {
                          className: "space-y-1.5",
                          children: [
                            jsxRuntime.jsx("label", {
                              className:
                                "block text-[12.5px] font-medium text-neutral-800 dark:text-[var(--dark-text)]",
                              children: "默认归档与导出目录",
                            }),
                            jsxRuntime.jsx("input", {
                              type: "text",
                              readOnly: true,
                              value: t.archiveDir,
                              onChange: (s) =>
                                l({
                                  ...t,
                                  archiveDir: s.target.value,
                                }),
                              className:
                                "w-full h-8 px-2.5 font-mono text-[12px] bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-900 dark:text-[var(--dark-text-strong)] focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-300",
                            }),
                          ],
                        }),
                        jsxRuntime.jsxs("div", {
                          className:
                            "pt-3 border-t border-neutral-100 dark:border-neutral-900 flex items-center justify-between",
                          children: [
                            jsxRuntime.jsx("span", {
                              className: "text-[12px] text-neutral-500",
                              children: "恢复默认示例记录与预装模型状态",
                            }),
                            jsxRuntime.jsxs("button", {
                              type: "button",
                              onClick: () => {
                                (u(),
                                  f(!0),
                                  window.setTimeout(() => f(!1), 1800));
                              },
                              className:
                                "inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-[var(--dark-text)] hover:border-neutral-950 dark:hover:border-neutral-200 transition-colors",
                              children: [
                                jsxRuntime.jsx(RotateCcw, {
                                  className: "w-3 h-3",
                                }),
                                jsxRuntime.jsx("span", {
                                  children: d ? "已重置" : "重置原型数据",
                                }),
                              ],
                            }),
                          ],
                        }),
                      ],
                    }),
                  o === "engine" &&
                    jsxRuntime.jsxs("div", {
                      className: "space-y-4",
                      children: [
                        jsxRuntime.jsx(MonoGpuStatus, {}),
                        jsxRuntime.jsx("div", {
                          className: "space-y-2",
                          children: settingsLanguages
                            .filter((device) =>
                              monoMacOS
                                ? ["cpu", "metal"].includes(device.id)
                                : device.id !== "metal",
                            )
                            .map((s) => {
                              let x = t.computeDevice === s.id;
                              return jsxRuntime.jsx(
                                "button",
                                {
                                  type: "button",
                                  onClick: () =>
                                    l({
                                      ...t,
                                      computeDevice: s.id,
                                    }),
                                  className: `w-full text-left px-3 py-2.5 rounded-md border transition-colors flex items-center justify-between gap-3 ${x ? "border-neutral-950 bg-neutral-950 text-white dark:bg-[#23252a] dark:border-[#4b4f58] dark:text-[var(--dark-text-strong)]" : "border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600"}`,
                                  children: jsxRuntime.jsxs("div", {
                                    children: [
                                      jsxRuntime.jsx("div", {
                                        className: "text-[13px] font-medium",
                                        children: s.label,
                                      }),
                                      jsxRuntime.jsx("div", {
                                        className: `text-[11.5px] ${x ? "text-neutral-300 dark:text-[var(--dark-text-secondary)]" : "text-neutral-500"}`,
                                        children: s.note,
                                      }),
                                    ],
                                  }),
                                },
                                s.id,
                              );
                            }),
                        }),
                        jsxRuntime.jsxs("div", {
                          className:
                            "pt-2 flex items-center justify-between gap-4",
                          children: [
                            jsxRuntime.jsx("span", {
                              className:
                                "text-[12.5px] font-medium text-neutral-800 dark:text-[var(--dark-text)]",
                              children: "CPU 推理线程数",
                            }),
                            jsxRuntime.jsxs("div", {
                              className: "flex items-center gap-3",
                              children: [
                                jsxRuntime.jsx("input", {
                                  type: "range",
                                  min: 2,
                                  max: 16,
                                  step: 2,
                                  value: t.cpuThreads,
                                  onChange: (s) =>
                                    l({
                                      ...t,
                                      cpuThreads: Number(s.target.value),
                                    }),
                                  className:
                                    "w-28 accent-neutral-950 dark:accent-[#9aa4b4]",
                                }),
                                jsxRuntime.jsxs("span", {
                                  className:
                                    "font-mono text-[12px] tabular-nums w-12 text-right",
                                  children: [t.cpuThreads, " 线程"],
                                }),
                              ],
                            }),
                          ],
                        }),
                      ],
                    }),
                  o === "export" &&
                    jsxRuntime.jsxs("div", {
                      className:
                        "space-y-3.5 text-[13px] text-neutral-800 dark:text-[var(--dark-text)]",
                      children: [
                        jsxRuntime.jsxs("label", {
                          className:
                            "flex items-center justify-between py-1 cursor-pointer",
                          children: [
                            jsxRuntime.jsxs("div", {
                              children: [
                                jsxRuntime.jsx("div", {
                                  className: "font-medium",
                                  children: "导出包含元数据头",
                                }),
                                jsxRuntime.jsx("div", {
                                  className: "text-[11.5px] text-neutral-500",
                                  children:
                                    "附带音频文件名、识别模型、时长与字数",
                                }),
                              ],
                            }),
                            jsxRuntime.jsx("input", {
                              type: "checkbox",
                              checked: t.defaultExportOptions.includeMetadata,
                              onChange: (s) =>
                                l({
                                  ...t,
                                  defaultExportOptions: {
                                    ...t.defaultExportOptions,
                                    includeMetadata: s.target.checked,
                                  },
                                }),
                              className:
                                "w-4 h-4 accent-neutral-950 dark:accent-[#9aa4b4]",
                            }),
                          ],
                        }),
                        jsxRuntime.jsxs("label", {
                          className:
                            "flex items-center justify-between py-1 cursor-pointer",
                          children: [
                            jsxRuntime.jsxs("div", {
                              children: [
                                jsxRuntime.jsx("div", {
                                  className: "font-medium",
                                  children: "正文保留分段时间戳",
                                }),
                                jsxRuntime.jsx("div", {
                                  className: "text-[11.5px] text-neutral-500",
                                  children: "每段前输出 [00:00] 时间定位标记",
                                }),
                              ],
                            }),
                            jsxRuntime.jsx("input", {
                              type: "checkbox",
                              checked: t.defaultExportOptions.includeTimestamps,
                              onChange: (s) =>
                                l({
                                  ...t,
                                  defaultExportOptions: {
                                    ...t.defaultExportOptions,
                                    includeTimestamps: s.target.checked,
                                  },
                                }),
                              className:
                                "w-4 h-4 accent-neutral-950 dark:accent-[#9aa4b4]",
                            }),
                          ],
                        }),
                      ],
                    }),
                ],
              }),
            ],
          }),
        })
      : null
  );
}
export { Preferences };
