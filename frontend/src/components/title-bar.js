import * as jsxRuntime from "react/jsx-runtime";
import { BookMarked, Cpu, PanelLeft, Settings, Moon, Sun } from "lucide-react";
import { MonoDropdown } from "./widgets.js";
import { formatModelSize } from "../lib/formatting.js";
import * as React from "react";

function TitleBar({
  sidebarOpen: e,
  onToggleSidebar: a,
  models: t,
  activeModel: l,
  onSelectModel: u,
  onOpenGlossary,
  onOpenModelsSheet: o,
  onOpenPreferences: n,
  onTriggerImport: d,
  theme: x,
  onToggleTheme: g,
}) {
  const installed = t.filter((model) => model.status === "downloaded");
  const pending = t.find((model) => model.status === "downloading");
  const trigger = [
    jsxRuntime.jsx(
      Cpu,
      {
        className: "w-3.5 h-3.5 text-neutral-500 shrink-0",
        strokeWidth: 1.75,
      },
      "icon",
    ),
    jsxRuntime.jsx(
      "span",
      {
        className: "mono-dropdown-label",
        children: pending
          ? `下载 ${pending.name} (${Math.round(pending.progress)}%)`
          : l?.name || "选择或下载本地模型",
      },
      "value",
    ),
    !pending &&
      l &&
      jsxRuntime.jsx(
        "span",
        {
          className: "mono-dropdown-detail hidden sm:inline",
          children: l.format,
        },
        "format",
      ),
  ];
  return jsxRuntime.jsxs("header", {
    "data-tauri-drag-region": !0,
    className:
      "mono-titlebar h-11 px-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/90 dark:bg-neutral-950 flex items-center justify-between gap-3 select-none shrink-0 z-30",
    children: [
      jsxRuntime.jsxs("div", {
        className: "flex items-center gap-2 min-w-0",
        children: [
          jsxRuntime.jsx("button", {
            type: "button",
            onClick: a,
            "aria-label": e ? "收起记录栏" : "展开记录栏",
            title: e ? "收起记录栏" : "展开记录栏",
            className: `p-1.5 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-900 dark:focus-visible:ring-neutral-100 ${e ? "text-neutral-900 dark:text-[var(--dark-text-strong)] hover:bg-neutral-200/70 dark:hover:bg-neutral-800" : "text-neutral-500 hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] hover:bg-neutral-200/70 dark:hover:bg-neutral-800"}`,
            children: jsxRuntime.jsx(PanelLeft, {
              className: "w-4 h-4",
              strokeWidth: 1.75,
            }),
          }),
          jsxRuntime.jsx("span", {
            className: "h-3.5 w-px bg-neutral-200 dark:bg-neutral-800",
            "aria-hidden": "true",
          }),
          jsxRuntime.jsxs("div", {
            className: "flex items-center gap-2 pl-1",
            children: [
              jsxRuntime.jsx("img", {
                src: "wave-text.svg",
                className: "mono-brand-icon",
                alt: "",
                draggable: false,
              }),
              jsxRuntime.jsx("span", {
                className:
                  "text-[13px] font-semibold tracking-tight text-neutral-950 dark:text-[var(--dark-text-strong)] whitespace-nowrap",
                children: "MONO.STT",
              }),
            ],
          }),
        ],
      }),
      jsxRuntime.jsx(MonoDropdown, {
        label: "本地模型",
        value: l?.id,
        trigger,
        align: "center",
        minWidth: 282,
        empty: installed.length ? null : "尚未下载本地语音模型",
        items: [
          ...installed.map((model) => ({
            value: model.id,
            label: model.name,
            detail: `${model.format} · ${formatModelSize(model.sizeMB)} · ${model.speedLabel}`,
          })),
          {
            value: "manage",
            label: "管理与下载模型",
            action: o,
          },
        ],
        onChange: u,
      }),
      jsxRuntime.jsxs("div", {
        className: "flex items-center gap-1 shrink-0",
        children: [
          jsxRuntime.jsx("button", {
            type: "button",
            ref: MonoUpdates.bindButton,
            onClick: MonoUpdates.install,
            className: "title-update-button",
            children: jsxRuntime.jsx("span", {
              "aria-hidden": true,
              className: "title-update-ring",
            }),
          }),
          jsxRuntime.jsx("button", {
            type: "button",
            onClick: onOpenGlossary,
            title: "全局纠错词库",
            "aria-label": "全局纠错词库",
            className:
              "p-1.5 rounded-md text-neutral-600 dark:text-[var(--dark-text-secondary)] hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors",
            children: jsxRuntime.jsx(BookMarked, {
              className: "w-4 h-4",
              strokeWidth: 1.75,
            }),
          }),
          jsxRuntime.jsx("button", {
            type: "button",
            onClick: o,
            title: "本地模型库",
            className:
              "p-1.5 rounded-md text-neutral-600 dark:text-[var(--dark-text-secondary)] hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors",
            children: jsxRuntime.jsx(Cpu, {
              className: "w-4 h-4",
              strokeWidth: 1.75,
            }),
          }),
          jsxRuntime.jsx("button", {
            type: "button",
            onClick: n,
            title: "偏好设置 (Ctrl+,)",
            className:
              "p-1.5 rounded-md text-neutral-600 dark:text-[var(--dark-text-secondary)] hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors",
            children: jsxRuntime.jsx(Settings, {
              className: "w-4 h-4",
              strokeWidth: 1.75,
            }),
          }),
          jsxRuntime.jsx("button", {
            type: "button",
            onClick: g,
            "aria-label": x === "light" ? "切换深色外观" : "切换浅色外观",
            title: x === "light" ? "深色外观" : "浅色外观",
            className:
              "p-1.5 rounded-md text-neutral-600 dark:text-[var(--dark-text-secondary)] hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors",
            children:
              x === "light"
                ? jsxRuntime.jsx(Moon, {
                    className: "w-4 h-4",
                    strokeWidth: 1.75,
                  })
                : jsxRuntime.jsx(Sun, {
                    className: "w-4 h-4",
                    strokeWidth: 1.75,
                  }),
          }),
          jsxRuntime.jsx(MonoWindowButtons, {}),
        ],
      }),
    ],
  });
}

function MonoWindowButtons() {
  return monoWindowControls(React, jsxRuntime.jsx);
}
export { TitleBar };
