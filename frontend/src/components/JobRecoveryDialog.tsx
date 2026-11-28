import { useEffect, useLayoutEffect, useRef, useState } from 'react';

interface QueueJob {
  id: string;
  fileName: string;
  stage: string;
  error?: string;
}

interface DraftSummary {
  total: number;
  savedUntil: number;
  canResume?: boolean;
  resumeReason?: string;
}

declare const desktop: {
  invoke(command: 'draft_page', args: { jobId: string }): Promise<DraftSummary>;
};

declare const queueLabels: Record<string, string>;

interface Props {
  job: QueueJob;
  onRetry(jobId: string, resume: boolean): void;
  onClose(): void;
}

function formatDraftTime(seconds: number): string {
  const time = Math.max(0, Math.floor(seconds || 0));
  const part = (value: number) => String(value).padStart(2, '0');
  const minutes = part(Math.floor(time / 60) % 60);
  const hours = Math.floor(time / 3600);
  return (hours ? `${part(hours)}:` : '') + `${minutes}:${part(time % 60)}`;
}

export function JobRecoveryDialog({ job, onRetry, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<DraftSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useLayoutEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    desktop
      .invoke('draft_page', { jobId: job.id })
      .then((page) => {
        if (active) setDraft(page);
      })
      .catch((error) => {
        if (active) setLoadError(String(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [job.id]);

  const statusText =
    job.stage === 'error'
      ? job.error || queueLabels[job.stage] || '转录失败'
      : queueLabels[job.stage] || job.stage;

  function handleAction(resume: boolean) {
    dialog.current?.close();
    onRetry(job.id, resume);
  }

  return (
    <dialog
      ref={dialog}
      className="job-recovery-dialog"
      onClose={onClose}
      aria-labelledby="job-recovery-title"
      aria-describedby="job-recovery-status"
    >
      <h2 id="job-recovery-title">恢复选项</h2>
      <p className="job-recovery-file" title={job.fileName}>{job.fileName}</p>
      <p id="job-recovery-status" className="job-recovery-status">
        状态：{statusText}
      </p>
      {loading && <p className="job-recovery-meta">正在检查已保存的进度…</p>}
      {!loading && loadError && (
        <p className="job-recovery-meta" role="alert">读取已保存进度失败：{loadError}</p>
      )}
      {!loading && !loadError && draft && draft.total > 0 && (
        <p className="job-recovery-meta">
          已保存至 {formatDraftTime(draft.savedUntil)}（共 {draft.total} 段）
        </p>
      )}
      {!loading && !loadError && draft?.resumeReason && (
        <p className="job-recovery-meta">{draft.resumeReason}</p>
      )}
      <footer>
        <button type="button" onClick={() => dialog.current?.close()}>取消</button>
        <button
          type="button"
          className={!draft?.canResume ? 'job-recovery-primary' : undefined}
          onClick={() => handleAction(false)}
        >
          从头转录
        </button>
        {draft?.canResume && (
          <button
            type="button"
            autoFocus
            className="job-recovery-primary"
            onClick={() => handleAction(true)}
          >
            继续转录
          </button>
        )}
      </footer>
    </dialog>
  );
}
