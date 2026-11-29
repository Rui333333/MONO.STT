import { describe, expect, it } from 'vitest';
import { renderCharacterJson, subtitleCues, timedReadingPieces } from './subtitles';
import type { Segment } from './types';

const corrected: Segment = {
  id: 'segment',
  text: '甲B乙',
  startSec: 0,
  endSec: 3,
  words: [
    { text: '甲', startSec: 0, endSec: 0.5 },
    { text: 'B', startSec: 1, endSec: 2, estimated: true },
    { text: '乙', startSec: 2.5, endSec: 3 },
  ],
};

describe('word timing', () => {
  it('preserves surrounding word intervals and flags a correction as estimated', () => {
    const data = JSON.parse(renderCharacterJson({ title: 'Correction', language: 'zh', segments: [corrected] }));
    expect(data.segments[0].characters.map(({ startMs, endMs, timing }: Record<string, unknown>) => [startMs, endMs, timing]))
      .toEqual([[0, 500, 'whisper'], [1000, 2000, 'word_interpolated'], [2500, 3000, 'whisper']]);
    expect(timedReadingPieces(corrected).map(({ text, start }) => [text, start]))
      .toEqual([['甲', 0], ['B', 1], ['乙', 2.5]]);
  });

  it('falls back to segment timing when an edited line loses word alignment', () => {
    const edited = { ...corrected, text: '改' };
    expect(timedReadingPieces(edited)).toEqual([]);
    const data = JSON.parse(renderCharacterJson({ title: 'Edit', language: 'zh', segments: [edited] }));
    expect(data.segments[0].characters[0]).toMatchObject({
      startMs: 0, endMs: 3000, timing: 'segment_interpolated',
    });
  });
});

describe('subtitle cues', () => {
  it('limits long subtitles to two lines per cue and keeps their order', () => {
    const text = '这是一段用于验证字幕自动断行的中文转录内容。'.repeat(5);
    const cues = subtitleCues([{ id: 'long', text, startSec: 2, endSec: 12 }]);
    expect(cues.length).toBeGreaterThan(1);
    expect(cues.every((cue) => cue.text.split('\n').length <= 2)).toBe(true);
    expect(cues.map((cue) => cue.text.replaceAll('\n', '')).join('')).toBe(text);
    expect(cues[0].start).toBe(2);
    expect(cues.at(-1)?.end).toBe(12);
    expect(cues.every((cue, index) => index === 0 || cue.start >= cues[index - 1].end)).toBe(true);
  });
});
