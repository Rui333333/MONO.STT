import { useEffect, useMemo, useState } from 'react';
import { BookMarked, Plus, Search, Trash2, X } from 'lucide-react';
import { GlossaryTerm, upsertGlossaryTerm } from '../lib/find-replace';

interface Props {
  open: boolean;
  terms: GlossaryTerm[];
  onChange(next: GlossaryTerm[]): void;
  onClose(): void;
}

export function GlobalGlossaryDialog({ open, terms, onChange, onClose }: Props) {
  const [fromInput, setFromInput] = useState('');
  const [toInput, setToInput] = useState('');
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const filteredTerms = useMemo(() => {
    const keyword = filter.trim().toLowerCase();
    return terms
      .map((term, index) => ({ term, index }))
      .filter(({ term }) => {
        if (!keyword) return true;
        return (
          term.from.toLowerCase().includes(keyword) ||
          term.to.toLowerCase().includes(keyword)
        );
      });
  }, [terms, filter]);

  if (!open) return null;

  function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    const to = toInput.trim();
    const from = fromInput.trim();
    if (!to) {
      setError('请输入正确写法');
      return;
    }
    const { glossary } = upsertGlossaryTerm(terms, from, to);
    onChange(glossary);
    setFromInput('');
    setToInput('');
    setError('');
  }

  function handleRemove(index: number) {
    onChange(terms.filter((_, itemIndex) => itemIndex !== index));
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-neutral-950/40 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="全局纠错词库"
        className="w-full max-w-2xl rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-2xl overflow-hidden flex flex-col max-h-[84vh]"
      >
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookMarked className="w-4 h-4 text-neutral-700 dark:text-[var(--dark-text)] shrink-0" strokeWidth={1.75} />
            <h2 className="text-[15px] font-semibold text-neutral-950 dark:text-[var(--dark-text-strong)]">
              全局纠错词库
            </h2>
            <span className="px-2 py-0.5 text-[11px] font-mono tabular-nums rounded-full bg-neutral-200/70 dark:bg-neutral-800 text-neutral-600 dark:text-[var(--dark-text)]">
              {terms.length} 条
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭全局纠错词库"
            className="p-1 text-neutral-400 hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 flex-1 min-h-0 flex flex-col">
          <p className="text-[12.5px] text-neutral-500 leading-relaxed shrink-0">
            每次开始转录都会自动生效。填写「易错词 → 正确写法」会在识别后自动纠正；只填「正确写法」将作为识别提示词。单文件单独设置的同名易错词会优先覆盖全局规则。
          </p>

          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5 items-center shrink-0">
            <input
              type="text"
              value={fromInput}
              onChange={(event) => {
                setFromInput(event.target.value);
                setError('');
              }}
              placeholder="易错词（选填，例如：爱菲尔铁塔）"
              aria-label="易错词（选填）"
              className="h-9 px-3 text-[13px] bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-900 dark:text-[var(--dark-text-strong)] focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-300"
            />
            <input
              type="text"
              value={toInput}
              onChange={(event) => {
                setToInput(event.target.value);
                setError('');
              }}
              placeholder="正确写法（例如：埃菲尔铁塔）"
              aria-label="正确写法"
              className="h-9 px-3 text-[13px] bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-900 dark:text-[var(--dark-text-strong)] focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-300"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 text-[13px] font-medium rounded-md bg-neutral-950 text-white dark:bg-[var(--dark-control)] dark:text-[#111317] dark:hover:bg-[var(--dark-control-hover)] hover:opacity-90 transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>添加词条</span>
            </button>
          </form>

          {error && (
            <p role="alert" className="text-[12px] text-rose-500 shrink-0">
              {error}
            </p>
          )}

          {terms.length > 0 && (
            <div className="relative shrink-0">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder="筛选已有词条..."
                aria-label="筛选已有词条"
                className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-900 dark:text-[var(--dark-text-strong)] focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-300"
              />
            </div>
          )}

          <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-hidden flex-1 min-h-[260px] flex flex-col">
            <div className="grid grid-cols-[1fr_1fr_44px] gap-3 px-4 py-2 text-[11.5px] font-medium text-neutral-500 bg-neutral-50/80 dark:bg-neutral-900/70 border-b border-neutral-200/80 dark:border-neutral-800 shrink-0">
              <span>易错词 / 类型</span>
              <span>正确写法</span>
              <span className="text-right">操作</span>
            </div>

            {filteredTerms.length === 0 ? (
              <div className="flex-1 flex items-center justify-center px-6 py-12 text-center text-[13px] text-neutral-400 dark:text-[var(--dark-text-muted)]">
                {terms.length === 0
                  ? '暂无全局纠错词。你可以在上方添加，或在文内「查找与替换」时勾选「存入全局词库」。'
                  : '没有匹配的词条'}
              </div>
            ) : (
              <ul className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-900">
                {filteredTerms.map(({ term, index }) => (
                  <li
                    key={`${term.from}-${term.to}-${index}`}
                    className="grid grid-cols-[1fr_1fr_44px] gap-3 items-center px-4 py-2.5 text-[13px] hover:bg-neutral-50 dark:hover:bg-neutral-900/60"
                  >
                    <div className="min-w-0">
                      {term.from ? (
                        <span className="text-neutral-500 line-through break-all">{term.from}</span>
                      ) : (
                        <span className="inline-flex px-2 py-0.5 text-[11px] rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500">
                          识别提示词
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 font-medium text-neutral-900 dark:text-[var(--dark-text-strong)] break-all">
                      {term.to}
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemove(index)}
                        aria-label={`删除词条 ${term.to}`}
                        title="删除词条"
                        className="p-1.5 text-neutral-400 hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] hover:bg-neutral-200/60 dark:hover:bg-neutral-800 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
