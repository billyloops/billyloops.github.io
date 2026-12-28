import { editions } from './editions.js';

const DAY = 86400000;
const WEEK = 7 * DAY;
const launch = Date.UTC(2026, 11, 28);
const iso = time => new Date(time).toISOString().slice(0, 10);

// Do calendar math on local date components, avoiding 23/25-hour DST days.
export function getWeek(now, requested) {
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const monday = day - ((now.getDay() + 6) % 7) * DAY;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(requested) ? Date.parse(requested) : NaN;
  const valid = date >= launch && date <= monday && iso(date) === requested && (date - launch) % WEEK === 0;
  const start = valid ? date : monday;
  const number = Math.max(0, (start - launch) / WEEK);
  return {
    edition: editions[number % editions.length],
    start: iso(start), next: iso(monday + WEEK),
    previous: start > launch ? iso(start - WEEK) : null,
    current: start === monday, invalid: requested != null && !valid,
  };
}

export function formatDate(date) {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
}
