// Currency formatter
export const formatNGN = (n) => `₦${Number(n || 0).toLocaleString()}`;

// Date helpers
export function todayOffset(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

export function lastNDates(n) {
  const arr = [];
  for (let i = n - 1; i >= 0; i--) arr.push(todayOffset(-i));
  return arr;
}

export function shortDate(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}`;
}
