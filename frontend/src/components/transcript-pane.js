import { deleteSegment, restoreDeletedSegment } from '../lib/segment-history';
import { DeletedSegments } from './DeletedSegments';
import { FindReplaceBar } from './FindReplaceBar';
import {
  applyGlossaryToSegments,
  countSegmentMatches,
  replaceInSegments,
} from '../lib/find-replace';
import { useReadingPosition, indexReadingSegments, readingSegmentAt, useReadingAudio } from '../lib/reading-position';
import * as React from "react";
import {
  countTranscriptWords,
  formatFileSize,
  formatDateTime,
} from "../lib/formatting.js";
import {
  exportTranscript,
  renderMarkdown,
  renderPlainText,
  renderSrt,
} from "../lib/exports.js";
import * as jsxRuntime from "react/jsx-runtime";
import { Search, X, Plus, ArrowUp, LocateFixed } from "lucide-react";
import {
  MonoReadingMenu,
  MonoFeishuExport,
  MonoReadingTimeline,
  MonoReadingPreview,
} from "./widgets.js";
import { AudioPlayer } from "./AudioPlayer";

const playbackRates = [1, 1.25, 1.5, 2];

function TranscriptPane({
  record: baseRecord,
  onUpdateRecord: onUpdateRecord,
  exportOptions: exportOptions,
  onChangeExportOptions: onChangeExportOptions,
  onExportComplete: onExportComplete,
  follow,
  onToggleFollow,
  readingFontSize = "md",
  liveJob,
  onCancelJob,
  onRetryJob,
  onNotify,
  globalTerms = [],
  onAddGlobalTerm,
}) {
  const draft = useTranscriptionDraft(React, liveJob);
  const record = liveJob
    ? {
        ...baseRecord,
        audioPath: draft.page.audioPath,
        audioUrl: draft.page.audioUrl,
        durationSec: draft.page.durationSec,
        waveform: draft.page.waveform,
        segments: draft.page.segments,
      }
    : baseRecord;
  const [playing, setPlaying] = React.useState(false),
    [visited, setVisited] = React.useState(null);
  const [rateIndex, setRateIndex] = React.useState(0);
  const playbackRate = playbackRates[rateIndex];
  let [view, setView] = React.useState("timeline"),
    [currentTime, setCurrentTime] = React.useState(0),
    [searchOpen, setSearchOpen] = React.useState(!1),
    [replaceOpen, setReplaceOpen] = React.useState(!1),
    [searchText, setSearchText] = React.useState(""),
    [replaceText, setReplaceText] = React.useState(""),
    [caseSensitive, setCaseSensitive] = React.useState(!1),
    [saveToGlossary, setSaveToGlossary] = React.useState(!0),
    [undoSegments, setUndoSegments] = React.useState(null),
    [scrolledDown, setScrolledDown] = React.useState(!1),
    [copied, setCopied] = React.useState(!1);
  (React.useEffect(() => {
    (setCurrentTime(0),
      setSearchText(""),
      setReplaceText(""),
      setSearchOpen(!1),
      setReplaceOpen(!1),
      setUndoSegments(null),
      setScrolledDown(!1),
      setPlaying(false));
  }, [record.id]),
    React.useEffect(() => {
      const handleShortcut = (event) => {
        if (!(event.metaKey || event.ctrlKey)) return;
        const key = event.key.toLowerCase();
        if (key === "f") {
          event.preventDefault();
          setSearchOpen(true);
        } else if (key === "h" && !liveJob) {
          event.preventDefault();
          setSearchOpen(true);
          setReplaceOpen(true);
        }
      };
      window.addEventListener("keydown", handleShortcut);
      return () => window.removeEventListener("keydown", handleShortcut);
    }, [liveJob]));
  let segmentIndex = React.useMemo(
      () => indexReadingSegments(record.segments),
      [record.segments],
    ),
    activeSegmentId =
      liveJob && !playing
        ? (record.segments.at(-1)?.id ?? null)
        : readingSegmentAt(record.segments, segmentIndex, currentTime),
    reading = useReadingPosition(
      React,
      record.id,
      activeSegmentId,
      view === "timeline",
      playing,
      follow,
      searchText,
      () => setSearchText(""),
    ),
    wordCount = React.useMemo(
      () => countTranscriptWords(record.segments.map((M) => M.text).join(" ")),
      [record.segments],
    ),
    downloadTranscript = async (M) => {
      try {
        const snapshot = liveJob ? { ...record, title: `${record.title}（部分稿）` } : record;
        let Q = await exportTranscript(snapshot, M, exportOptions);
        if (Q) onExportComplete(Q);
      } catch (err) {
        alert(String(err));
      }
    },
    copyTranscript = async () => {
      let M =
        view === "markdown"
          ? renderMarkdown(record, exportOptions)
          : renderPlainText(record, exportOptions);
      (await navigator.clipboard.writeText(M),
        setCopied(!0),
        window.setTimeout(() => setCopied(!1), 1600));
    },
    editSegment = (M, Q) => {
      onUpdateRecord({
        ...record,
        segments: record.segments.map((Da) =>
          Da.id === M
            ? {
                ...Da,
                text: Q,
              }
            : Da,
        ),
      });
    },
    appendSegment = () => {
      let M = record.segments[record.segments.length - 1],
        Q = M ? Math.round(M.endSec) : 0;
      onUpdateRecord({
        ...record,
        segments: [
          ...record.segments,
          {
            id: `seg-${Date.now()}`,
            startSec: Q,
            endSec: Q + 10,
            text: "",
          },
        ],
      });
    },
    R = React.useMemo(() => {
      if (!searchText) return record.segments;
      return caseSensitive
        ? record.segments.filter((Q) => Q.text.includes(searchText))
        : record.segments.filter((Q) =>
            Q.text.toLowerCase().includes(searchText.toLowerCase()),
          );
    }, [record.segments, searchText, caseSensitive]),
    matchStats = React.useMemo(
      () => countSegmentMatches(record.segments, searchText, caseSensitive),
      [record.segments, searchText, caseSensitive],
    ),
    glossaryRuleCount = React.useMemo(
      () =>
        (globalTerms || []).filter(
          (term) => term.from?.trim() && term.to?.trim() && term.from.trim() !== term.to.trim(),
        ).length,
      [globalTerms],
    );

  function replaceAllMatches() {
    if (liveJob || !searchText) return;
    const result = replaceInSegments(
      record.segments,
      searchText,
      replaceText,
      caseSensitive,
    );
    if (result.replacedCount === 0) {
      onNotify("没有可替换的匹配项");
      return;
    }
    setUndoSegments(record.segments);
    onUpdateRecord({
      ...record,
      segments: result.segments,
    });
    const shouldSaveGlossary =
      saveToGlossary &&
      onAddGlobalTerm &&
      searchText.trim() &&
      replaceText.trim() &&
      searchText.trim() !== replaceText.trim();
    if (shouldSaveGlossary) {
      onAddGlobalTerm(searchText.trim(), replaceText.trim());
      onNotify(`已替换 ${result.replacedCount} 处，并存入全局纠错词库`);
    } else {
      onNotify(`已替换 ${result.replacedCount} 处（共 ${result.changedSegments} 段）`);
    }
    setSearchText("");
  }

  function applyGlobalGlossary() {
    if (liveJob) return;
    const result = applyGlossaryToSegments(record.segments, globalTerms);
    if (result.replacedCount === 0) {
      onNotify("当前文稿未命中全局纠错词库规则");
      return;
    }
    setUndoSegments(record.segments);
    onUpdateRecord({
      ...record,
      segments: result.segments,
    });
    onNotify(`已按全局词库纠正 ${result.replacedCount} 处（共 ${result.changedSegments} 段）`);
  }

  function undoLastReplace() {
    if (liveJob || !undoSegments) return;
    onUpdateRecord({
      ...record,
      segments: undoSegments,
    });
    setUndoSegments(null);
    onNotify("已撤销上次批量替换");
  }
  function removeSegment(segmentId) {
    if (liveJob) return;
    const next = deleteSegment(record, segmentId);
    if (next === record) return;
    onUpdateRecord(next);
    onNotify("已删除一行，可在「已删除段落」中恢复");
  }

  function restoreSegment(segmentId) {
    const next = restoreDeletedSegment(record, segmentId);
    if (next === record) return;
    onUpdateRecord(next);
    onNotify("已恢复删除的文字");
  }
  const readingAudio = useReadingAudio(React, record, onNotify);
  React.useLayoutEffect(() => {
    const panel = reading.viewport.current;
    if (
      panel &&
      liveJob &&
      view === "timeline" &&
      activeSegmentId &&
      draft.tail &&
      !playing &&
      !searchText
    ) {
      panel.scrollTop = panel.scrollHeight;
    }
  }, [
    record.id,
    activeSegmentId,
    view,
    searchText,
    !!liveJob,
    draft.tail,
    playing,
  ]);
  const timelineActions = React.useRef(null);
  React.useLayoutEffect(() => {
    timelineActions.current = {
      edit: editSegment,
      remove: removeSegment,
      seek: (time) => {
        setCurrentTime(time);
        const player = reading.viewport.current
          ?.closest(".reading-pane")
          ?.querySelector("audio");
        if (readingAudio.missing) readingAudio.failed();
        else if (player) {
          player.currentTime = time;
          player.play().catch(readingAudio.failed);
        }
      },
    };
  });
  const showTab = (tab) => {
    if (tab === view) return;
    setVisited((previous) => ({
      recordId: record.id,
      tabs: {
        ...(previous?.recordId === record.id ? previous.tabs : {}),
        [view]: true,
        [tab]: true,
      },
    }));
    setView(tab);
  };
  const hasTab = (tab) =>
    view === tab || (visited?.recordId === record.id && visited.tabs[tab]);
  return jsxRuntime.jsxs("div", {
    "data-font-size": readingFontSize,
    className:
      "reading-pane h-full flex flex-col bg-white dark:bg-neutral-950 overflow-hidden",
    children: [
      jsxRuntime.jsxs("div", {
        className:
          "h-10 px-5 border-b border-neutral-100 dark:border-neutral-900 flex items-center justify-between gap-3 shrink-0",
        children: [
          jsxRuntime.jsx("div", {
            className: "flex items-center gap-4 text-[12px]",
            children: [
              {
                id: "timeline",
                label: "时间轴",
              },
              {
                id: "markdown",
                label: "Markdown",
              },
              {
                id: "txt",
                label: "纯文本",
              },
            ].map((M) =>
              jsxRuntime.jsx(
                "button",
                {
                  type: "button",
                  onClick: () => showTab(M.id),
                  className: `h-10 border-b-2 transition-colors whitespace-nowrap ${view === M.id ? "border-neutral-950 dark:border-[var(--dark-text)] text-neutral-950 dark:text-[var(--dark-text-strong)] font-medium" : "border-transparent text-neutral-400 hover:text-neutral-800 dark:hover:text-[var(--dark-text)]"}`,
                  children: M.label,
                },
                M.id,
              ),
            ),
          }),
          jsxRuntime.jsxs("div", {
            className: "flex items-center gap-1.5 shrink-0",
            children: [
              !liveJob && jsxRuntime.jsx(DeletedSegments, {
                entries: record.deletedSegments,
                onRestore: restoreSegment,
              }, `deleted-${record.id}`),
              jsxRuntime.jsx("button", {
                type: "button",
                onClick: () => {
                  if (searchOpen) {
                    setSearchOpen(false);
                    setReplaceOpen(false);
                    setSearchText("");
                  } else {
                    setSearchOpen(true);
                  }
                },
                title: liveJob ? "文内查找 (Ctrl+F)" : "查找与替换 (Ctrl+F / Ctrl+H)",
                "aria-pressed": searchOpen,
                className: `p-1.5 rounded transition-colors ${searchOpen ? "text-neutral-950 dark:text-[var(--dark-text-strong)] bg-neutral-100 dark:bg-neutral-800" : "text-neutral-500 hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] hover:bg-neutral-100 dark:hover:bg-neutral-900"}`,
                children: jsxRuntime.jsx(Search, {
                  className: "w-3.5 h-3.5",
                }),
              }),
              liveJob
                ? record.segments.length > 0 && ["srt", "txt"].map((format) =>
                    jsxRuntime.jsx("button", {
                      type: "button",
                      className: "px-2 py-1 rounded border border-neutral-200 dark:border-neutral-800 text-xs whitespace-nowrap hover:bg-neutral-100 dark:hover:bg-neutral-900",
                      title: `导出已保存的部分稿（${format.toUpperCase()}）`,
                      onClick: () => void downloadTranscript(format),
                      children: `导出 ${format.toUpperCase()}`,
                    }, format),
                  )
                : jsxRuntime.jsx(
                    MonoReadingMenu,
                    {
                      starred: record.starred,
                      onStar: () =>
                        onUpdateRecord({
                          ...record,
                          starred: !record.starred,
                        }),
                      copied: copied,
                      onCopy: copyTranscript,
                      feishu: jsxRuntime.jsx(
                        MonoFeishuExport,
                        {
                          recordId: record.id,
                          title: record.title,
                          menuItem: true,
                          exportText: (format) =>
                            !record.segments.some((segment) =>
                              segment.text.trim(),
                            )
                              ? ""
                              : format === "srt"
                                ? renderSrt({
                                    ...record,
                                    segments: record.segments.map(
                                      (segment) => ({
                                        ...segment,
                                        text: segment.text.replace(
                                          /\s*[\r\n]+\s*/g,
                                          " ",
                                        ),
                                      }),
                                    ),
                                  })
                                : renderPlainText(
                                    {
                                      ...record,
                                      notes: "",
                                    },
                                    {
                                      includeMetadata: false,
                                      includeTimestamps: false,
                                    },
                                  ),
                        },
                        record.id,
                      ),
                      exportOptions: exportOptions,
                      onOptions: onChangeExportOptions,
                      onExport: downloadTranscript,
                    },
                    `menu-${record.id}`,
                  ),
            ],
          }),
        ],
      }),
      jsxRuntime.jsx(FindReplaceBar, {
        open: searchOpen,
        replaceOpen,
        canReplace: !liveJob,
        query: searchText,
        replaceText,
        caseSensitive,
        saveToGlossary,
        matchCount: matchStats.matches,
        glossaryRuleCount,
        canUndo: !!undoSegments,
        onQueryChange: setSearchText,
        onReplaceTextChange: setReplaceText,
        onToggleCaseSensitive: () => setCaseSensitive((value) => !value),
        onToggleReplaceOpen: () => setReplaceOpen((value) => !value),
        onToggleSaveToGlossary: setSaveToGlossary,
        onReplaceAll: replaceAllMatches,
        onApplyGlossary: applyGlobalGlossary,
        onUndo: undoLastReplace,
        onClose: () => {
          setSearchOpen(false);
          setReplaceOpen(false);
          setSearchText("");
        },
      }),
      liveJob &&
        transferLiveStatus(
          jsxRuntime.jsx,
          liveJob,
          onCancelJob,
          onRetryJob,
          draft,
        ),
      jsxRuntime.jsxs("div", {
        className: "reading-body",
        children: [
          jsxRuntime.jsx("div", {
            ref: reading.viewport,
            onScroll: (event) => {
              const panel = event.currentTarget;
              const awayFromTop = panel.scrollTop > 120;
              setScrolledDown((prev) => (prev === awayFromTop ? prev : awayFromTop));
              if (liveJob) {
                const distance =
                  panel.scrollHeight - panel.clientHeight - panel.scrollTop;
                if (distance >= 48) draft.pin();
                else if (distance < 24) draft.unpin();
              }
            },
            className: "reading-scroll flex-1 overflow-y-auto",
            children: jsxRuntime.jsxs("article", {
              className: "max-w-[740px] mx-auto px-7 sm:px-10 py-8 space-y-6",
              children: [
                jsxRuntime.jsxs("header", {
                  className:
                    "space-y-2 pb-5 border-b border-neutral-100 dark:border-neutral-900",
                  children: [
                    jsxRuntime.jsx("input", {
                      type: "text",
                      value: record.title,
                      readOnly: !!liveJob,
                      onChange: (M) =>
                        onUpdateRecord({
                          ...record,
                          title: M.target.value,
                        }),
                      "aria-label": "文档标题",
                      placeholder: "无标题记录",
                      className:
                        "w-full text-[22px] sm:text-[24px] font-semibold tracking-tight text-neutral-950 dark:text-[var(--dark-text-strong)] bg-transparent border-none p-0 focus:outline-none focus:ring-0",
                    }),
                    jsxRuntime.jsxs("div", {
                      className:
                        "flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-neutral-400 dark:text-[var(--dark-text-muted)] tabular-nums",
                      children: [
                        jsxRuntime.jsx("span", {
                          className: "truncate max-w-[240px]",
                          children: record.sourceFileName,
                        }),
                        jsxRuntime.jsx("span", {
                          "aria-hidden": "true",
                          children: "·",
                        }),
                        jsxRuntime.jsx("span", {
                          children: record.modelName,
                        }),
                        jsxRuntime.jsx("span", {
                          "aria-hidden": "true",
                          children: "·",
                        }),
                        jsxRuntime.jsx("span", {
                          className: "font-mono",
                          children: record.fileSizeBytes
                            ? formatFileSize(record.fileSizeBytes)
                            : "—",
                        }),
                        jsxRuntime.jsx("span", {
                          "aria-hidden": "true",
                          children: "·",
                        }),
                        jsxRuntime.jsx("span", {
                          className: "font-mono",
                          children: formatDateTime(record.createdAt),
                        }),
                        jsxRuntime.jsx("span", {
                          "aria-hidden": "true",
                          children: "·",
                        }),
                        jsxRuntime.jsxs("span", {
                          children: [wordCount.toLocaleString(), " 字"],
                        }),
                      ],
                    }),
                  ],
                }),
                hasTab("timeline") &&
                  jsxRuntime.jsxs("div", {
                    hidden: view !== "timeline",
                    className: "reading-view",
                    children: [
                      liveJob && !R.length && !searchText
                        ? jsxRuntime.jsx("p", {
                            className: "queue-live-empty",
                            children:
                              liveJob.stage === "queued"
                                ? "轮到此任务后，文字将在这里显示。"
                                : queueActiveStages.has(liveJob.stage)
                                  ? "正在等待第一段文字…"
                                  : "暂无转录内容",
                          })
                        : jsxRuntime.jsx(
                            MonoReadingTimeline,
                            {
                              segments: R,
                              activeId:
                                view === "timeline" ? activeSegmentId : null,
                              query: searchText,
                              time: currentTime,
                              canRemove: !liveJob && record.segments.length > 1,
                              readOnly: !!liveJob,
                              canSeek: !liveJob || !!record.audioUrl,
                              actions: timelineActions,
                              viewport: reading.viewport,
                            },
                            record.id,
                          ),
                      !liveJob &&
                        jsxRuntime.jsx("div", {
                          className: "pt-3 pl-15",
                          children: jsxRuntime.jsxs("button", {
                            type: "button",
                            onClick: appendSegment,
                            className:
                              "inline-flex items-center gap-1 text-[12px] text-neutral-400 hover:text-neutral-900 dark:hover:text-[var(--dark-text-strong)] transition-colors",
                            children: [
                              jsxRuntime.jsx(Plus, {
                                className: "w-3.5 h-3.5",
                              }),
                              jsxRuntime.jsx("span", {
                                children: "追加段落",
                              }),
                            ],
                          }),
                        }),
                      !liveJob &&
                        jsxRuntime.jsx("div", {
                          className:
                            "pt-8 mt-8 border-t border-neutral-100 dark:border-neutral-900",
                          children: jsxRuntime.jsx("textarea", {
                            value: record.notes || "",
                            onChange: (M) =>
                              onUpdateRecord({
                                ...record,
                                notes: M.target.value,
                              }),
                            rows: 2,
                            placeholder: "补充备注（导出文档时将附于文末）...",
                            className:
                              "reading-copy w-full text-[13px] text-neutral-600 dark:text-[var(--dark-text-secondary)] placeholder:text-neutral-400 dark:placeholder:text-neutral-600 bg-transparent resize-none border-none p-0 focus:outline-none focus:ring-0",
                          }),
                        }),
                    ],
                  }),
                ...["markdown", "txt"].filter(hasTab).map((format) =>
                  jsxRuntime.jsx(
                    "div",
                    {
                      hidden: view !== format,
                      className: "reading-view",
                      children: jsxRuntime.jsx(MonoReadingPreview, {
                        record: record,
                        options: exportOptions,
                        format,
                        visible: view === format,
                      }),
                    },
                    record.id + format,
                  ),
                ),
              ],
            }),
          }),
        ],
      }),
      liveJob &&
      !playing &&
      view === "timeline" &&
      !draft.tail &&
      record.segments.length > 0 &&
      !searchText
        ? jsxRuntime.jsx("button", {
            type: "button",
            className: "reading-return",
            onClick: () => {
              draft.followTail();
              const panel = reading.viewport.current;
              if (panel) {
                panel.scrollTo({ top: panel.scrollHeight, behavior: "smooth" });
              }
            },
            children: "回到最新",
          })
        : reading.visible &&
          jsxRuntime.jsx("button", {
            type: "button",
            className: "reading-return",
            onClick: reading.reveal,
            children: "回到当前朗读行",
          }),
      jsxRuntime.jsxs("div", {
        className: `reading-dock${!liveJob || record.audioUrl ? " reading-dock-with-player" : ""}`,
        role: "toolbar",
        "aria-label": "阅读快捷工具",
        children: [
          scrolledDown &&
            jsxRuntime.jsx("button", {
              type: "button",
              className: "reading-dock-btn",
              title: "回到顶部",
              "aria-label": "回到顶部",
              onClick: () => {
                const panel = reading.viewport.current;
                if (panel) panel.scrollTo({ top: 0, behavior: "smooth" });
              },
              children: jsxRuntime.jsx(ArrowUp, {
                className: "w-4 h-4",
                strokeWidth: 1.8,
              }),
            }),
          scrolledDown &&
            jsxRuntime.jsx("span", {
              className: "reading-dock-divider",
              "aria-hidden": true,
            }),
          jsxRuntime.jsx("button", {
            type: "button",
            className: `reading-dock-btn${follow ? " active" : ""}`,
            disabled: view !== "timeline" || !onToggleFollow,
            "aria-pressed": view === "timeline" ? !!follow : undefined,
            title:
              view !== "timeline"
                ? "仅在时间轴视图支持滚动跟随"
                : follow
                  ? "滚动跟随：已开启"
                  : "滚动跟随：已关闭",
            "aria-label": follow ? "关闭滚动跟随" : "开启滚动跟随",
            onClick: onToggleFollow,
            children: jsxRuntime.jsx(LocateFixed, {
              className: "w-4 h-4",
              strokeWidth: 1.8,
            }),
          }),
          record.audioUrl && jsxRuntime.jsxs(React.Fragment, {
            children: [
              jsxRuntime.jsx("span", {
                className: "reading-dock-divider",
                "aria-hidden": true,
              }),
              jsxRuntime.jsx("button", {
                type: "button",
                className: `reading-dock-btn reading-dock-rate${playbackRate !== 1 ? " active-subtle" : ""}`,
                title: `切换播放倍速（当前 ${playbackRate}×）`,
                "aria-label": `切换播放倍速（当前 ${playbackRate}×）`,
                onClick: () => setRateIndex((index) => (index + 1) % playbackRates.length),
                children: `${playbackRate}×`,
              }),
            ],
          }),
        ],
      }),
      (!liveJob || record.audioUrl) &&
        jsxRuntime.jsx(AudioPlayer, {
          onPlayingChange: (value) => {
            setPlaying(value);
            if (value) readingAudio.playing();
          },
          onAudioError: readingAudio.failed,
          onAudioProbe: readingAudio.probe,
          audioMissing: readingAudio.missing,
          waveform: record.waveform,
          durationSec: record.durationSec,
          audioUrl: record.audioUrl,
          playbackRate,
          adjacentSentenceTime:
            view === "timeline"
              ? (time, direction) => {
                  const position = time + 0.002;
                  const segments = record.segments;
                  const current = readingSegmentAt(segments, segmentIndex, position);
                  const target = direction === 1
                    ? segments.find((segment) => segment.startSec > position)
                    : current
                      ? segments[segments.findIndex((segment) => segment.id === current) - 1]
                      : segments.findLast((segment) => segment.startSec < position);
                  if (target) {
                    reading.revealSegment(target.id);
                    return target.startSec;
                  }
                }
              : undefined,
          currentTime: currentTime,
          onSeek: (M) => setCurrentTime(M),
          onTimeUpdate: (M) => setCurrentTime(M),
        }),
    ],
  });
}
export { TranscriptPane };
