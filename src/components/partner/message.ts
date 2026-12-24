import { immersion } from '../../data/site';

export type Route = 'college' | 'company';
export type Want = '' | 'chapter' | 'immersion' | 'competition';
export type College = { want: Want; city: string; students: string; month: string };
export type Company = { track: string; cities: string[]; month: string; goal: string };

export const limits = { city: 60, goal: 200, students: 99999, message: 1500 };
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

const group = (n: number) => n.toLocaleString('en-IN');

export type Count = { count: number | null; problem: string };

/** Reads the whole text or nothing: plain digits, or commas grouped the Indian (1,00,000) or Western (100,000) way. */
export function readStudents(text: string, min = 1): Count {
  const typed = text.trim();
  if (!typed) return { count: null, problem: '' };
  const grouped = /^(\d+|\d{1,3}(,\d{3})+|\d{1,2}(,\d{2})*,\d{3})$/.test(typed);
  if (!grouped) return { count: null, problem: 'Enter one whole number in digits, like 60 or 1,200.' };
  const count = Number(typed.replaceAll(',', ''));
  if (count < min) return { count: null, problem: `Enter at least ${min} ${min === 1 ? 'student' : 'students'}.` };
  if (count > limits.students) return { count: null, problem: `This form counts up to ${group(limits.students)} students. For a bigger group, write the number in your message.` };
  return { count, problem: '' };
}

const list = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** What to tell someone whose message is at or over the limit. */
export function lengthNote(length: number): string {
  const over = length - limits.message;
  if (over < 0) return '';
  if (over === 0) return `You have reached the ${group(limits.message)} character limit.`;
  return `This is ${group(over)} ${over === 1 ? 'character' : 'characters'} over the ${group(limits.message)} limit. Shorten it to open WhatsApp. Nothing you typed has been cut.`;
}

const wants: Record<Want, string> = {
  '': 'We would like to work with you.',
  chapter: 'We would like to start an InteractUp chapter on our campus.',
  immersion: 'We would like to bring a group to Delhi for an immersion.',
  competition: 'We would like to host a competition with you.',
};

export function collegeMessage(a: College): string {
  const city = tidy(a.city, limits.city);
  const students = readStudents(a.students).count;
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
