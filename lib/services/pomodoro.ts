import { getDb } from '@/lib/db';
import {
  normalizePomodoroSettings,
  type PomodoroSessionRecord,
  type PomodoroSettings,
} from '@/lib/pomodoro';

export async function getPomodoroSettings(): Promise<PomodoroSettings> {
  const db = await getDb();
  const row = (await db.get('SELECT * FROM pomodoro_settings WHERE id = 1')) as
    | Record<string, unknown>
    | undefined;
  return normalizePomodoroSettings(row ?? null);
}

export async function updatePomodoroSettings(
  patch: Partial<Record<keyof PomodoroSettings, unknown>>
): Promise<PomodoroSettings> {
  const current = await getPomodoroSettings();
  const next = normalizePomodoroSettings({ ...current, ...patch });
  const updated_at = new Date().toISOString();

  const db = await getDb();
  await db.run(
    `UPDATE pomodoro_settings
     SET work_minutes = ?, short_break_minutes = ?, long_break_minutes = ?, long_break_interval = ?, updated_at = ?
     WHERE id = 1`,
    [
      next.work_minutes,
      next.short_break_minutes,
      next.long_break_minutes,
      next.long_break_interval,
      updated_at,
    ]
  );

  return { ...next, updated_at };
}

export async function listPomodoroSessions(
  query: { startDate?: string; endDate?: string; limit?: number } = {}
): Promise<PomodoroSessionRecord[]> {
  const db = await getDb();
  const conditions: string[] = [];
  const params: string[] = [];

  if (query.startDate) {
    conditions.push('started_at >= ?');
    params.push(query.startDate);
  }
  if (query.endDate) {
    conditions.push('started_at <= ?');
    params.push(query.endDate);
  }

  const limit = Math.max(1, Math.min(500, Math.trunc(Number(query.limit) || 100)));
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = (await db.all(
    `SELECT * FROM pomodoro_sessions ${where} ORDER BY started_at DESC LIMIT ?`,
    [...params, limit]
  )) as PomodoroSessionRecord[];

  return rows;
}
