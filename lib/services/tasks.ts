import { randomUUID } from 'node:crypto';
import { getDb } from '@/lib/db';
import {
  compareTaskGroupDateDesc,
  formatTaskGroupDate,
  parseTaskGroupDate,
} from '@/lib/taskDates';
import { parseSubtasks, serializeSubtasks, type SubtaskItem } from '@/lib/taskTypes';

export type TaskRecord = {
  id: string;
  text: string;
  completed: boolean;
  date: string;
  sort_order: number;
  created_at: string;
  completed_at: string | null;
  subtasks: SubtaskItem[];
  is_pinned: boolean;
  tag_text: string | null;
  tag_color: string | null;
};

type TaskRow = Record<string, unknown>;

function mapTaskRow(row: TaskRow): TaskRecord {
  return {
    id: String(row.id),
    text: String(row.text ?? ''),
    completed: Boolean(row.completed),
    date: String(row.date ?? ''),
    sort_order: Number(row.sort_order ?? 0),
    created_at: String(row.created_at ?? ''),
    completed_at: (row.completed_at as string | null) ?? null,
    subtasks: parseSubtasks(row.subtasks),
    is_pinned: Boolean(row.is_pinned),
    tag_text: (row.tag_text as string | null) ?? null,
    tag_color: (row.tag_color as string | null) ?? null,
  };
}

function compareTaskOrder(a: TaskRecord, b: TaskRecord) {
  if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
  if (a.created_at === b.created_at) return 0;
  return a.created_at < b.created_at ? 1 : -1;
}

export function normalizeTaskDate(input: unknown, baseDate: Date = new Date()): string {
  if (typeof input !== 'string' || !input.trim()) {
    return formatTaskGroupDate(baseDate);
  }
  const parsed = parseTaskGroupDate(input, baseDate);
  return formatTaskGroupDate(parsed ?? baseDate);
}

function toComparableDate(label: string, baseDate: Date): number | null {
  const parsed = parseTaskGroupDate(label, baseDate);
  return parsed ? parsed.getTime() : null;
}

export type TaskQuery = {
  date?: string;
  startDate?: string;
  endDate?: string;
  completed?: boolean;
  pinned?: boolean;
  tag?: string;
  keyword?: string;
  limit?: number;
};

export async function listTasks(query: TaskQuery = {}): Promise<TaskRecord[]> {
  const db = await getDb();
  const rows = (await db.all('SELECT * FROM tasks')) as TaskRow[];
  let tasks = rows.map(mapTaskRow);

  const now = new Date();
  const baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (query.date) {
    const target = toComparableDate(query.date, baseDate);
    if (target !== null) {
      tasks = tasks.filter((task) => toComparableDate(task.date, baseDate) === target);
    }
  }

  if (query.startDate) {
    const start = toComparableDate(query.startDate, baseDate);
    if (start !== null) {
      tasks = tasks.filter((task) => (toComparableDate(task.date, baseDate) ?? -Infinity) >= start);
    }
  }

  if (query.endDate) {
    const end = toComparableDate(query.endDate, baseDate);
    if (end !== null) {
      tasks = tasks.filter((task) => (toComparableDate(task.date, baseDate) ?? Infinity) <= end);
    }
  }

  if (typeof query.completed === 'boolean') {
    tasks = tasks.filter((task) => task.completed === query.completed);
  }

  if (typeof query.pinned === 'boolean') {
    tasks = tasks.filter((task) => task.is_pinned === query.pinned);
  }

  if (query.tag) {
    const tag = query.tag.toLowerCase();
    tasks = tasks.filter((task) => (task.tag_text ?? '').toLowerCase().includes(tag));
  }

  if (query.keyword) {
    const keyword = query.keyword.toLowerCase();
    tasks = tasks.filter(
      (task) =>
        task.text.toLowerCase().includes(keyword) ||
        (task.tag_text ?? '').toLowerCase().includes(keyword)
    );
  }

  const ordered: TaskRecord[] = [];
  const pinned = tasks.filter((task) => task.is_pinned).sort(compareTaskOrder);
  ordered.push(...pinned);

  const groups = new Map<string, TaskRecord[]>();
  tasks
    .filter((task) => !task.is_pinned)
    .forEach((task) => {
      const list = groups.get(task.date) ?? [];
      list.push(task);
      groups.set(task.date, list);
    });

  Array.from(groups.keys())
    .sort((a, b) => compareTaskGroupDateDesc(a, b, baseDate))
    .forEach((date) => {
      ordered.push(...(groups.get(date) ?? []).sort(compareTaskOrder));
    });

  return typeof query.limit === 'number' && query.limit > 0
    ? ordered.slice(0, query.limit)
    : ordered;
}

