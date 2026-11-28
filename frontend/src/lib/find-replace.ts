export interface GlossaryTerm {
  from: string;
  to: string;
}

export interface ReplaceableSegment {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  words?: Array<{ text: string; startSec: number; endSec: number }>;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildSearchPattern(query: string, caseSensitive: boolean): RegExp | null {
  if (!query) return null;
  return new RegExp(escapeRegExp(query), caseSensitive ? 'g' : 'gi');
}

export function countSegmentMatches(
  segments: ReplaceableSegment[],
  query: string,
  caseSensitive = false,
): { matches: number; segments: number } {
  const pattern = buildSearchPattern(query, caseSensitive);
  if (!pattern) return { matches: 0, segments: 0 };

  let matches = 0;
  let matchedSegments = 0;
  for (const segment of segments) {
    const found = segment.text.match(pattern);
    if (found && found.length > 0) {
      matches += found.length;
      matchedSegments += 1;
    }
  }
  return { matches, segments: matchedSegments };
}

export function replaceInSegments<T extends ReplaceableSegment>(
  segments: T[],
  query: string,
  replacement: string,
  caseSensitive = false,
): { segments: T[]; replacedCount: number; changedSegments: number } {
  const pattern = buildSearchPattern(query, caseSensitive);
  if (!pattern) {
    return { segments, replacedCount: 0, changedSegments: 0 };
  }

  let replacedCount = 0;
  let changedSegments = 0;
  const nextSegments = segments.map((segment) => {
    let segmentMatches = 0;
    const nextText = segment.text.replace(pattern, () => {
      segmentMatches += 1;
      return replacement;
    });
    if (segmentMatches === 0 || nextText === segment.text) {
      return segment;
    }
    replacedCount += segmentMatches;
    changedSegments += 1;
    const updated: T = { ...segment, text: nextText };
    if ('words' in updated) {
      delete updated.words;
    }
    return updated;
  });

  return {
    segments: changedSegments > 0 ? nextSegments : segments,
    replacedCount,
    changedSegments,
  };
}

export function applyGlossaryToSegments<T extends ReplaceableSegment>(
  segments: T[],
  glossary: GlossaryTerm[] = [],
): { segments: T[]; replacedCount: number; changedSegments: number } {
  const rules = normalizeGlossaryTerms(glossary)
    .filter((term) => term.from && term.from !== term.to)
    .sort((a, b) => b.from.length - a.from.length);

  if (!rules.length) {
    return { segments, replacedCount: 0, changedSegments: 0 };
  }

  const lookup = new Map(rules.map((rule) => [rule.from, rule.to]));
  const pattern = new RegExp(rules.map((rule) => escapeRegExp(rule.from)).join('|'), 'g');

  let replacedCount = 0;
  let changedSegments = 0;
  const nextSegments = segments.map((segment) => {
    let segmentMatches = 0;
    const nextText = segment.text.replace(pattern, (matched) => {
      const target = lookup.get(matched);
      if (target === undefined || target === matched) return matched;
      segmentMatches += 1;
      return target;
    });
    if (segmentMatches === 0 || nextText === segment.text) {
      return segment;
    }
    replacedCount += segmentMatches;
    changedSegments += 1;
    const updated: T = { ...segment, text: nextText };
    if ('words' in updated) {
      delete updated.words;
    }
    return updated;
  });

  return {
    segments: changedSegments > 0 ? nextSegments : segments,
    replacedCount,
    changedSegments,
  };
}

export function normalizeGlossaryTerms(terms: unknown): GlossaryTerm[] {
  if (!Array.isArray(terms)) return [];
  const result: GlossaryTerm[] = [];
  const seenFrom = new Set<string>();
  const seenHints = new Set<string>();

  for (const item of terms) {
    if (!item || typeof item !== 'object') continue;
    const from = typeof (item as GlossaryTerm).from === 'string' ? (item as GlossaryTerm).from.trim() : '';
    const to = typeof (item as GlossaryTerm).to === 'string' ? (item as GlossaryTerm).to.trim() : '';
    if (!to) continue;
    if (from) {
      if (seenFrom.has(from)) continue;
      seenFrom.add(from);
      result.push({ from, to });
    } else {
      if (seenHints.has(to)) continue;
      seenHints.add(to);
      result.push({ from: '', to });
    }
  }
  return result;
}

export function upsertGlossaryTerm(
  glossary: GlossaryTerm[] = [],
  rawFrom: string,
  rawTo: string,
): { glossary: GlossaryTerm[]; updated: boolean } {
  const from = rawFrom.trim();
  const to = rawTo.trim();
  if (!to) return { glossary, updated: false };

  const normalized = normalizeGlossaryTerms(glossary);
  if (from) {
    const index = normalized.findIndex((item) => item.from === from);
    if (index >= 0) {
      const next = [...normalized];
      next[index] = { from, to };
      return { glossary: next, updated: true };
    }
    return { glossary: [...normalized, { from, to }], updated: false };
  }

  if (normalized.some((item) => !item.from && item.to === to)) {
    return { glossary: normalized, updated: true };
  }
  return { glossary: [...normalized, { from: '', to }], updated: false };
}

export function mergeTranscriptionTerms(
  globalTerms: GlossaryTerm[] = [],
  fileTerms: GlossaryTerm[] = [],
): GlossaryTerm[] {
  const merged = new Map<string, GlossaryTerm>();
  const hints = new Set<string>();
  const result: GlossaryTerm[] = [];

  for (const term of normalizeGlossaryTerms(globalTerms)) {
    if (term.from) {
      merged.set(term.from, term);
    } else {
      hints.add(term.to);
    }
  }

  for (const term of normalizeGlossaryTerms(fileTerms)) {
    if (term.from) {
      merged.set(term.from, term);
    } else {
      hints.add(term.to);
    }
  }

  for (const term of merged.values()) {
    result.push(term);
  }
  for (const hint of hints) {
    if (!result.some((item) => item.to === hint)) {
      result.push({ from: '', to: hint });
    }
  }
  return result;
}
