import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { parseSubtasks, serializeSubtasks } from '@/lib/taskTypes';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const updates = (await req.json()) as Record<string, unknown>;
    const db = await getDb();

    const sets: string[] = [];
    const values: unknown[] = [];
    const responsePatch: Record<string, unknown> = { ...updates, id };

    if (updates.text !== undefined) {
      sets.push('text = ?');
      values.push(String(updates.text));
    }

    if (updates.completed !== undefined) {
      const completed = Boolean(updates.completed);
      sets.push('completed = ?');
      values.push(completed ? 1 : 0);

      const nextCompletedAt = completed
        ? typeof updates.completed_at === 'string' && updates.completed_at
          ? updates.completed_at
          : new Date().toISOString()
        : null;
      sets.push('completed_at = ?');
      values.push(nextCompletedAt);
      responsePatch.completed = completed;
      responsePatch.completed_at = nextCompletedAt;
    } else if ('completed_at' in updates) {
      sets.push('completed_at = ?');
      values.push(updates.completed_at || null);
    }

    if (updates.date !== undefined) {
      sets.push('date = ?');
      values.push(String(updates.date));
    }

    if (updates.sort_order !== undefined) {
      sets.push('sort_order = ?');
      values.push(Number(updates.sort_order));
    }

    if (updates.is_pinned !== undefined) {
      sets.push('is_pinned = ?');
      values.push(updates.is_pinned ? 1 : 0);
    }

    if ('tag_text' in updates) {
      sets.push('tag_text = ?');
      values.push(updates.tag_text || null);
    }

    if ('tag_color' in updates) {
      sets.push('tag_color = ?');
      values.push(updates.tag_color || null);
    }

    if (updates.subtasks !== undefined) {
      const parsed = parseSubtasks(updates.subtasks);
      sets.push('subtasks = ?');
      values.push(serializeSubtasks(parsed));
      responsePatch.subtasks = parsed;
    }

    if ('reminder_time' in updates) {
      sets.push('reminder_time = ?');
      values.push(updates.reminder_time || null);
    }
    if ('reminder_type' in updates) {
      sets.push('reminder_type = ?');
      values.push(updates.reminder_type || null);
    }
    if ('bot_id' in updates) {
      sets.push('bot_id = ?');
      values.push(updates.bot_id || null);
    }
    if ('bot_mentions' in updates) {
      sets.push('bot_mentions = ?');
      values.push(updates.bot_mentions || null);
    }
    if ('bot_mention_all' in updates) {
      sets.push('bot_mention_all = ?');
      values.push(updates.bot_mention_all ? 1 : 0);
    }
    if ('bot_custom_message' in updates) {
      sets.push('bot_custom_message = ?');
      values.push(updates.bot_custom_message || null);
    }
    if ('is_reminded' in updates) {
      sets.push('is_reminded = ?');
      values.push(updates.is_reminded ? 1 : 0);
    }

    if (sets.length > 0) {
      values.push(id);
      await db.run(`UPDATE tasks SET ${sets.join(', ')} WHERE id = ?`, values);
    }

    return NextResponse.json(responsePatch, { status: 200 });
  } catch (error) {
    console.error('Failed to update task:', error);
    return NextResponse.json({ error: 'Failed to update task' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = await getDb();
    await db.run('DELETE FROM tasks WHERE id = ?', [id]);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('Failed to delete task:', error);
    return NextResponse.json({ error: 'Failed to delete task' }, { status: 500 });
  }
}
