import { expect, test } from 'vitest';
import { whatsapp } from './links';
import { programmes, obstacles } from '../data/site';

test('whatsapp message is encoded', () => {
  expect(whatsapp('Hi & bye?')).toBe('https://wa.me/918383848516?text=Hi%20%26%20bye%3F');
});
test('every obstacle has a programme and every programme has a way in', () => {
  for (const o of obstacles) expect(programmes.some((p) => p.helps[0] === o.id)).toBe(true);
  for (const p of programmes) expect(p.action?.href).toMatch(/^https:\/\//);
});
