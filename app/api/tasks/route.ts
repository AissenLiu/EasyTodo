import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { compareTaskGroupDateDesc } from '@/lib/taskDates';
import { parseSubtasks, serializeSubtasks } from '@/lib/taskTypes';

function compareTaskOrder(
  a: { sort_order?: number; created_at?: string },
  b: { sort_order?: number; created_at?: string }
) {
  const aSort = a.sort_order ?? 0;
  const bSort = b.sort_order ?? 0;
  if (aSort !== bSort) return aSort - bSort;

  const aCreatedAt = a.created_at || '';
  const bCreatedAt = b.created_at || '';
  if (aCreatedAt === bCreatedAt) return 0;
  return aCreatedAt < bCreatedAt ? 1 : -1;
}

export async function GET() {
  try {
    const db = await getDb();
    const rows = await db.all(
      'SELECT * FROM tasks ORDER BY is_pinned DESC, date DESC, sort_order ASC, created_at DESC'
    );

    const groupsMap = new Map();
    const pinnedGroup = { date: '置顶待办', tasks: [] as unknown[] };

    rows.forEach((row) => {
      const task = {
        id: row.id,
        text: row.text,
        completed: Boolean(row.completed),
        date: row.date,
        sort_order: row.sort_order,
        created_at: row.created_at || '',
        completed_at: row.completed_at || null,
        subtasks: parseSubtasks(row.subtasks),
        reminder_time: row.reminder_time,
        reminder_type: row.reminder_type,
        bot_id: row.bot_id,
        is_reminded: Boolean(row.is_reminded),
        bot_mentions: row.bot_mentions || null,
        bot_mention_all: Boolean(row.bot_mention_all),
        bot_custom_message: row.bot_custom_message || null,
        is_pinned: Boolean(row.is_pinned),
        tag_text: row.tag_text || null,
        tag_color: row.tag_color || null,
      };

      if (row.is_pinned) {
        pinnedGroup.tasks.push(task);
      } else {
        if (!groupsMap.has(row.date)) {
          groupsMap.set(row.date, { date: row.date, tasks: [] });
        }
        groupsMap.get(row.date).tasks.push(task);
      }
    });

    pinnedGroup.tasks.sort(compareTaskOrder as (a: unknown, b: unknown) => number);

    const taskGroups = Array.from(groupsMap.values())
      .map((group) => ({
        ...group,
        tasks: [...group.tasks].sort(compareTaskOrder),
      }))
      .sort((a, b) => compareTaskGroupDateDesc(a.date, b.date));

    if (pinnedGroup.tasks.length > 0) {
      taskGroups.unshift(pinnedGroup);
    }

    return NextResponse.json(taskGroups);
  } catch (error) {
    console.error('Failed to fetch tasks:', error);
    return NextResponse.json({ error: 'Failed to fetch tasks' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      id,
      text,
      completed,
      date,
      sort_order,
      created_at,
      completed_at,
      subtasks,
      reminder_time,
      reminder_type,
      bot_id,
      bot_mentions,
      bot_mention_all,
      bot_custom_message,
      is_pinned,
      tag_text,
      tag_color,
    } = body;

    const db = await getDb();
    const createdAt = created_at || new Date().toISOString();
    const isCompleted = Boolean(completed);
    const resolvedCompletedAt = isCompleted ? completed_at || new Date().toISOString() : null;
    const parsedSubtasks = parseSubtasks(subtasks);

    await db.run(
      `INSERT INTO tasks (
        id, text, completed, date, sort_order, created_at, completed_at, subtasks,
        reminder_time, reminder_type, bot_id, is_reminded,
        bot_mentions, bot_mention_all, bot_custom_message,
        is_pinned, tag_text, tag_color
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        text,
        isCompleted ? 1 : 0,
        date,
        sort_order || 0,
        createdAt,
        resolvedCompletedAt,
        serializeSubtasks(parsedSubtasks),
        reminder_time || null,
        reminder_type || null,
        bot_id || null,
        0,
        bot_mentions || null,
        bot_mention_all ? 1 : 0,
        bot_custom_message || null,
        is_pinned ? 1 : 0,
        tag_text || null,
        tag_color || null,
      ]
    );

    return NextResponse.json(
      {
        id,
        text,
        completed: isCompleted,
        date,
        sort_order: sort_order || 0,
        created_at: createdAt,
        completed_at: resolvedCompletedAt,
        subtasks: parsedSubtasks,
        reminder_time: reminder_time || null,
        reminder_type: reminder_type || null,
        bot_id: bot_id || null,
        is_reminded: false,
        bot_mentions: bot_mentions || null,
        bot_mention_all: Boolean(bot_mention_all),
        bot_custom_message: bot_custom_message || null,
        is_pinned: Boolean(is_pinned),
        tag_text: tag_text || null,
        tag_color: tag_color || null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Failed to create task:', error);
    return NextResponse.json({ error: 'Failed to create task' }, { status: 500 });
  }
}
