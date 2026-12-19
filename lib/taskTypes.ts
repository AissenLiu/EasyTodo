import { formatTaskGroupDate, parseTaskGroupDate } from '@/lib/taskDates';
import type { ReminderType } from '@/components/ReminderModal';

export type SubtaskItem = {
  id: string;
  text: string;
  completed: boolean;
};

export type TaskItem = {
  id: string;
  text: string;
  completed: boolean;
  date: string;
  sort_order?: number;
  created_at?: string;
  completed_at?: string | null;
  subtasks?: SubtaskItem[];
  reminder_time?: string | null;
  reminder_type?: ReminderType | null;
  bot_id?: string | null;
  bot_mentions?: string | null;
  bot_mention_all?: boolean;
  bot_custom_message?: string | null;
  is_reminded?: boolean;
  is_pinned?: boolean;
  tag_text?: string | null;
  tag_color?: string | null;
};

export type TaskGroup = {
  date: string;
  tasks: TaskItem[];
};

export function parseSubtasks(raw: unknown): SubtaskItem[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      list = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `sub-${idx}-${Date.now()}`,
      text: typeof item.text === 'string' ? item.text : '',
      completed: Boolean(item.completed),
    }))
    .filter((item) => item.text.trim().length > 0);
}

export function serializeSubtasks(subtasks: unknown): string {
  return JSON.stringify(parseSubtasks(subtasks));
}

/**
 * 计算已完成任务的实际完成日期：
 * 优先取 completed_at 的本地自然日；历史旧数据无 completed_at 时回退到原计划 date。
 */
export function getTaskCompletedDate(task: TaskItem, now: Date = new Date()): Date | null {
  if (task.completed_at) {
    const d = new Date(task.completed_at);
    if (!Number.isNaN(d.getTime())) {
      return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
  }
  return parseTaskGroupDate(task.date, now);
}

export function getTaskCompletedDateLabel(task: TaskItem, now: Date = new Date()): string {
  const d = getTaskCompletedDate(task, now);
  return d ? formatTaskGroupDate(d) : task.date || formatTaskGroupDate(now);
}

export function formatClockTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatShortMonthDay(dateLabel: string, now: Date = new Date()): string {
  const d = parseTaskGroupDate(dateLabel, now);
  if (!d) return dateLabel;
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function formatFriendlyGroupDate(dateLabel: string, now: Date = new Date()): string {
  if (dateLabel === '置顶待办') return '置顶待办';
  const parsed = parseTaskGroupDate(dateLabel, now);
  if (!parsed) return dateLabel;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((parsed.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  if (diffDays === 0) return `今天 · ${dateLabel}`;
  if (diffDays === -1) return `昨天 · ${dateLabel}`;
  if (diffDays === 1) return `明天 · ${dateLabel}`;
  return dateLabel;
}
