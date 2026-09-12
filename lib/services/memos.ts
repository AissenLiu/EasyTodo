import { randomUUID } from 'node:crypto';
import { getDb } from '@/lib/db';
import { normalizeMemoTitle, sortMemosByUpdatedAt } from '@/lib/memos';

export type MemoRecord = {
  id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
};

function normalizeLimit(value: unknown, fallback: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.max(1, Math.min(200, Math.trunc(parsed)));
}

export async function listMemos(
  query: { keyword?: string; limit?: number } = {}
): Promise<MemoRecord[]> {
  const db = await getDb();
  const keyword = query.keyword?.trim();
  const params: string[] = [];

  let sql = 'SELECT id, title, content, created_at, updated_at FROM memos';
  if (keyword) {
    sql += ' WHERE title LIKE ? OR content LIKE ?';
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  sql += ' ORDER BY updated_at DESC';

  const rows = (await db.all(sql, params)) as MemoRecord[];
  return sortMemosByUpdatedAt(rows).slice(0, normalizeLimit(query.limit, 50));
}

export async function getMemo(id: string): Promise<MemoRecord | null> {
  const db = await getDb();
  const row = (await db.get(
    'SELECT id, title, content, created_at, updated_at FROM memos WHERE id = ?',
    [id]
  )) as MemoRecord | undefined;
  return row ?? null;
}

export async function createMemo(input: {
  title?: string;
  content?: string;
}): Promise<MemoRecord> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = randomUUID();
  const content = typeof input.content === 'string' ? input.content : '';
  const title = normalizeMemoTitle(input.title, content);

  await db.run(
    'INSERT INTO memos (id, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [id, title, content, now, now]
  );

  return { id, title, content, created_at: now, updated_at: now };
}

export async function updateMemo(
  id: string,
  patch: { title?: string; content?: string }
): Promise<MemoRecord | null> {
  const existing = await getMemo(id);
  if (!existing) return null;

  const content = patch.content !== undefined ? patch.content : existing.content;
  const title =
    patch.title !== undefined ? normalizeMemoTitle(patch.title, content) : existing.title;

  const db = await getDb();
  const updated_at = new Date().toISOString();
  await db.run('UPDATE memos SET title = ?, content = ?, updated_at = ? WHERE id = ?', [
    title,
    content,
    updated_at,
    id,
  ]);

  return getMemo(id);
}

export async function deleteMemo(id: string): Promise<boolean> {
  const db = await getDb();
  const result = await db.run('DELETE FROM memos WHERE id = ?', [id]);
  return (result.changes ?? 0) > 0;
}
