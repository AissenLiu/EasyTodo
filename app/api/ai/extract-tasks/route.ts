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

const MAX_IMAGES = 4;
const MAX_IMAGE_DATA_URL_LEN = 6 * 1024 * 1024; // ~4.5MB 原始图片
const DATA_IMAGE_RE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      rawText?: string;
      images?: unknown[];
      existingTags?: string[];
      todayDate?: string;
    };

    const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';
    const rawImages = Array.isArray(body.images) ? body.images : [];
    const images: string[] = [];

    for (const entry of rawImages.slice(0, MAX_IMAGES)) {
      if (typeof entry !== 'string') continue;
      const trimmed = entry.trim();
      if (!DATA_IMAGE_RE.test(trimmed)) {
        return NextResponse.json(
          { error: '图片格式不受支持，请上传 PNG、JPG、WebP 或 GIF 图片' },
          { status: 400 }
        );
      }
      if (trimmed.length > MAX_IMAGE_DATA_URL_LEN) {
        return NextResponse.json(
          { error: '单张图片体积过大，请压缩后重试' },
          { status: 400 }
        );
      }
      images.push(trimmed);
    }

    if (!rawText && images.length === 0) {
      return NextResponse.json({ error: '请先输入文本或上传需要识别的图片' }, { status: 400 });
    }

    const baseDate = body.todayDate ? parseTaskGroupDate(body.todayDate) ?? new Date() : new Date();
    const todayIso = toDateInputValue(baseDate);
    const existingTags = Array.isArray(body.existingTags)
      ? body.existingTags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [];

    const systemPrompt = [
      '你是一名高效的工作助理，擅长从聊天记录、会议纪要、截图、白板照片、日程表或杂乱想法中提取清晰、可执行的待办事项。',
      `今天日期是 ${todayIso}。如果内容中提到相对日期（如“明天”“本周五”“下周一”），请换算成具体的 YYYY-MM-DD 日期；未提及则默认填 ${todayIso}。`,
      existingTags.length > 0
        ? `优先复用用户已有标签：${existingTags.join('、')}；没有合适标签时可给出简短2-4字标签或留空。`
        : '如有明显分类（如 开发、提测、沟通、文档），可填2-4字 tag_text，否则留空。',
      '若某条任务包含多个步骤，可填入 subtasks 字符串数组。',
      '如果同时提供了图片与补充文本，请结合图片中的文字/表格/日程与用户补充说明综合提取待办，忽略与行动无关的寒暄或界面装饰文字。',
      '严格只返回 JSON 对象，不要输出任何额外说明：',
      '{"tasks": [{"text": "任务标题", "date": "YYYY-MM-DD", "tag_text": "", "subtasks": []}]}',
    ].join('\n');

    const userPrompt =
      images.length > 0
        ? rawText
          ? `请结合以下补充说明与上传的 ${images.length} 张图片，提取所有待办任务：\n\n${rawText}`
          : `请仔细识别上传的 ${images.length} 张图片中的文字、聊天记录、清单或日程信息，并提取所有可执行的待办任务。`
        : `请从以下文本中提取待办任务：\n\n${rawText}`;

    const parsed = await callLlmJson<{ tasks?: unknown[] }>({
      systemPrompt,
      userPrompt,
      images,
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
