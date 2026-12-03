import { CloseConfirmDialog } from './components/CloseConfirmDialog';
import { ExportSuccess } from './components/ExportSuccess';
import { GlobalGlossaryDialog } from './components/GlobalGlossaryEditor';
import { JobRecoveryDialog } from './components/JobRecoveryDialog';
import { mergeTranscriptionTerms, upsertGlossaryTerm } from './lib/find-replace';
import { renderCharacterJson } from './lib/subtitles';
import { flushSync } from "react-dom";
import * as React from "react";
import {
  loadModels,
  loadActiveModelId,
  loadRecords,
  loadSettings,
  saveSettings,
  saveActiveModelId,
  saveRecords,
  initialModels,
  sampleRecords,
} from "./lib/preferences-store.js";
import * as jsxRuntime from "react/jsx-runtime";
import { TitleBar } from "./components/title-bar.js";
import { RecordSidebar } from "./components/record-sidebar.js";
import { MonoDropdown } from "./components/widgets.js";
import { Plus, Trash2, Volume2, Play, Upload } from "lucide-react";
import { ImportMediaPage } from "./components/import-media.js";
import { TranscriptPane } from "./components/transcript-pane.js";
import { ModelLibrary } from "./components/model-library.js";
import { Preferences } from "./components/preferences.js";
function App() {
  React.useEffect(() => {
    startup.ready().then(MonoUpdates.start).catch(startup.fail);
  }, []);
  const [exportReceipt, setExportReceipt] = React.useState(null);
  const [recoveryJobId, setRecoveryJobId] = React.useState(null);
  const [closeDialogOpen, setCloseDialogOpen] = React.useState(false);
  const [screen, setScreen] = React.useState(null),
    [draft, setDraft] = React.useState([]),
    [termsPath, setTermsPath] = React.useState(null),
    [sidebarFilter, setSidebarFilter] = React.useState("all");
  let [sidebarOpen, setSidebarOpen] = React.useState(!0),
    [glossaryOpen, setGlossaryOpen] = React.useState(!1),
    [modelsOpen, setModelsOpen] = React.useState(!1),
    [preferencesOpen, setPreferencesOpen] = React.useState(!1),
    [models, setModels] = React.useState(() => loadModels()),
    [activeModelId, setActiveModelId] = React.useState(() =>
      loadActiveModelId(loadModels()),
    ),
    [records, setRecords] = React.useState(() => loadRecords()),
    [selectedRecordId, setSelectedRecordId] = React.useState(
      () => loadRecords()[0]?.id ?? null,
    ),
    [showImport, setShowImport] = React.useState(
      () => loadRecords().length === 0,
    ),
    [settings, setSettings] = React.useState(() => loadSettings()),
    [transcriptionOptions, setTranscriptionOptions] = React.useState({
      language: "auto",
      includeTimestamps: !0,
      vadFilter: !0,
    }),
    [dragOver, setDragOver] = React.useState(!1),
    [notice, setNotice] = React.useState(null),
    fileInput = React.useRef(null),
    searchInput = React.useRef(null),
    dragDepth = React.useRef(0),
    noticeTimer = React.useRef(null),
    modelTransfers = React.useRef(new Set()),
    notify = (v) => {
      (setNotice(v),
        noticeTimer.current && window.clearTimeout(noticeTimer.current),
        (noticeTimer.current = window.setTimeout(() => setNotice(null), 2400)));
    };
  const queue = useTranscriptionQueue(React, notify, renderCharacterJson, (record) =>
    setRecords((previous) => [
      record,
      ...previous.filter((item) => item.id !== record.id),
    ]),
  );
  const jobs = queue.jobs;
  const termsFile = draft.find((item) => item.path === termsPath);
  function saveFileTerms(path, terms) {
    setDraft((files) =>
      files.map((file) =>
        file.path === path
          ? {
              ...file,
              terms,
            }
          : file,
      ),
    );
    setTermsPath(null);
  }
  React.useEffect(() => {
    MonoUpdates.setBusy(
      jobs.some(
        (job) => job.stage === "queued" || queueActiveStages.has(job.stage),
      ),
    );
  }, [jobs]);
  (React.useEffect(() => {
    let v = document.documentElement;
    (v.classList.toggle("dark", settings.theme === "dark"),
      v.classList.toggle("light", settings.theme !== "dark"),
      saveSettings(settings));
  }, [settings]),
    React.useEffect(() => {
      saveActiveModelId(activeModelId);
    }, [activeModelId]),
    React.useEffect(() => {
      saveRecords(records);
    }, [records]),
    React.useEffect(() => {
      let v = (q) => {
        if (!(q.metaKey || q.ctrlKey)) return;
        let E = q.key.toLowerCase();
        E === "k"
          ? (q.preventDefault(),
            setSidebarOpen(!0),
            window.setTimeout(() => searchInput.current?.focus(), 20))
          : E === "n"
            ? (q.preventDefault(), setScreen(null), setShowImport(!0))
            : E === "," &&
              (q.preventDefault(), setPreferencesOpen((za) => !za));
      };
      return (
        window.addEventListener("keydown", v),
        () => window.removeEventListener("keydown", v)
      );
    }, []),
    React.useEffect(
      () => () => {
        noticeTimer.current && window.clearTimeout(noticeTimer.current);
      },
      [],
    ));
  let activeModel =
      models.find((v) => v.id === activeModelId && v.status === "downloaded") ||
      models.find((v) => v.status === "downloaded"),
    enqueue = (items) => {
      if (!items.length) return;
      if (!activeModel) {
        setModelsOpen(true);
        notify("请先下载或选择可用模型");
        return;
      }
      const itemsToQueue = items.map((item) => ({
        id: crypto.randomUUID(),
        fileName: item.name,
        path: item.path,
        modelId: activeModel.id,
        modelName: activeModel.name,
        options: {
          ...item.options,
          modelsDir: settings.modelsDir,
          computeDevice: settings.computeDevice,
          cpuThreads: settings.cpuThreads,
          terms: Array.isArray(item.terms)
            ? item.terms
            : mergeTranscriptionTerms(settings.globalTerms, []),
        },
        createdAt: new Date().toISOString(),
        stage: "queued",
        progress: 0,
      }));
      queue.enqueue(itemsToQueue);
      setScreen(itemsToQueue[0].id);
      setSidebarFilter("queue");
      setShowImport(false);
      setSidebarOpen(true);
    },
    reviewFiles = async (files) => {
      if (!files.length) return;
      try {
        let items = await desktop.paths(files);
        items = items.filter((item) =>
          /\.(mp4|mov|mkv|webm|avi|m4v|mp3|wav|m4a|aac|flac|ogg|opus|wma|m4b)$/i.test(
            item.name,
          ),
        );
        if (items.length < files.length) notify("已跳过不支持的文件");
        if (!items.length) return;
        setDraft((previous) => {
          const files = new Map(previous.map((item) => [item.path, item]));
          for (const item of items)
            if (!files.has(item.path))
              files.set(item.path, {
                ...item,
                options: {
                  language: transcriptionOptions.language,
                  vadFilter: transcriptionOptions.vadFilter,
                  characterJson: true,
                },
              });
          return [...files.values()];
        });
        setScreen("review");
        setSidebarOpen(true);
      } catch (err) {
        notify(String(err));
      }
    },
    openRecord = (id) => {
      setSelectedRecordId(id);
      setShowImport(false);
      setScreen(null);
    },
    liveJob = jobs.find((job) => job.id === screen),
    flow = screen === "review" || !!liveJob,
    openJob = (id) => {
      setScreen(id);
      setShowImport(false);
    },
    removeJob = (id) => {
      if (screen === id) setScreen(null);
      queue.remove(id);
    },
    pick = async () => {
      try {
        await reviewFiles(await desktop.invoke("pick_files"));
      } catch (err) {
        notify(String(err));
      }
    },
    pickFolder = async () => {
      try {
        await reviewFiles(await desktop.invoke("pick_media_folder"));
      } catch (err) {
        notify(String(err));
      }
    },
    trayHandlers = React.useRef({});
  trayHandlers.current = {
    "import-files": () => pick(),
    "import-folder": () => pickFolder(),
    preferences: () => setPreferencesOpen(true),
    "check-updates": () => MonoUpdates.open(),
    "request-close": () => {
      const action = settings.closeAction || "ask";
      if (action === "tray") {
        desktop.invoke("hide_main_window").catch((err) => notify(String(err)));
      } else if (action === "quit") {
        desktop.invoke("exit_app").catch((err) => notify(String(err)));
      } else {
        setCloseDialogOpen(true);
      }
    },
  };
  const handleConfirmClose = async (action, remember) => {
    setCloseDialogOpen(false);
    if (remember) {
      const next = { ...settings, closeAction: action };
      setSettings(next);
      saveSettings(next);
      try {
        await window.MonoStore?.queue;
      } catch {}
    }
    try {
      await desktop.invoke(action === "tray" ? "hide_main_window" : "exit_app");
    } catch (err) {
      notify(String(err));
    }
  };
  React.useEffect(() => {
    const listen = window.__TAURI__?.event?.listen;
    if (!listen) return;
    let active = true;
    const unlistenTray = listen("tray-action", ({ payload }) => {
      if (!active) return;
      trayHandlers.current[payload]?.();
    });
    const unlistenClose = listen("request-close", () => {
      if (!active) return;
      trayHandlers.current["request-close"]?.();
    });
    return () => {
      active = false;
      Promise.resolve(unlistenTray)
        .then((stop) => typeof stop === "function" && stop())
        .catch(() => {});
      Promise.resolve(unlistenClose)
        .then((stop) => typeof stop === "function" && stop())
        .catch(() => {});
    };
  }, []);
  let handleDragEnter = (v) => {
      (v.preventDefault(),
        (dragDepth.current += 1),
        v.dataTransfer.types.includes("Files") && setDragOver(!0));
    },
    handleDragLeave = (v) => {
      (v.preventDefault(),
        (dragDepth.current = Math.max(0, dragDepth.current - 1)),
        dragDepth.current === 0 && setDragOver(!1));
    },
    handleDrop = (v) => {
      (v.preventDefault(),
        (dragDepth.current = 0),
        setDragOver(!1),
        v.dataTransfer.files &&
          v.dataTransfer.files.length > 0 &&
          reviewFiles(Array.from(v.dataTransfer.files)));
    },
    scanModels = React.useEffect(() => {
      let active = true;
      modelLibrary
        .scan(settings.modelsDir)
        .then((installed) => {
          if (active)
            setModels((previous) =>
              modelLibrary
                .withInstalled(initialModels, installed)
                .map((model) =>
                  modelTransfers.current.has(model.id)
                    ? previous.find((entry) => entry.id === model.id)
                    : model,
                ),
            );
        })
        .catch((error) => {
          if (active) notify(String(error));
        });
      return () => {
        active = false;
      };
    }, [settings.modelsDir, modelsOpen]),
    setModelsDir = (path) => {
      if (modelTransfers.current.size)
        return notify("请等待下载完成或取消下载后再更改目录");
      if (path === settings.modelsDir) return;
      setModels(modelLibrary.withInstalled(initialModels, []));
      setSettings((settings) => ({
        ...settings,
        modelsDir: path,
        modelDirectoryVersion: 1,
      }));
    },
    pickModelsDir = async () => {
      try {
        const path = await modelLibrary.pick(settings.modelsDir);
        if (path) setModelsDir(path);
      } catch (error) {
        notify(String(error));
      }
    },
    downloadModel = async (id) => {
      if (modelTransfers.current.has(id)) return;
      modelTransfers.current.add(id);
      const update = (changes) =>
        setModels((models) =>
          models.map((model) =>
            model.id === id
              ? {
                  ...model,
                  ...changes,
                }
              : model,
          ),
        );
      update({
        status: "downloading",
        progress: 0,
        downloadSpeedMBs: 0,
        downloadVerifying: false,
      });
      try {
        const entry = initialModels.find((model) => model.id === id);
        const completed = await modelLibrary.download(
          {
            modelsDir: settings.modelsDir,
            model: id,
            source: settings.mirrorSource,
          },
          ({ bytes, speedMBs, phase }) =>
            update(
              phase === "verifying"
                ? {
                    progress: 99,
                    downloadVerifying: true,
                  }
                : {
                    progress: Math.min(
                      99,
                      (bytes / (entry.sizeMB * 1048576)) * 100,
                    ),
                    downloadSpeedMBs: speedMBs,
                    downloadVerifying: false,
                  },
            ),
        );
        update({
          status: completed ? "downloaded" : "not_downloaded",
          progress: completed ? 100 : 0,
          downloadSpeedMBs: undefined,
          downloadVerifying: false,
        });
        notify(completed ? `模型下载完成：${entry.name}` : "已取消下载");
      } catch (error) {
        update({
          status: "not_downloaded",
          progress: 0,
          downloadSpeedMBs: undefined,
          downloadVerifying: false,
        });
        notify(String(error));
      } finally {
        modelTransfers.current.delete(id);
      }
    },
    cancelModel = async (id) => {
      try {
        await modelLibrary.cancel(settings.modelsDir, id);
      } catch (error) {
        notify(String(error));
      }
    },
    updateRecord = (v) => {
      setRecords((q) => q.map((N) => (N.id === v.id ? v : N)));
    },
    deleteRecord = async (v) => {
      const player =
          selectedRecordId === v ? document.querySelector("audio") : null,
        source = player?.getAttribute("src");
      if (player) {
        player.pause();
        player.removeAttribute("src");
        player.load();
      }
      try {
        const result = await window.MonoStore.deleteRecords([v]);
        queue.remove(v);
        if (screen === v) setScreen(null);
        (setRecords((q) => {
          let N = q.filter((E) => E.id !== v);
          if (selectedRecordId === v) {
            let E = N[0]?.id ?? null;
            (setSelectedRecordId(E), E || setShowImport(!0));
          }
          return N;
        }),
          notify(
            result.pendingFiles?.length
              ? "记录已删除，正在使用的音频将在下次启动时清理"
              : "已删除记录及配套音频",
          ));
      } catch (error) {
        if (player?.isConnected && source) player.src = source;
        notify("删除失败：" + error);
      }
    },
    restoreExamples = () => {
      (setRecords((prev) => [
        ...sampleRecords,
        ...prev.filter((r) => !r.id.startsWith("rec-demo-")),
      ]),
        setSelectedRecordId(sampleRecords[0].id),
        setShowImport(!1),
        setScreen(null),
        notify("已恢复默认数据"));
    },
    dropHook = React.useEffect(() => {
      let active = true;
      let sub = window.__TAURI__.webview
        .getCurrentWebview()
        .onDragDropEvent(({ payload: v }) => {
          if (!active) return;
          setDragOver(v.type === "enter" || v.type === "over");
          if (v.type === "drop") reviewFiles(v.paths);
        });
      return () => {
        active = false;
        sub.then((off) => off());
      };
    }, [activeModelId, transcriptionOptions, settings]),
    changeTheme = (theme, event) =>
      themeTransition.run(theme, event, () => {
        const root = document.documentElement;
        root.classList.toggle("dark", theme === "dark");
        root.classList.toggle("light", theme !== "dark");
        flushSync(() =>
          setSettings((v) => ({
            ...v,
            theme,
          })),
        );
      }),
    selectedRecord =
      records.find((record) => record.id === screen) ??
      records.find((record) => record.id === selectedRecordId) ??
      records[0] ??
      null,
    liveRecord = liveJob ? liveTranscriptionRecord(liveJob) : null;
  return jsxRuntime.jsxs("div", {
    onDragEnter: handleDragEnter,
    onDragOver: (v) => v.preventDefault(),
    onDragLeave: handleDragLeave,
    onDrop: handleDrop,
    className:
      "h-screen w-screen overflow-hidden flex flex-col bg-white dark:bg-neutral-950 text-neutral-950 dark:text-[var(--dark-text-strong)] relative",
    children: [
      jsxRuntime.jsx("input", {
        ref: fileInput,
        type: "file",
        accept: "audio/*,.mp3,.wav,.m4a,.flac,.ogg,.webm",
        multiple: !0,
        onChange: (v) => {
          (v.target.files &&
            v.target.files.length > 0 &&
            reviewFiles(Array.from(v.target.files)),
            (v.target.value = ""));
        },
        className: "hidden",
      }),
      jsxRuntime.jsx(TitleBar, {
        sidebarOpen: sidebarOpen,
        onToggleSidebar: () => setSidebarOpen((v) => !v),
        models: models,
        activeModel: activeModel,
        onSelectModel: (v) => {
          setActiveModelId(v);
          let q = models.find((N) => N.id === v);
          q && notify(`\u5DF2\u5207\u6362\u6A21\u578B\uFF1A${q.name}`);
        },
        onOpenGlossary: () => setGlossaryOpen(!0),
        onOpenModelsSheet: () => setModelsOpen(!0),
        onOpenPreferences: () => setPreferencesOpen(!0),
        onTriggerImport: () => pick(),
        theme: settings.theme,
        onToggleTheme: (event) =>
          changeTheme(settings.theme === "light" ? "dark" : "light", event),
      }),
      jsxRuntime.jsxs("div", {
        className: "flex-1 min-h-0 flex overflow-hidden",
        children: [
          jsxRuntime.jsx(RecordSidebar, {
            open: sidebarOpen,
            searchInputRef: searchInput,
            records: records,
            jobs: jobs,
            selectedRecordId: flow ? null : (selectedRecord?.id ?? null),
            isCaptureMode: showImport || flow,
            hasDraft: draft.length > 0,
            draftCount: draft.length,
            isReviewActive: screen === "review",
            onReview: () => setScreen("review"),
            onJob: openJob,
            selectedJobId: liveJob?.id,
            filter: sidebarFilter,
            onFilter: setSidebarFilter,
            onSelectRecord: openRecord,
            onOpenCapture: () => {
              setScreen(null);
              setShowImport(!0);
            },
            onToggleStar: (v) => {
              setRecords((q) =>
                q.map((N) =>
                  N.id === v
                    ? {
                        ...N,
                        starred: !N.starred,
                      }
                    : N,
                ),
              );
            },
            onDeleteRecord: deleteRecord,
            onRemoveJob: removeJob,
            onCancelJob: queue.cancel,
            onRecoverJob: setRecoveryJobId,
            onExportComplete: setExportReceipt,
          }),
          jsxRuntime.jsx("main", {
            className: "flex-1 min-w-0 h-full overflow-hidden",
            children:
              screen === "review"
                ? transferReview(jsxRuntime.jsx, MonoDropdown, {
                    draft,
                    onEditTerms: setTermsPath,
                    onFileOptions: (path, changes) =>
                      setDraft((files) =>
                        files.map((file) =>
                          file.path === path
                            ? {
                                ...file,
                                options: {
                                  ...file.options,
                                  ...changes,
                                },
                              }
                            : file,
                        ),
                      ),
                    termsEditor: termsFile
                      ? jsxRuntime.jsx(
                          TransferTermsDialog,
                          {
                            React: React,
                            jsx: jsxRuntime.jsx,
                            file: termsFile,
                            globalTerms: settings.globalTerms || [],
                            onSave: saveFileTerms,
                            onClose: () => setTermsPath(null),
                          },
                          termsFile.path,
                        )
                      : null,
                    icons: {
                      add: Plus,
                      remove: Trash2,
                      audio: Volume2,
                      video: Play,
                    },
                    onAdd: pick,
                    onStart: () => {
                      enqueue(draft);
                      if (activeModel) setDraft([]);
                    },
                    onCancel: () => {
                      setDraft([]);
                      const next =
                        jobs.find((job) => queueActiveStages.has(job.stage)) ||
                        jobs.find((job) => job.stage === "queued");
                      if (next) openJob(next.id);
                      else setScreen(null);
                    },
                    onRemove: (path) =>
                      setDraft((prev) =>
                        prev.filter((item) => item.path !== path),
                      ),
                  })
                : !liveRecord && (showImport || !selectedRecord)
                  ? jsxRuntime.jsx(ImportMediaPage, {
                      activeModel: activeModel,
                      options: transcriptionOptions,
                      onChangeOptions: setTranscriptionOptions,
                      onTriggerFilePicker: () => pick(),
                      onPickFolder: async () => {
                        try {
                          await reviewFiles(
                            await desktop.invoke("pick_media_folder"),
                          );
                        } catch (err) {
                          notify(String(err));
                        }
                      },
                      onPasteFiles: reviewFiles,
                      dragging: dragOver,
                      onOpenModelsSheet: () => setModelsOpen(!0),
                    })
                  : jsxRuntime.jsx(TranscriptPane, {
                      record: liveRecord || selectedRecord,
                      liveJob,
                      onNotify: notify,
                      onCancelJob: queue.cancel,
                      onRetryJob: queue.retry,
                      onUpdateRecord: updateRecord,
                      globalTerms: settings.globalTerms || [],
                      onAddGlobalTerm: (from, to) =>
                        setSettings((previous) => ({
                          ...previous,
                          globalTerms: upsertGlossaryTerm(
                            previous.globalTerms || [],
                            from,
                            to,
                          ).glossary,
                        })),
                      follow: settings.followPlayback === true,
                      onToggleFollow: () =>
                        setSettings((settings) => ({
                          ...settings,
                          followPlayback: !settings.followPlayback,
                        })),
                      readingFontSize: settings.readingFontSize || "md",
                      exportOptions: settings.defaultExportOptions,
                      onChangeExportOptions: (v) =>
                        setSettings((q) => ({
                          ...q,
                          defaultExportOptions: v,
                        })),
                      onExportComplete: setExportReceipt,
                    }),
          }),
        ],
      }),
      jsxRuntime.jsx(GlobalGlossaryDialog, {
        open: glossaryOpen,
        terms: settings.globalTerms || [],
        onChange: (globalTerms) =>
          setSettings((previous) => ({
            ...previous,
            globalTerms,
          })),
        onClose: () => setGlossaryOpen(!1),
      }),
      jsxRuntime.jsx(ModelLibrary, {
        open: modelsOpen,
        onClose: () => setModelsOpen(!1),
        models: models,
        activeModelId: activeModel?.id || "",
        modelsDir: modelLibrary.displayDir(settings.modelsDir),
        onPickModelsDir: pickModelsDir,
        mirrorSource: settings.mirrorSource,
        onChangeMirrorSource: (v) =>
          setSettings((q) => ({
            ...q,
            mirrorSource: v,
          })),
        onStartDownload: downloadModel,
        onCancelDownload: cancelModel,
        onSetActiveModel: (v) => {
          setActiveModelId(v);
          let q = models.find((N) => N.id === v);
          q &&
            notify(`\u5DF2\u5207\u6362\u9ED8\u8BA4\u6A21\u578B\uFF1A${q.name}`);
        },
        onDeleteModel: () => notify("模型由本机管理，文件保存在模型目录中"),
      }),
      jsxRuntime.jsx(Preferences, {
        open: preferencesOpen,
        onClose: () => setPreferencesOpen(!1),
        settings: settings,
        onChangeSettings: setSettings,
        onChangeTheme: changeTheme,
        onResetSampleData: restoreExamples,
        onPickModelsDir: pickModelsDir,
        onResetModelsDir: () => setModelsDir(""),
      }),
      dragOver &&
        jsxRuntime.jsx("div", {
          className:
            "fixed inset-0 z-50 m-3 rounded-xl border-2 border-dashed border-neutral-950 dark:border-[#4b4f58] bg-white/90 dark:bg-neutral-950/90 backdrop-blur-xs flex items-center justify-center pointer-events-none",
          children: jsxRuntime.jsxs("div", {
            className: "text-center space-y-2.5",
            children: [
              jsxRuntime.jsx(Upload, {
                className:
                  "w-8 h-8 mx-auto text-neutral-950 dark:text-[var(--dark-text-strong)]",
                strokeWidth: 1.5,
              }),
              jsxRuntime.jsx("div", {
                className:
                  "text-[16px] font-semibold text-neutral-950 dark:text-[var(--dark-text-strong)]",
                children: "松开以确认转录文件",
              }),
              jsxRuntime.jsxs("div", {
                className: "text-[12.5px] text-neutral-500",
                children: [
                  "使用 ",
                  activeModel?.name || "本地模型",
                  " 处理 · 支持多文件同时拖入",
                ],
              }),
            ],
          }),
        }),
      exportReceipt && jsxRuntime.jsx(ExportSuccess, {
        receipt: exportReceipt,
        onClose: () => setExportReceipt(current => current?.id === exportReceipt.id ? null : current),
      }, exportReceipt.id),
      (() => {
        const recoveryJob = jobs.find(
          (job) => job.id === recoveryJobId && queueRetryStages.has(job.stage),
        );
        return (
          recoveryJob &&
          jsxRuntime.jsx(
            JobRecoveryDialog,
            {
              job: recoveryJob,
              onRetry: (jobId, resume) => {
                setRecoveryJobId(null);
                openJob(jobId);
                queue.retry(jobId, resume);
              },
              onClose: () =>
                setRecoveryJobId((current) =>
                  current === recoveryJob.id ? null : current,
                ),
            },
            recoveryJob.id,
          )
        );
      })(),
      jsxRuntime.jsx(CloseConfirmDialog, {
        open: closeDialogOpen,
        hasActiveJobs: jobs.some(
          (job) => job.stage === "queued" || queueActiveStages.has(job.stage),
        ),
        onCancel: () => setCloseDialogOpen(false),
        onConfirm: handleConfirmClose,
      }),
      notice &&
        jsxRuntime.jsx("div", {
          role: "status",
          "aria-live": "polite",
          className:
            "fixed top-24 right-4 z-50 px-3.5 py-2 text-[12.5px] font-medium bg-neutral-950 text-white dark:bg-[#23252a] dark:border dark:border-[#4b4f58] dark:text-[var(--dark-text-strong)] rounded-md shadow-lg max-w-xs truncate",
          children: notice,
        }),
    ],
  });
}
export default App;
