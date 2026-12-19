import { NextRequest, NextResponse } from 'next/server';
import { callLlmJson } from '@/lib/llm';
import { formatTaskGroupDate, parseTaskGroupDate, toDateInputValue } from '@/lib/taskDates';

type ExtractedTaskItem = {
  text: string;
  dateValue: string;
  dateLabel: string;
  tag_text: string;
  subtasks: string[];
};

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      rawText?: string;
      existingTags?: string[];
      todayDate?: string;
    };

    const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';
    if (!rawText) {
      return NextResponse.json({ error: '请先粘贴需要提取的文本内容' }, { status: 400 });
    }

    const baseDate = body.todayDate ? parseTaskGroupDate(body.todayDate) ?? new Date() : new Date();
    const todayIso = toDateInputValue(baseDate);
    const existingTags = Array.isArray(body.existingTags)
      ? body.existingTags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [];

    const systemPrompt = [
      '你是一名高效的工作助理，擅长从聊天记录、会议纪要或杂乱想法中提取清晰、可执行的待办事项。',
      `今天日期是 ${todayIso}。如果原文提到相对日期（如“明天”“本周五”“下周一”），请换算成具体的 YYYY-MM-DD 日期；未提及则默认填 ${todayIso}。`,
      existingTags.length > 0
        ? `优先复用用户已有标签：${existingTags.join('、')}；没有合适标签时可给出简短2-4字标签或留空。`
        : '如有明显分类（如 开发、提测、沟通、文档），可填2-4字 tag_text，否则留空。',
      '若某条任务包含多个步骤，可填入 subtasks 字符串数组。',
      '严格只返回 JSON 对象，不要输出任何额外说明：',
      '{"tasks": [{"text": "任务标题", "date": "YYYY-MM-DD", "tag_text": "", "subtasks": []}]}',
    ].join('\n');

    const parsed = await callLlmJson<{ tasks?: unknown[] }>({
      systemPrompt,
      userPrompt: `请从以下文本中提取待办任务：\n\n${rawText}`,
      temperature: 0.2,
    });

    const rawList = Array.isArray(parsed?.tasks) ? parsed.tasks : [];
    const tasks: ExtractedTaskItem[] = rawList
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map((item) => {
        const text = typeof item.text === 'string' ? item.text.trim() : '';
        const parsedDate =
          typeof item.date === 'string' && item.date.trim()
            ? parseTaskGroupDate(item.date.trim(), baseDate) ?? baseDate
            : baseDate;
        const subtasks = Array.isArray(item.subtasks)
          ? item.subtasks
              .filter((s): s is string => typeof s === 'string')
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 8)
          : [];

        return {
          text,
          dateValue: toDateInputValue(parsedDate),
          dateLabel: formatTaskGroupDate(parsedDate),
          tag_text: typeof item.tag_text === 'string' ? item.tag_text.trim().slice(0, 12) : '',
          subtasks,
        };
      })
      .filter((item) => item.text.length > 0)
      .slice(0, 30);

    return NextResponse.json({ tasks });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'AI 提取待办失败';
    const status = msg.includes('API 密钥') ? 400 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
