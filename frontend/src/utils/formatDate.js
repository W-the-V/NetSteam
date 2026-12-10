// "Posted on Mar 4, 2026, 3:30 PM" in the viewer's own locale and time zone.
// `options` lets tests pin the locale and time zone.
export function formatReviewDate(iso, { locale, timeZone } = {}) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const formatted = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone }).format(date);
  return `Posted on ${formatted}`;
}
