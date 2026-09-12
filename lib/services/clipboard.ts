import { getDb } from '@/lib/db';

export type ClipboardRecord = {
  id: string;
  content: string;
  source: string;
  created_at: string;
};

export async function searchClipboard(
  query: { keyword?: string; limit?: number } = {}
): Promise<ClipboardRecord[]> {
  const db = await getDb();
  const keyword = query.keyword?.trim();
  const limit = Math.max(1, Math.min(200, Math.trunc(Number(query.limit) || 50)));

  if (keyword) {
    return (await db.all(
      `SELECT id, content, source, created_at FROM clipboard_history
       WHERE content LIKE ?
       ORDER BY created_at DESC LIMIT ?`,
      [`%${keyword}%`, limit]
    )) as ClipboardRecord[];
  }

  return (await db.all(
    `SELECT id, content, source, created_at FROM clipboard_history
     ORDER BY created_at DESC LIMIT ?`,
    [limit]
  )) as ClipboardRecord[];
}

export async function deleteClipboardItem(id: string): Promise<boolean> {
  const db = await getDb();
  const result = await db.run('DELETE FROM clipboard_history WHERE id = ?', [id]);
  return (result.changes ?? 0) > 0;
}

export async function clearClipboard(): Promise<number> {
  const db = await getDb();
  const result = await db.run('DELETE FROM clipboard_history');
  return result.changes ?? 0;
}
