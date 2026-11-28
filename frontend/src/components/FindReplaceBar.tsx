import { useEffect, useRef } from 'react';
import { Search, X, Replace, RotateCcw, BookMarked } from 'lucide-react';

interface Props {
  open: boolean;
  replaceOpen: boolean;
  canReplace: boolean;
  query: string;
  replaceText: string;
  caseSensitive: boolean;
  saveToGlossary: boolean;
  matchCount: number;
  glossaryRuleCount: number;
  canUndo: boolean;
  onQueryChange(value: string): void;
  onReplaceTextChange(value: string): void;
  onToggleCaseSensitive(): void;
  onToggleReplaceOpen(): void;
  onToggleSaveToGlossary(value: boolean): void;
  onReplaceAll(): void;
  onApplyGlossary(): void;
  onUndo(): void;
  onClose(): void;
}

export function FindReplaceBar({
  open,
  replaceOpen,
  canReplace,
  query,
  replaceText,
  caseSensitive,
  saveToGlossary,
  matchCount,
  glossaryRuleCount,
  canUndo,
  onQueryChange,
  onReplaceTextChange,
  onToggleCaseSensitive,
  onToggleReplaceOpen,
  onToggleSaveToGlossary,
  onReplaceAll,
  onApplyGlossary,
  onUndo,
  onClose,
}: Props) {
  const queryRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (replaceOpen && query && canReplace) {
      replaceRef.current?.focus();
    } else {
      queryRef.current?.focus();
      queryRef.current?.select();
    }
  }, [open, replaceOpen, canReplace]);

  if (!open) return null;

  const hasQuery = query.length > 0;
  const canSubmitReplace = canReplace && hasQuery && matchCount > 0 && replaceText !== query;

  return (
    <div
      className="find-replace-bar"
      role="region"
      aria-label="查找与替换"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div className="find-replace-row">
        <div className="find-replace-input-wrap">
          <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
          <input
            ref={queryRef}
            type="text"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="查找文内文字..."
            aria-label="查找文内文字"
            className="find-replace-input"
          />
          {hasQuery && (
            <span className="find-replace-count" aria-live="polite">
              {matchCount > 0 ? `${matchCount} 处` : '无匹配'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCaseSensitive}
          aria-pressed={caseSensitive}
          title="区分大小写"
          className={`find-replace-toggle ${caseSensitive ? 'active' : ''}`}
        >
          Aa
        </button>

        {canReplace && (
          <button
            type="button"
            onClick={onToggleReplaceOpen}
            aria-expanded={replaceOpen}
            className={`find-replace-btn ${replaceOpen ? 'active' : ''}`}
          >
            <Replace className="w-3.5 h-3.5" />
            <span>替换</span>
          </button>
        )}

        {canUndo && canReplace && (
          <button
            type="button"
            onClick={onUndo}
            className="find-replace-btn"
            title="撤销上次批量替换"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>撤销</span>
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="关闭查找与替换"
          className="find-replace-close"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {canReplace && replaceOpen && (
        <div className="find-replace-row find-replace-row-secondary">
          <div className="find-replace-input-wrap">
            <Replace className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            <input
              ref={replaceRef}
              type="text"
              value={replaceText}
              onChange={(event) => onReplaceTextChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing && canSubmitReplace) {
                  event.preventDefault();
                  onReplaceAll();
                }
              }}
              placeholder="替换为..."
              aria-label="替换为"
              className="find-replace-input"
            />
          </div>

          <button
            type="button"
            disabled={!canSubmitReplace}
            onClick={onReplaceAll}
            className="find-replace-primary"
          >
            全部替换
          </button>

          <label className="find-replace-checkbox" title="替换后自动保存到全局纠错词库，后续转录自动生效">
            <input
              type="checkbox"
              checked={saveToGlossary}
              onChange={(event) => onToggleSaveToGlossary(event.target.checked)}
            />
            <span>存入全局词库</span>
          </label>

          {glossaryRuleCount > 0 && (
            <button
              type="button"
              onClick={onApplyGlossary}
              className="find-replace-btn find-replace-glossary-btn"
              title={`将全局词库中的 ${glossaryRuleCount} 条替换规则应用到当前文档`}
            >
              <BookMarked className="w-3.5 h-3.5" />
              <span>应用全局词库 ({glossaryRuleCount})</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
