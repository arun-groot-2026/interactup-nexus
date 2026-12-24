import { describe, expect, test } from 'vitest';
import { collegeMessage, companyMessage, estimate, lengthNote, limits, readStudents, routeFrom, rupees, tidy, wellFormed } from '../../src/components/partner/message';
import { whatsapp } from '../../src/lib/links';
import { cities, projectTracks } from '../../src/data/site';

const college = { want: '', city: '', students: '', month: '' } as const;
const company = { track: '', cities: [], month: '', goal: '' };
const decoded = (message: string) => new URL(whatsapp(message)).searchParams.get('text');

describe('route from the address', () => {
  test('known values', () => {
    expect(routeFrom('?for=college')).toBe('college');
    expect(routeFrom('?utm=x&for=Company')).toBe('company');
  });
  test('missing, unknown and hostile values choose nothing', () => {
    for (const q of ['', '?for=', '?for=school', '?for=<script>', '?for=%E0%A4%A', '?for=constructor']) expect(routeFrom(q)).toBeNull();
  });
});

describe('messages', () => {
  test('empty answers still read as a message', () => {
    expect(collegeMessage(college)).toBe('Hi InteractUp, I am writing from a college. We would like to work with you. What do you need from us to plan it?');
    expect(companyMessage(company)).toBe('Hi InteractUp, I am writing from a company. We are looking for a student team. How would this work, and what would it cost?');
  });
  test('spaces count as empty', () => {
    expect(collegeMessage({ ...college, city: '   ', students: ' ' })).toBe(collegeMessage(college));
    expect(companyMessage({ ...company, goal: '\n ' })).toBe(companyMessage(company));
  });
  test('full answers', () => {
    expect(collegeMessage({ want: 'immersion', city: ' Pune ', students: '1,200', month: 'March' })).toBe(
      'Hi InteractUp, I am writing from a college in Pune. We would like to bring a group to Delhi for an immersion. About 1,200 students would take part. We are thinking of March. What do you need from us to plan it?');
    expect(companyMessage({ track: 'Stock audit', cities: ['Delhi NCR', 'Mumbai', 'Pune'], month: 'June', goal: 'Count four warehouses' })).toBe(
      'Hi InteractUp, I am writing from a company. We are looking for a student team for a stock audit project in Delhi NCR, Mumbai and Pune. We would like to start around June. Our goal: Count four warehouses. How would this work, and what would it cost?');
  });
  test('very long answers are cut and the longest message fits the box', () => {
    const goal = tidy('word '.repeat(500), limits.goal);
    expect(goal.length).toBeLessThanOrEqual(limits.goal);
    expect(goal.endsWith('…')).toBe(true);
    for (const { name } of projectTracks) {
      const longest = companyMessage({ track: name, cities, month: 'September', goal: '😀'.repeat(999) });
      expect(longest.length).toBeLessThanOrEqual(limits.message);
      expect(decoded(longest)).toBe(longest);
    }
  });
  test('non-Latin text survives the link', () => {
    const hindi = collegeMessage({ ...college, city: 'पुणे' });
    const tamil = companyMessage({ ...company, goal: 'சென்னையில் ஆய்வு & 100% #1?' });
    expect(hindi).toContain('in पुणे.');
    for (const m of [hindi, tamil]) expect(decoded(m)).toBe(m);
  });
  test('a goal that ends its own sentence gets no second full stop', () => {
    expect(companyMessage({ ...company, goal: 'हमें मदद चाहिए।' })).toContain('चाहिए। How');
  });
  test('half an emoji does not break the link', () => {
    expect(wellFormed('ok \ud83d')).toBe('ok ');
    expect(wellFormed('ok 😀')).toBe('ok 😀');
    expect(() => whatsapp(collegeMessage({ ...college, city: 'Pune\ud83d' }))).not.toThrow();
  });
});

describe('estimate', () => {
  test('starts at 20 students and 2 days', () => {
    expect(estimate(20, 2)).toBe(120000);
    expect(rupees(120000)).toBe('₹1,20,000');
    expect(rupees(estimate(500, 7)!)).toBe('₹1,05,00,000');
  });
  test('outside the offer there is no number', () => {
    for (const [s, d] of [[19, 2], [20, 1], [20, 8], [20.5, 3], [20, NaN], [NaN, 3]]) expect(estimate(s, d)).toBeNull();
    expect(estimate(null, 3)).toBeNull();
  });
  test('student counts are read whole, in Indian or Western grouping', () => {
    for (const [text, n] of [['20', 20], [' 1200 ', 1200], ['1,200', 1200], ['10,000', 10000], ['99,999', 99999]] as const) expect(readStudents(text)).toEqual({ count: n, problem: '' });
    expect(readStudents('  ')).toEqual({ count: null, problem: '' });
  });
  test('anything else gives a reason and no total', () => {
    for (const bad of ['10,000.5', '20 30', '1,00,0', '1,0000', ',200', '1,,200', '12,34', '0', '-5', '4.5', '1e3', 'forty', '२०']) {
      const { count, problem } = readStudents(bad);
      expect(count, bad).toBeNull();
      expect(problem, bad).not.toBe('');
      expect(estimate(count, 2)).toBeNull();
      expect(collegeMessage({ ...college, students: bad })).toBe(collegeMessage(college));
    }
  });
  test('the estimator minimum is named', () => {
    for (const low of ['0', '19']) expect(readStudents(low, 20)).toEqual({ count: null, problem: 'Enter at least 20 students.' });
    expect(readStudents('20', 20).count).toBe(20);
    expect(readStudents('0').problem).toBe('Enter at least 1 student.');
  });
  test('message length note', () => {
    expect(lengthNote(limits.message - 1)).toBe('');
    expect(lengthNote(limits.message)).toContain('reached the 1,500 character limit');
    expect(lengthNote(limits.message + 1)).toContain('This is 1 character over');
    expect(lengthNote(limits.message + 2)).toContain('This is 2 characters over');
  });
  test('over the limit names the limit', () => {
    for (const big of ['1,00,000', '100,000', '100000', '9'.repeat(400)]) {
      expect(readStudents(big).count, big).toBeNull();
      expect(readStudents(big).problem).toContain('up to 99,999 students');
    }
  });
});
