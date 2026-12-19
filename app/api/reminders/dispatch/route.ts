import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { taskId } = (await req.json()) as { taskId?: string };
    if (!taskId) {
      return NextResponse.json({ error: '缺少 taskId' }, { status: 400 });
    }

    const db = await getDb();
    const task = await db.get('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (!task) {
      return NextResponse.json({ error: '任务不存在' }, { status: 404 });
    }
    if (task.completed || task.is_reminded) {
      return NextResponse.json({ skipped: true, reason: 'already handled' });
    }
    if (task.reminder_type !== 'robot' || !task.bot_id) {
      return NextResponse.json({ error: '该任务未配置机器人提醒' }, { status: 400 });
    }

    const bot = await db.get('SELECT * FROM bots WHERE id = ?', [task.bot_id]);
    if (!bot || !bot.webhook) {
      return NextResponse.json({ error: '未找到对应的机器人配置' }, { status: 404 });
    }

    let mentionString = '';
    if (task.bot_mention_all) {
      mentionString = '<at user_id="-1">所有人</at>';
    } else if (task.bot_mentions) {
      const names = String(task.bot_mentions)
        .split(/[,，\s]+/)
        .filter(Boolean);
      mentionString = names.map((name) => `<at login_name="${name}">${name}</at>`).join('');
    }

    const reminderTime = task.reminder_time ? new Date(task.reminder_time) : new Date();
    const timeDisplay = Number.isNaN(reminderTime.getTime())
      ? String(task.reminder_time || '')
      : reminderTime.toLocaleString('zh-CN', { hour12: false });

    const fallbackMessage = `【任务提醒】\n您有任务到期啦！\n任务内容：${task.text}\n计划时间：${timeDisplay}`;
    const custom = typeof task.bot_custom_message === 'string' ? task.bot_custom_message.trim() : '';
    const messageText = custom || fallbackMessage;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const res = await fetch(bot.webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          msgtype: 'text',
          text: {
            content: `${messageText}${mentionString ? '\n' + mentionString : ''}`,
          },
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        return NextResponse.json(
          { error: `机器人推送失败 (${res.status}): ${text.slice(0, 120)}` },
          { status: 502 }
        );
      }
    } finally {
      clearTimeout(timeout);
    }

    await db.run('UPDATE tasks SET is_reminded = 1 WHERE id = ?', [taskId]);

    return NextResponse.json({ ok: true, botName: bot.name });
  } catch (error) {
    console.error('Failed to dispatch robot reminder:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '发送机器人提醒失败' },
      { status: 500 }
    );
  }
}
