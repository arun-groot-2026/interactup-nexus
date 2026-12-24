import { immersion } from '../../data/site';

export type Route = 'college' | 'company';
export type Want = '' | 'chapter' | 'immersion' | 'competition';
export type College = { want: Want; city: string; students: string; month: string };
export type Company = { track: string; cities: string[]; month: string; goal: string };

export const limits = { city: 60, goal: 200, students: 6, message: 800 };
export const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Reads ?for= from a query string. Anything other than the two known values means no choice yet. */
export function routeFrom(search: string): Route | null {
  const value = new URLSearchParams(search).get('for')?.trim().toLowerCase();
  return value === 'college' || value === 'company' ? value : null;
}

/** Drops half characters, which would make encodeURIComponent throw. */
export const wellFormed = (text: string) => text.replace(/\p{Surrogate}/gu, '');

/** One line, no stray spaces, cut to a length without splitting a character. */
export function tidy(text: string, max: number): string {
  const chars = Array.from(wellFormed(text).replace(/\s+/g, ' ').trim());
  return chars.length > max ? `${chars.slice(0, max - 1).join('').trimEnd()}…` : chars.join('');
}

/** A whole number from 1 to 99,999, or null. Accepts grouping commas and spaces. */
export function parseCount(text: string): number | null {
  const digits = text.replace(/[,\s]/g, '');
  if (!/^\d{1,5}$/.test(digits)) return null;
  return Number(digits) || null;
}

const list = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const group = (n: number) => n.toLocaleString('en-IN');

const wants: Record<Want, string> = {
  '': 'We would like to work with you.',
  chapter: 'We would like to start an InteractUp chapter on our campus.',
  immersion: 'We would like to bring a group to Delhi for an immersion.',
  competition: 'We would like to host a competition with you.',
};

export function collegeMessage(a: College): string {
  const city = tidy(a.city, limits.city);
  const students = parseCount(a.students);
  return [
    `Hi InteractUp, I am writing from a college${city && ` in ${city}`}.`,
    wants[a.want],
    students && `${students === 1 ? 'One student' : `About ${group(students)} students`} would take part.`,
    a.month && `We are thinking of ${a.month}.`,
    'What do you need from us to plan it?',
  ].filter(Boolean).join(' ');
}

export function companyMessage(a: Company): string {
  const goal = tidy(a.goal, limits.goal);
  const where = a.cities.length ? ` in ${list(a.cities)}` : '';
  return [
    'Hi InteractUp, I am writing from a company.',
    `We are looking for a student team${a.track && ` for a ${a.track.toLowerCase()} project`}${where}.`,
    a.month && `We would like to start around ${a.month}.`,
    goal && `Our goal: ${goal}${/[.!?…।。？！]$/u.test(goal) ? '' : '.'}`,
    'How would this work, and what would it cost?',
  ].filter(Boolean).join(' ');
}

export const openMessage = 'Hi InteractUp, I would like to talk about working together.';

/** Starting price in rupees, or null when the group or the length is outside what InteractUp offers. */
export function estimate(students: number | null, days: number): number | null {
  if (students === null || !Number.isInteger(students) || students < immersion.minStudents) return null;
  if (!Number.isInteger(days) || days < immersion.minDays || days > immersion.maxDays) return null;
  return students * days * immersion.ratePerStudentPerDay;
}

export const rupees = (n: number) => `₹${group(n)}`;
