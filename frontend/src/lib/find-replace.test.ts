import { describe, expect, it } from 'vitest';
import {
  applyGlossaryToSegments,
  countSegmentMatches,
  mergeTranscriptionTerms,
  replaceInSegments,
  upsertGlossaryTerm,
} from './find-replace';

describe('find-replace and global glossary helpers', () => {
  const sample = [
    {
      id: 'seg-1',
      startSec: 0,
      endSec: 4,
      text: '今天去爱菲尔铁塔看爱菲尔夜景',
      words: [{ text: '今天去爱菲尔铁塔看爱菲尔夜景', startSec: 0, endSec: 4 }],
    },
    {
      id: 'seg-2',
      startSec: 4,
      endSec: 8,
      text: 'Whisper 和 whisper 都很好用',
    },
  ];

  it('counts matches with case sensitivity toggle', () => {
    expect(countSegmentMatches(sample, '爱菲尔')).toEqual({ matches: 2, segments: 1 });
    expect(countSegmentMatches(sample, 'whisper', false)).toEqual({ matches: 2, segments: 1 });
    expect(countSegmentMatches(sample, 'whisper', true)).toEqual({ matches: 1, segments: 1 });
  });

  it('replaces all matches and clears stale timed words on modified segments', () => {
    const result = replaceInSegments(sample, '爱菲尔', '埃菲尔');
    expect(result.replacedCount).toBe(2);
    expect(result.changedSegments).toBe(1);
    expect(result.segments[0].text).toBe('今天去埃菲尔铁塔看埃菲尔夜景');
    expect(result.segments[0].words).toBeUndefined();
    expect(result.segments[1]).toBe(sample[1]);
  });

  it('applies global glossary rules longest-first without cascading', () => {
    const result = applyGlossaryToSegments(sample, [
      { from: '爱菲尔', to: '埃菲尔' },
      { from: '爱菲尔铁塔', to: '巴黎铁塔' },
      { from: '', to: '仅提示词' },
    ]);
    expect(result.replacedCount).toBe(2);
    expect(result.segments[0].text).toBe('今天去巴黎铁塔看埃菲尔夜景');
  });

  it('upserts glossary terms without duplicating originals', () => {
    const first = upsertGlossaryTerm([], '爱菲尔', '埃菲尔');
    expect(first).toEqual({ glossary: [{ from: '爱菲尔', to: '埃菲尔' }], updated: false });

    const second = upsertGlossaryTerm(first.glossary, '爱菲尔', '埃菲尔铁塔');
    expect(second).toEqual({ glossary: [{ from: '爱菲尔', to: '埃菲尔铁塔' }], updated: true });
  });

  it('merges global and file terms with file overrides taking precedence', () => {
    const merged = mergeTranscriptionTerms(
      [
        { from: '爱菲尔', to: '埃菲尔' },
        { from: '', to: 'MONO.STT' },
      ],
      [
        { from: '爱菲尔', to: '巴黎铁塔' },
        { from: '卡夫卡', to: 'Kafka' },
      ],
    );
    expect(merged).toEqual([
      { from: '爱菲尔', to: '巴黎铁塔' },
      { from: '卡夫卡', to: 'Kafka' },
      { from: '', to: 'MONO.STT' },
    ]);
  });
});
