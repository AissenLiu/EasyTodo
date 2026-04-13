function toLocalDate(year: number, month: number, day: number) {
  return new Date(year, month - 1, day);
}

function pad2(value: number) {
  return String(value).padStart(2, '0');
}

export function formatTaskGroupDate(date: Date) {
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

export function toDateInputValue(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseTaskGroupDate(value: string, baseDate: Date = new Date()): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const today = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  if (trimmed === '今天') return today;
  if (trimmed === '明天') return new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (trimmed === '昨天') return new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);

  const chinaDateMatch = trimmed.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
  if (chinaDateMatch) {
    return toLocalDate(
      Number(chinaDateMatch[1]),
      Number(chinaDateMatch[2]),
      Number(chinaDateMatch[3])
    );
  }

  const isoDateMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoDateMatch) {
    return toLocalDate(
      Number(isoDateMatch[1]),
      Number(isoDateMatch[2]),
      Number(isoDateMatch[3])
    );
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;

  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

export function compareTaskGroupDateDesc(a: string, b: string, baseDate: Date = new Date()) {
  const aDate = parseTaskGroupDate(a, baseDate);
  const bDate = parseTaskGroupDate(b, baseDate);

  if (aDate && bDate) {
    return bDate.getTime() - aDate.getTime();
  }
  if (aDate) return -1;
  if (bDate) return 1;

  return b.localeCompare(a, 'zh-CN');
}
