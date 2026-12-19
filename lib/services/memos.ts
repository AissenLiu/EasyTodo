import { randomUUID } from 'node:crypto';
import { getDb } from '@/lib/db';
import {
  normalizeMemoCategory,
  normalizeMemoTitle,
  sortMemosByUpdatedAt,
  type MemoRecord,
} from '@/lib/memos';

export type { MemoRecord };

type MemoRow = {
  id: string;
  title: string;
  content: string;
  category: string | null;
  is_pinned: number | boolean;
  created_at: string;
  updated_at: string;
};

function mapMemoRow(row: MemoRow): MemoRecord {
  return {
    id: String(row.id),
    title: String(row.title ?? '未命名备忘录'),
    content: String(row.content ?? ''),
    category: row.category ? String(row.category) : null,
    is_pinned: Boolean(row.is_pinned),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  };
}

function normalizeLimit(value: unknown, fallback: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.max(1, Math.min(200, Math.trunc(parsed)));
}

export async function listMemos(
  query: { keyword?: string; category?: string; limit?: number } = {}
): Promise<MemoRecord[]> {
  const db = await getDb();
  const keyword = query.keyword?.trim();
  const category = query.category?.trim();
  const params: string[] = [];
  const clauses: string[] = [];

  if (keyword) {
    clauses.push('(title LIKE ? OR content LIKE ? OR category LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  if (category) {
    clauses.push('category = ?');
    params.push(category);
  }

  let sql = 'SELECT id, title, content, category, is_pinned, created_at, updated_at FROM memos';
  if (clauses.length > 0) {
    sql += ` WHERE ${clauses.join(' AND ')}`;
  }
  sql += ' ORDER BY is_pinned DESC, updated_at DESC';

  const rows = (await db.all(sql, params)) as MemoRow[];
  return sortMemosByUpdatedAt(rows.map(mapMemoRow)).slice(0, normalizeLimit(query.limit, 50));
}

export async function getMemo(id: string): Promise<MemoRecord | null> {
  const db = await getDb();
  const row = (await db.get(
    'SELECT id, title, content, category, is_pinned, created_at, updated_at FROM memos WHERE id = ?',
    [id]
  )) as MemoRow | undefined;
  return row ? mapMemoRow(row) : null;
}

export async function createMemo(input: {
  title?: string;
  content?: string;
  category?: string | null;
  is_pinned?: boolean;
}): Promise<MemoRecord> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = randomUUID();
  const content = typeof input.content === 'string' ? input.content : '';
  const title = normalizeMemoTitle(input.title, content);
  const category = normalizeMemoCategory(input.category);
  const isPinned = Boolean(input.is_pinned);

  await db.run(
    'INSERT INTO memos (id, title, content, category, is_pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, title, content, category, isPinned ? 1 : 0, now, now]
  );

  return { id, title, content, category, is_pinned: isPinned, created_at: now, updated_at: now };
}

export async function updateMemo(
  id: string,
  patch: { title?: string; content?: string; category?: string | null; is_pinned?: boolean }
): Promise<MemoRecord | null> {
  const existing = await getMemo(id);
  if (!existing) return null;

  const content = patch.content !== undefined ? patch.content : existing.content;
  const title =
    patch.title !== undefined ? normalizeMemoTitle(patch.title, content) : existing.title;
  const category =
    patch.category !== undefined ? normalizeMemoCategory(patch.category) : existing.category;
  const isPinned = patch.is_pinned !== undefined ? Boolean(patch.is_pinned) : existing.is_pinned;

  const db = await getDb();
  const updated_at = new Date().toISOString();
  await db.run(
    'UPDATE memos SET title = ?, content = ?, category = ?, is_pinned = ?, updated_at = ? WHERE id = ?',
    [title, content, category, isPinned ? 1 : 0, updated_at, id]
  );

  return getMemo(id);
}

export async function deleteMemo(id: string): Promise<boolean> {
  const db = await getDb();
  const result = await db.run('DELETE FROM memos WHERE id = ?', [id]);
  return (result.changes ?? 0) > 0;
}
