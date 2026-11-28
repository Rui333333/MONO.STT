import { expect, it } from 'vitest';
import { deleteSegment, restoreDeletedSegment } from './segment-history';
import type { Segment, TranscriptRecord } from './types';

it.each([['a', 'b'], ['b', 'a']])('restores %s then %s after serialization and preserves other edits', (first, second) => {
  const a = { id: 'a', text: '第一行', startSec: 0, endSec: 1 };
  const b: Segment = { id: 'b', text: '第二行', startSec: 1, endSec: 2,
    words: [{ text: '第二行', startSec: 1, endSec: 2 }] };
  const c = { id: 'c', text: '第三行', startSec: 2, endSec: 3 };
  const original = { segments: [a, b, c], deletedSegments: [] };
  const afterDeleting = deleteSegment(deleteSegment(original, b.id), a.id);
  const reloaded: Pick<TranscriptRecord, 'segments' | 'deletedSegments'> = JSON.parse(JSON.stringify({
    ...afterDeleting, segments: [{ ...c, text: '第三行已校对' }],
  }));
  const partiallyRestored = restoreDeletedSegment(reloaded, first);
  expect(partiallyRestored.deletedSegments?.map(entry => entry.segment.id)).toEqual([second]);
  expect(restoreDeletedSegment(partiallyRestored, second)).toEqual({
    segments: [a, b, { ...c, text: '第三行已校对' }],
    deletedSegments: [],
  });
});

it('rebases a later deletion at the same index when the earlier row is restored first', () => {
  const segments = ['a', 'b', 'c', 'd'].map((id, index) => ({
    id, text: id, startSec: index, endSec: index + 1,
  }));
  const deleted = deleteSegment(deleteSegment({ segments }, 'b'), 'c');
  const restored = restoreDeletedSegment(deleted, 'b');
  expect(restored.segments.map(segment => segment.id)).toEqual(['a', 'b', 'd']);
  expect(restoreDeletedSegment(restored, 'c').segments).toEqual(segments);
});