export async function getTask(id: string): Promise<TaskRecord | null> {
  const db = await getDb();
  const row = (await db.get('SELECT * FROM tasks WHERE id = ?', [id])) as TaskRow | undefined;
  return row ? mapTaskRow(row) : null;
}

export type TaskInput = {
  text: string;
  date?: string;
  completed?: boolean;
  completed_at?: string | null;
  subtasks?: SubtaskItem[];
  is_pinned?: boolean;
  tag_text?: string | null;
  tag_color?: string | null;
};

export async function createTask(input: TaskInput): Promise<TaskRecord> {
  const db = await getDb();
  const id = randomUUID();
  const date = normalizeTaskDate(input.date);
  const created_at = new Date().toISOString();
  const completed = Boolean(input.completed);
  const completed_at = completed ? input.completed_at || created_at : null;

  const sibling = (await db.get(
    'SELECT MAX(sort_order) AS max_order FROM tasks WHERE date = ?',
    [date]
  )) as { max_order: number | null } | undefined;
  const sort_order = (sibling?.max_order ?? -1) + 1;

  await db.run(
    `INSERT INTO tasks
      (id, text, completed, date, sort_order, created_at, completed_at, subtasks, is_reminded, is_pinned, tag_text, tag_color)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    [
      id,
      input.text,
      completed ? 1 : 0,
      date,
      sort_order,
      created_at,
      completed_at,
      serializeSubtasks(input.subtasks),
      input.is_pinned ? 1 : 0,
      input.tag_text ?? null,
      input.tag_color ?? null,
    ]
  );

  const created = await getTask(id);
  if (!created) throw new Error('创建待办后无法读回记录');
  return created;
}

export async function createTasks(inputs: TaskInput[]): Promise<TaskRecord[]> {
  const created: TaskRecord[] = [];
  for (const input of inputs) {
    created.push(await createTask(input));
  }
  return created;
}

export type TaskPatch = {
  text?: string;
  completed?: boolean;
  completed_at?: string | null;
  date?: string;
  sort_order?: number;
  subtasks?: SubtaskItem[];
  is_pinned?: boolean;
  tag_text?: string | null;
  tag_color?: string | null;
};

function buildTaskUpdate(patch: TaskPatch) {
  const values: Record<string, unknown> = {};
  if (patch.text !== undefined) values.text = patch.text;
  if (patch.completed !== undefined) {
    values.completed = patch.completed ? 1 : 0;
    values.completed_at = patch.completed
      ? patch.completed_at || new Date().toISOString()
      : null;
  } else if (patch.completed_at !== undefined) {
    values.completed_at = patch.completed_at;
  }
  if (patch.date !== undefined) values.date = normalizeTaskDate(patch.date);
  if (patch.sort_order !== undefined) values.sort_order = patch.sort_order;
  if (patch.subtasks !== undefined) values.subtasks = serializeSubtasks(patch.subtasks);
  if (patch.is_pinned !== undefined) values.is_pinned = patch.is_pinned ? 1 : 0;
  if (patch.tag_text !== undefined) values.tag_text = patch.tag_text;
  if (patch.tag_color !== undefined) values.tag_color = patch.tag_color;
  return values;
}

export async function updateTask(id: string, patch: TaskPatch): Promise<TaskRecord | null> {
  const values = buildTaskUpdate(patch);
  const columns = Object.keys(values);
  if (columns.length === 0) return getTask(id);

  const db = await getDb();
  const assignments = columns.map((column) => `${column} = ?`).join(', ');
  await db.run(`UPDATE tasks SET ${assignments} WHERE id = ?`, [
    ...columns.map((column) => values[column]),
    id,
  ]);

  return getTask(id);
}

export async function setTaskCompleted(id: string, completed: boolean): Promise<TaskRecord | null> {
  return updateTask(id, { completed });
}

export async function deleteTask(id: string): Promise<boolean> {
  const db = await getDb();
  const result = await db.run('DELETE FROM tasks WHERE id = ?', [id]);
  return (result.changes ?? 0) > 0;
}

export async function countTasks(): Promise<number> {
  const db = await getDb();
  const row = (await db.get('SELECT COUNT(*) AS total FROM tasks')) as { total: number } | undefined;
  return Number(row?.total ?? 0);
}
