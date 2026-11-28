import type { TranscriptRecord } from './types';

type EditableTranscript = Pick<TranscriptRecord, 'segments' | 'deletedSegments'>;

export function deleteSegment<T extends EditableTranscript>(record: T, segmentId: string): T {
  if (record.segments.length <= 1) return record;
  const index = record.segments.findIndex(segment => segment.id === segmentId);
  if (index < 0) return record;
  const segments = record.segments.slice();
  const [segment] = segments.splice(index, 1);
  return {
    ...record,
    segments,
    deletedSegments: [...(record.deletedSegments ?? []), { index, segment }],
  };
}

export function restoreDeletedSegment<T extends EditableTranscript>(record: T, segmentId: string): T {
  const history = record.deletedSegments ?? [];
  const historyIndex = history.findIndex(entry => entry.segment.id === segmentId);
  if (historyIndex < 0) return record;

  const restored = history[historyIndex];
  let position = restored.index;
  const remaining = history.slice(0, historyIndex);
  // Replay later deletions with the restored row still present. Deletions
  // before it move it left. Deletions after it now occur one position later.
  for (const entry of history.slice(historyIndex + 1)) {
    if (entry.index < position) {
      position--;
      remaining.push(entry);
    } else {
      remaining.push({ ...entry, index: entry.index + 1 });
    }
  }

  const segments = record.segments.slice();
  segments.splice(position, 0, restored.segment);
  return { ...record, segments, deletedSegments: remaining };
}
