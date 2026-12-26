export const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

export function formatDate(value: string) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  return match ? months[Number(match[2]) - 1] + " " + match[1] : value;
}

export function invalidRange(start: string, end: string) {
  if (!start || !end) return false;
  const precision = Math.min(start.length, end.length);
  return start.slice(0, precision) > end.slice(0, precision);
}

export function duration(start: string, end: string, current = false, now = new Date()) {
  const index = (value: string) => Number(value.slice(0, 4)) * 12 + Number(value.slice(5)) - 1;
  if (formatDate(start) === start || (!current && formatDate(end) === end)) return "";
  const last = current ? now.getFullYear() * 12 + now.getMonth() : index(end);
  const total = last - index(start) + 1;
  if (total <= 0) return "";
  const y = Math.floor(total / 12), m = total % 12;
  return [y && y + (y === 1 ? " yr" : " yrs"), m && m + (m === 1 ? " mo" : " mos")].filter(Boolean).join(" ");
}
