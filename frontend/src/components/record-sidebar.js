import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { Search, X, Plus, Star, Trash2 } from "lucide-react";
import { MonoBatchExport } from "./widgets.js";
import {
  countTranscriptWords,
  formatShortDateTime,
  formatDuration,
} from "../lib/formatting.js";

function RecordSidebar({
  open: e,
  searchInputRef: a,
  records: t,
  jobs: l,
  selectedRecordId: u,
  isCaptureMode: o,
  onSelectRecord: n,
  onOpenCapture: d,
  onToggleStar: f,
  onDeleteRecord: s,
  onRemoveJob: g,
  onCancelJob,
  onRecoverJob,
  onExportComplete,
  hasDraft,
  draftCount = 0,
  isReviewActive = false,
  onReview,
  onJob,
  selectedJobId,
  filter: C,
  onFilter: I,
}) {
  let [i, p] = React.useState(""),
    [D, c] = React.useState(null),
    r =
      C === "queue"
        ? l.filter((job) =>
            job.fileName.toLowerCase().includes(i.trim().toLowerCase()),
          )
        : [],
    pendingCount = l.filter(
      (job) => job.stage === "queued" || queueActiveStages.has(job.stage),
    ).length,
    m = React.useMemo(() => {
      let h = i.trim().toLowerCase();
      return C === "queue"
        ? []
        : t.filter((y) =>
            C === "starred" && !y.starred
              ? !1
              : h
                ? y.title.toLowerCase().includes(h) ||
                  y.sourceFileName.toLowerCase().includes(h) ||
                  y.segments.some((S) => S.text.toLowerCase().includes(h))
                : !0,
          );
    }, [t, C, i]);
  return e
    ? jsxRuntime.jsxs("aside", {
        className:
          "w-[272px] lg:w-[288px] shrink-0 h-full border-r border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950 flex flex-col select-none",
        children: [
          jsxRuntime.jsxs("div", {
            className:
              "p-3 space-y-2.5 border-b border-neutral-200/80 dark:border-neutral-800/80 shrink-0",
            children: [
              jsxRuntime.jsxs("div", {
                className: "flex items-center gap-1.5",
                children: [
                  jsxRuntime.jsxs("div", {
                    className: "relative flex-1 min-w-0",
                    children: [
                      jsxRuntime.jsx(Search, {
                        className:
                          "w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none",
                      }),
                      jsxRuntime.jsx("input", {
                        ref: a,
                        type: "text",
                        value: i,
                        onChange: (h) => p(h.target.value),
                        placeholder:
                          C === "queue" ? "搜索队列..." : "搜索记录...",
                        className:
                          "w-full h-8 pl-8 pr-7 text-[12.5px] bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-[var(--dark-text-strong)] placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-300 transition-colors",
                      }),
                      i
                        ? jsxRuntime.jsx("button", {
                            type: "button",
                            onClick: () => p(""),
                            "aria-label": "清空搜索",
                            className:
                              "absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-800 dark:hover:text-[var(--dark-text)]",
                            children: jsxRuntime.jsx(X, {
                              className: "w-3 h-3",
                            }),
                          })
                        : jsxRuntime.jsx("span", {
                            className:
                              "hidden sm:inline font-mono text-[10px] text-neutral-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none",
                            children: "Ctrl+K",
                          }),
                    ],
                  }),
                ],
              }),
              jsxRuntime.jsxs("div", {
                className: "flex items-center justify-between text-[11.5px]",
                children: [
                  jsxRuntime.jsxs("div", {
                    className: "flex items-center gap-3",
                    children: [
                      jsxRuntime.jsxs("button", {
                        type: "button",
                        onClick: () => I("all"),
                        "aria-pressed": C === "all",
                        className: `pb-0.5 transition-colors whitespace-nowrap ${C === "all" ? "font-semibold text-neutral-950 dark:text-[var(--dark-text-strong)] border-b border-neutral-950 dark:border-[var(--dark-text)]" : "text-neutral-500 hover:text-neutral-900 dark:hover:text-[var(--dark-text)]"}`,
                        children: ["全部 ", t.length],
                      }),
                      jsxRuntime.jsxs("button", {
                        type: "button",
                        onClick: () => I("starred"),
                        className: `pb-0.5 transition-colors whitespace-nowrap ${C === "starred" ? "font-semibold text-neutral-950 dark:text-[var(--dark-text-strong)] border-b border-neutral-950 dark:border-[var(--dark-text)]" : "text-neutral-500 hover:text-neutral-900 dark:hover:text-[var(--dark-text)]"}`,
                        children: ["收藏 ", t.filter((h) => h.starred).length],
                        "aria-pressed": C === "starred",
                      }),
                      jsxRuntime.jsxs("button", {
                        type: "button",
                        onClick: () => I("queue"),
                        "aria-pressed": C === "queue",
                        className: "queue-filter",
                        children: [
                          "队列",
                          pendingCount ? " " + pendingCount : "",
                        ],
                      }),
                    ],
                  }),
                  C === "queue"
                    ? null
                    : t.length
                      ? jsxRuntime.jsx(MonoBatchExport, {
                          records: t,
                          onExportComplete,
                        })
                      : jsxRuntime.jsx("span", {
                          className:
                            "text-[11px] text-neutral-400 dark:text-[var(--dark-text-muted)]",
                          children: "可随时拖入音视频",
                        }),
                ],
              }),
            ],
          }),
          jsxRuntime.jsxs("div", {
            className: "flex-1 overflow-y-auto px-2 py-2 space-y-0.5",
            children: [
              jsxRuntime.jsx("button", {
                type: "button",
                onClick: d,
                className: "sidebar-new-card",
                "aria-label": "新建转录",
                title: "新建转录 (Ctrl+N)",
                children: jsxRuntime.jsx(Plus, {
                  className: "sidebar-new-card-icon",
                  strokeWidth: 1.7,
                  "aria-hidden": true,
                }),
              }),
              hasDraft &&
                jsxRuntime.jsxs("button", {
                  type: "button",
                  className: "transfer-nav",
                  "data-active": isReviewActive || undefined,
                  onClick: onReview,
                  children: [
                    jsxRuntime.jsx("span", {
                      className: "transfer-nav-dot",
                      "aria-hidden": true,
                    }),
                    jsxRuntime.jsxs("span", {
                      className: "transfer-nav-text",
                      children: [
                        jsxRuntime.jsx("span", {
                          className: "transfer-nav-title",
                          children: "待确认文件",
                        }),
                        draftCount > 0 &&
                          jsxRuntime.jsx("span", {
                            className: "transfer-nav-count",
                            children: `${draftCount} 个待处理`,
                          }),
                      ],
                    }),
                    jsxRuntime.jsx("span", {
                      className: "transfer-nav-arrow",
                      "aria-hidden": true,
                      children: "›",
                    }),
                  ],
                }),
              C === "queue"
                ? r.length
                  ? r.map((job) =>
                      transferJobCard(jsxRuntime.jsx, job, {
                        selected: job.id === selectedJobId,
                        onOpen: onJob,
                        onCancel: onCancelJob,
                        onRecover: onRecoverJob,
                        onRemove: g,
                        CloseIcon: X,
                      }),
                    )
                  : jsxRuntime.jsx("p", {
                      className: "queue-empty",
                      children: i ? "未找到相关任务" : "转录队列为空",
                    })
                : m.length === 0
                  ? jsxRuntime.jsxs("div", {
                      className: "px-4 py-12 text-center space-y-2",
                      children: [
                        jsxRuntime.jsx("p", {
                          className: "text-[12.5px] text-neutral-500",
                          children: i ? "未找到相关记录" : "暂无转录记录",
                        }),
                        !i &&
                          jsxRuntime.jsx("button", {
                            type: "button",
                            onClick: d,
                            className:
                              "text-[12px] font-medium text-neutral-900 dark:text-[var(--dark-text-strong)] underline underline-offset-2",
                            children: "导入音视频",
                          }),
                      ],
                    })
                  : m.map((h) => {
                      let y = !o && u === h.id,
                        S = countTranscriptWords(
                          h.segments.map((T) => T.text).join(" "),
                        );
                      return jsxRuntime.jsxs(
                        "div",
                        {
                          onClick: () => {
                            (c(null), n(h.id));
                          },
                          role: "button",
                          tabIndex: 0,
                          onKeyDown: (T) => {
                            (T.key === "Enter" || T.key === " ") &&
                              (T.preventDefault(), n(h.id));
                          },
                          className: `group px-2.5 py-2.5 rounded-md border cursor-pointer transition-colors ${y ? "bg-neutral-950 border-neutral-950 text-white dark:bg-[#23252a] dark:border-[#4b4f58] dark:text-[var(--dark-text-strong)]" : "border-transparent hover:bg-neutral-200/60 dark:hover:bg-neutral-900 text-neutral-900 dark:text-[var(--dark-text)]"}`,
                          children: [
                            jsxRuntime.jsxs("div", {
                              className:
                                "flex items-start justify-between gap-1.5",
                              children: [
                                jsxRuntime.jsx("h3", {
                                  title: h.title,
                                  className:
                                    "text-[13px] font-medium leading-snug line-clamp-1 flex-1 min-w-0",
                                  children: h.title,
                                }),
                                D === h.id
                                  ? jsxRuntime.jsxs("div", {
                                      className:
                                        "flex items-center gap-1 shrink-0",
                                      onClick: (T) => T.stopPropagation(),
                                      children: [
                                        jsxRuntime.jsx("button", {
                                          type: "button",
                                          onClick: () => {
                                            (s(h.id), c(null));
                                          },
                                          className: `px-1.5 py-0.5 text-[10.5px] font-medium rounded ${y ? "bg-white text-neutral-950 dark:bg-[var(--dark-control)] dark:text-[#111317]" : "bg-neutral-950 text-white dark:bg-[var(--dark-control)] dark:text-[#111317]"}`,
                                          children: "删除",
                                        }),
                                        jsxRuntime.jsx("button", {
                                          type: "button",
                                          onClick: () => c(null),
                                          className:
                                            "px-1 text-[10.5px] opacity-70 hover:opacity-100",
                                          children: "取消",
                                        }),
                                      ],
                                    })
                                  : jsxRuntime.jsxs("div", {
                                      className:
                                        "flex items-center gap-0.5 shrink-0",
                                      children: [
                                        jsxRuntime.jsx("button", {
                                          type: "button",
                                          onClick: (T) => {
                                            (T.stopPropagation(), f(h.id));
                                          },
                                          "aria-label": h.starred
                                            ? "取消收藏"
                                            : "收藏",
                                          className: `p-0.5 transition-opacity ${h.starred ? "opacity-100" : "opacity-0 group-hover:opacity-60 hover:!opacity-100"}`,
                                          children: jsxRuntime.jsx(Star, {
                                            className: "w-3 h-3",
                                            fill: h.starred
                                              ? "currentColor"
                                              : "none",
                                          }),
                                        }),
                                        jsxRuntime.jsx("button", {
                                          type: "button",
                                          onClick: (T) => {
                                            (T.stopPropagation(), c(h.id));
                                          },
                                          "aria-label": "删除记录",
                                          className:
                                            "p-0.5 opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity",
                                          children: jsxRuntime.jsx(Trash2, {
                                            className: "w-3 h-3",
                                          }),
                                        }),
                                      ],
                                    }),
                              ],
                            }),
                            jsxRuntime.jsxs("div", {
                              className:
                                "mt-1.5 flex items-center gap-1.5 text-[10.5px] font-mono tabular-nums text-neutral-400 dark:text-[var(--dark-text-muted)]",
                              children: [
                                jsxRuntime.jsx("span", {
                                  children: formatShortDateTime(h.createdAt),
                                }),
                                jsxRuntime.jsx("span", {
                                  "aria-hidden": "true",
                                  children: "·",
                                }),
                                jsxRuntime.jsx("span", {
                                  children: formatDuration(h.durationSec),
                                }),
                                jsxRuntime.jsx("span", {
                                  "aria-hidden": "true",
                                  children: "·",
                                }),
                                jsxRuntime.jsxs("span", {
                                  children: [S.toLocaleString(), " 字"],
                                }),
                              ],
                            }),
                          ],
                        },
                        h.id,
                      );
                    }),
            ],
          }),
        ],
      })
    : null;
}
export { RecordSidebar };
