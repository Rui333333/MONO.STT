import { useRef } from 'react';
import { formatDuration } from '../lib/formatting.js';
import type { TranscriptRecord } from '../lib/types';

interface Props {
  entries?: TranscriptRecord['deletedSegments'];
  onRestore(segmentId: string): void;
}

export function DeletedSegments({ entries = [], onRestore }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      {entries.length > 0 && (
        <button
          type="button"
          className="reading-deleted-trigger"
          aria-haspopup="dialog"
          onClick={() => dialog.current?.showModal()}
        >
          已删除段落
        </button>
      )}
      <dialog ref={dialog} className="reading-deleted-dialog" aria-labelledby="reading-deleted-title">
        <header>
          <h2 id="reading-deleted-title">已删除段落</h2>
          <button type="button" autoFocus onClick={() => dialog.current?.close()}>关闭</button>
        </header>
        {entries.length ? (
          <ul>
            {entries.slice().reverse().map(({ segment }) => (
              <li key={segment.id} className="reading-deleted-entry">
                <time dateTime={`PT${segment.startSec}S`}>{formatDuration(segment.startSec)}</time>
                <p>{segment.text || '空白段落'}</p>
                <button type="button" onClick={() => onRestore(segment.id)}>恢复</button>
              </li>
            ))}
          </ul>
        ) : <p role="status">没有已删除的段落</p>}
      </dialog>
    </>
  );
}
