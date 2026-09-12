import { getDb } from '@/lib/db';

export type ReportRecord = {
  id: string;
  content: string;
  report_type: string;
  report_date: string;
  created_at: string;
};

export async function listReports(
  query: { type?: string; date?: string; limit?: number } = {}
): Promise<ReportRecord[]> {
  const db = await getDb();
  const conditions: string[] = [];
  const params: string[] = [];

  if (query.type) {
    conditions.push('report_type = ?');
    params.push(query.type);
  }
  if (query.date) {
    conditions.push('report_date = ?');
    params.push(query.date);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.max(1, Math.min(200, Math.trunc(Number(query.limit) || 30)));

  return (await db.all(
    `SELECT * FROM reports ${where} ORDER BY report_date DESC, created_at DESC LIMIT ?`,
    [...params, limit]
  )) as ReportRecord[];
}

export async function getReport(id: string): Promise<ReportRecord | null> {
  const db = await getDb();
  const row = (await db.get('SELECT * FROM reports WHERE id = ?', [id])) as
    | ReportRecord
    | undefined;
  return row ?? null;
}

/** 与 reports 接口一致：同一「类型 + 日期」视为同一份报告，重复保存则覆盖。 */
export async function saveReport(input: {
  content: string;
  report_type: string;
  report_date: string;
}): Promise<ReportRecord> {
  const db = await getDb();
  const created_at = new Date().toISOString();

  const existing = (await db.get(
    'SELECT id FROM reports WHERE report_type = ? AND report_date = ?',
    [input.report_type, input.report_date]
  )) as { id: string } | undefined;

  if (existing) {
    await db.run('UPDATE reports SET content = ?, created_at = ? WHERE id = ?', [
      input.content,
      created_at,
      existing.id,
    ]);
    return {
      id: existing.id,
      content: input.content,
      report_type: input.report_type,
      report_date: input.report_date,
      created_at,
    };
  }

  const id = `${Date.now()}`;
  await db.run(
    'INSERT INTO reports (id, content, report_type, report_date, created_at) VALUES (?, ?, ?, ?, ?)',
    [id, input.content, input.report_type, input.report_date, created_at]
  );

  return { id, content: input.content, report_type: input.report_type, report_date: input.report_date, created_at };
}

export async function deleteReport(id: string): Promise<boolean> {
  const db = await getDb();
  const result = await db.run('DELETE FROM reports WHERE id = ?', [id]);
  return (result.changes ?? 0) > 0;
}
