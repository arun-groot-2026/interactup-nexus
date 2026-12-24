import { describe, expect, test } from 'vitest';
import { firstWord, longestPause, measure, seconds, speechThreshold, tooFastToTime, toSegments } from '../../src/components/home/speech';

/** Samples every 0.1s, on inside the given ranges. */
const talk = (duration: number, ...ranges: [number, number][]) =>
  Array.from({ length: duration * 10 }, (_, i) => ({ t: i / 10, on: ranges.some(([a, b]) => i / 10 >= a && i / 10 < b) }));

describe('threshold', () => {
  test('has a floor for a silent room and a ceiling for a loud one', () => {
    expect(speechThreshold([])).toBe(0.015);
    expect(speechThreshold([0, 0, 0])).toBe(0.01);
    expect(speechThreshold([0.5, 0.5])).toBe(0.12);
  });
  test('ignores one bump during calibration', () => {
    expect(speechThreshold([0.01, 0.01, 0.01, 0.01, 0.01, 0.4])).toBeCloseTo(0.02);
  });
});

describe('segments', () => {
  test('joins breaths, keeps real pauses', () => {
    const s = toSegments(talk(10, [1, 2], [2.2, 3], [5, 6]), 10);
    expect(s).toHaveLength(2);
    expect(s[0].start).toBeCloseTo(1);
    expect(s[0].end).toBeCloseTo(3);
  });
  test('drops clicks', () => expect(toSegments(talk(5, [1, 1.1]), 5)).toEqual([]));
  test('ignores the bell', () => {
    expect(firstWord(toSegments(talk(5, [0, 0.4], [2, 3]), 5, { ignoreBefore: 0.6 }))).toBeCloseTo(2);
    expect(firstWord(toSegments(talk(5, [0, 3]), 5, { ignoreBefore: 0.6 }))).toBeCloseTo(0.6);
  });
  test('closes speech that is still running at the end', () => expect(toSegments(talk(3, [2, 9]), 3).at(-1)?.end).toBe(3));
});

describe('measures', () => {
  test('one side', () => {
    const r = measure(talk(10, [2, 4], [7, 9]), 10);
    expect(r.speaking).toBeCloseTo(4);
    expect(r.firstWord).toBeCloseTo(2);
    expect(r.longestPause).toBeCloseTo(3);
  });
  test('silence before the first word and after the last is not a pause', () => {
    expect(longestPause([{ start: 3, end: 4 }])).toBe(0);
    expect(measure(talk(30, [1, 3], [4, 6]), 30).longestPause).toBeCloseTo(1);
  });
  test('talking straight through the bell gives no number', () => {
    const after = (...ranges: [number, number][]) => tooFastToTime(measure(talk(5, ...ranges), 5, { ignoreBefore: 0.6 }).segments, 0.6);
    expect(after([0, 3])).toBe(true);
    expect(after([0, 0.6], [0.8, 3])).toBe(true); // a breath as the ignored time ends
    expect(after([1.4, 3])).toBe(false);
    expect(after()).toBe(false);
    expect(tooFastToTime([{ start: 0.2, end: 1 }], 0)).toBe(false); // hold-to-talk ignores nothing
  });
  test('no speech at all', () => expect(measure(talk(5), 5)).toEqual({ segments: [], speaking: 0, longestPause: null, firstWord: null }));
  test('wording', () => {
    expect(seconds(2.84)).toBe('2.8 seconds');
    expect(seconds(1.02)).toBe('1 second');
  });
});
