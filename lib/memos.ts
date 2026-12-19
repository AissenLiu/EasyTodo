export type MemoRecord = {
  id: string;
  title: string;
  content: string;
  category: string | null;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
};

export function normalizeMemoTitle(title: unknown, content: unknown) {
  const titleText = typeof title === 'string' ? title.trim() : '';
  if (titleText) {
    return titleText.slice(0, 80);
  }

  const contentText = typeof content === 'string' ? content.trim() : '';
  const firstLine = contentText
    .split(/\r?\n/)
    .map((line) => line.replace(/^#+\s*/, '').trim())
    .find(Boolean);

  if (firstLine) {
    return firstLine.slice(0, 80);
  }

  return '未命名备忘录';
}

export function normalizeMemoCategory(category: unknown): string | null {
  if (typeof category !== 'string') return null;
  const trimmed = category.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 30);
}

export function getMemoPreview(content: string) {
  const compact = content
    .replace(/[#>*`~\[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!compact) {
    return '空白备忘录';
  }
  return compact.slice(0, 72);
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * 列表与页脚使用的紧凑时间：今天只给时分，昨天加前缀，更早给月/日。
 * 完整时间通过元素的 title 属性提供。
 */
export function formatMemoTime(input: string) {
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return input;

  const now = new Date();
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}`;

  if (isSameDay(date, now)) return clock;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(date, yesterday)) return `昨天 ${clock}`;

  const monthDay = `${date.getMonth() + 1}/${date.getDate()}`;
  if (date.getFullYear() === now.getFullYear()) return `${monthDay} ${clock}`;

  return `${date.getFullYear()}/${monthDay} ${clock}`;
}

export function formatMemoFullTime(input: string) {
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return input;
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function sortMemosByUpdatedAt<
  T extends { updated_at: string; is_pinned?: boolean | number }
>(memos: T[]) {
  return [...memos].sort((a, b) => {
    const pinA = a.is_pinned ? 1 : 0;
    const pinB = b.is_pinned ? 1 : 0;
    if (pinA !== pinB) return pinB - pinA;
    if (a.updated_at === b.updated_at) return 0;
    return a.updated_at < b.updated_at ? 1 : -1;
  });
}
