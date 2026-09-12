import { getDb } from '@/lib/db';
import { parseTaskGroupDate } from '@/lib/taskDates';

export type TaskStats = {
  total: number;
  completed: number;
  pending: number;
  completion_rate: number;
  by_date: Array<{ date: string; total: number; completed: number }>;
  focus_sessions: number;
  focus_minutes: number;
};

type TaskRow = { date: string; completed: number | boolean };
type SessionRow = { session_type: string; planned_minutes: number; status: string };

function toDayStart(value: string, baseDate: Date): number | null {
  const parsed = parseTaskGroupDate(value, baseDate);
  return parsed ? parsed.getTime() : null;
}

export async function getTaskStats(
  query: { startDate?: string; endDate?: string } = {}
): Promise<TaskStats> {
  const db = await getDb();
  const now = new Date();
  const baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const start = query.startDate ? toDayStart(query.startDate, baseDate) : null;
  const end = query.endDate ? toDayStart(query.endDate, baseDate) : null;

  const rows = (await db.all('SELECT date, completed FROM tasks')) as TaskRow[];
  const scoped = rows.filter((row) => {
    const time = toDayStart(row.date, baseDate);
    if (time === null) return false;
    if (start !== null && time < start) return false;
    if (end !== null && time > end) return false;
    return true;
  });

  const byDateMap = new Map<string, { total: number; completed: number }>();
  let completed = 0;

  scoped.forEach((row) => {
    const isDone = Boolean(row.completed);
    if (isDone) completed += 1;

    const bucket = byDateMap.get(row.date) ?? { total: 0, completed: 0 };
    bucket.total += 1;
    if (isDone) bucket.completed += 1;
    byDateMap.set(row.date, bucket);
  });

  const by_date = Array.from(byDateMap.entries())
    .map(([date, value]) => ({ date, ...value }))
    .sort((a, b) => {
      const aTime = toDayStart(a.date, baseDate) ?? 0;
      const bTime = toDayStart(b.date, baseDate) ?? 0;
      return bTime - aTime;
    });

  const sessions = (await db.all(
    "SELECT session_type, planned_minutes, status FROM pomodoro_sessions WHERE session_type = 'work' AND status = 'completed'"
  )) as SessionRow[];

  return {
    total: scoped.length,
    completed,
    pending: scoped.length - completed,
    completion_rate: scoped.length === 0 ? 0 : Math.round((completed / scoped.length) * 100),
    by_date,
    focus_sessions: sessions.length,
    focus_minutes: sessions.reduce((sum, session) => sum + Number(session.planned_minutes || 0), 0),
  };
}
