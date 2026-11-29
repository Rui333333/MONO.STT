import type { Segment, TimedWord, TranscriptRecord } from './types';

function modelWords(segment: Segment) {
  const words = segment.words;
  return words?.length && words.map(word => word.text).join('') === segment.text ? words : undefined;
}

export function timedReadingPieces(segment: Segment) {
  const words = modelWords(segment);
  if (!words) return [];
  return words.flatMap(word => {
    const parts = word.text.match(/\p{Script=Han}|[^\p{Script=Han}]+/gu) || [];
    const step = (word.endSec - word.startSec) / parts.length;
    return parts.map((text, index) => ({
      text, start: word.startSec + index * step, end: word.startSec + (index + 1) * step,
    }));
  });
}

export function renderCharacterJson(record: Pick<TranscriptRecord, 'title' | 'language' | 'segments'>) {
  const graphemes = new Intl.Segmenter(undefined, {granularity:'grapheme'});
  const milliseconds = (seconds: number) => Number.isFinite(seconds) ? Math.round(seconds * 1000) : null;
  const segments = record.segments.map(segment => {
    let offset = 0;
    const alignedWords = modelWords(segment);
    const words: TimedWord[] = alignedWords ?? [segment];
    const characters = words.flatMap(word => {
      const units = [...graphemes.segment(word.text)];
      const spoken = units.filter(unit => /[\p{L}\p{N}]/u.test(unit.segment)).length;
      const start = word.startSec;
      const end = word.endSec;
      let spokenIndex = 0;
      const entries = units.map(({segment:text, index}) => {
        const hasTime = /[\p{L}\p{N}]/u.test(text) && Number.isFinite(start) && Number.isFinite(end) && end > start;
        const position = spokenIndex;
        if (hasTime) spokenIndex++;
        const time = (index: number) => milliseconds(start + (end - start) * index / spoken);
        return {
          text, offset:offset + index,
          startMs:hasTime ? time(position) : null,
          endMs:hasTime ? time(position + 1) : null,
          timing:hasTime ? (
            !alignedWords ? 'segment_interpolated' :
            word.estimated || spoken > 1 ? 'word_interpolated' : 'whisper'
          ) : null,
        };
      });
      offset += word.text.length;
      return entries;
    });
    return {
      text:segment.text, startMs:milliseconds(segment.startSec), endMs:milliseconds(segment.endSec),
      characters,
    };
  });
  return JSON.stringify({schemaVersion:1, title:record.title, language:record.language, timeUnit:'ms',
    offsetUnit:'utf16', segments}, null, 2) + '\n';
}

export function subtitleCues(segments: Segment[]) {
  const cues = [];
  for (const segment of segments) {
    const words = timedReadingPieces(segment);
    const units = [...segment.text.replace(/\s*\n\s*/g, ' ')];
    const ends = [];
    let offset = 0;
    for (const word of words) {
      offset += [...word.text].length;
      ends[offset] = word.end;
    }
    const width = units.some(char => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(char)) ? 22 : 42;
    let start = segment.startSec;
    for (let pos = 0; pos < units.length;) {
      const lines = [];
      for (let row = 0; row < 2 && pos < units.length; row++) {
        let cut = Math.min(pos + width, units.length);
        if (cut < units.length) {
          for (let j = cut; j > pos + width * 0.6; j--) {
            if (/[\s，。！？、；,.!?;]/u.test(units[j - 1])) { cut = j; break; }
          }
        }
        lines.push(units.slice(pos, cut).join('').trim());
        pos = cut;
      }
      const estimate = segment.startSec + (segment.endSec - segment.startSec) * pos / units.length;
      const aligned = ends[pos];
      const end = pos === units.length ? segment.endSec
        : aligned > start && aligned < segment.endSec ? aligned
        : estimate > start ? estimate
        : start + (segment.endSec - start) / (units.length - pos + 1);
      if (end > start) {
        cues.push({start, end, text: lines.join('\n')});
        start = end;
      }
    }
  }
  return cues;
}
