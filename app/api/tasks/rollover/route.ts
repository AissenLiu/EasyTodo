import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { formatTaskGroupDate, parseTaskGroupDate } from '@/lib/taskDates';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { taskIds?: unknown; targetDate?: string };
    const taskIds = Array.isArray(body.taskIds)
      ? body.taskIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];

    if (taskIds.length === 0) {
      return NextResponse.json({ error: '请选择至少一条待办' }, { status: 400 });
    }

    const parsedDate = body.targetDate ? parseTaskGroupDate(body.targetDate) : null;
    const targetDateLabel = formatTaskGroupDate(parsedDate ?? new Date());

    const db = await getDb();
    const sibling = (await db.get(
      'SELECT MAX(sort_order) AS max_order FROM tasks WHERE date = ? AND is_pinned = 0',
      [targetDateLabel]
    )) as { max_order: number | null } | undefined;

    let nextOrder = (sibling?.max_order ?? -1) + 1;

    await db.run('BEGIN TRANSACTION');
    try {
      for (const taskId of taskIds) {
        await db.run(
          'UPDATE tasks SET date = ?, sort_order = ? WHERE id = ? AND completed = 0',
          [targetDateLabel, nextOrder, taskId]
        );
        nextOrder += 1;
      }
      await db.run('COMMIT');
    } catch (err) {
      await db.run('ROLLBACK');
      throw err;
    }

    return NextResponse.json({
      ok: true,
      movedCount: taskIds.length,
      targetDate: targetDateLabel,
    });
  } catch (error) {
    console.error('Failed to rollover tasks:', error);
    return NextResponse.json({ error: '顺延待办失败' }, { status: 500 });
  }
}
