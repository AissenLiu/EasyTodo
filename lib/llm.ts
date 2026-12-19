import { getDb } from '@/lib/db';

export type LlmSettings = {
  apiBase: string;
  apiKey: string;
  model: string;
};

export async function loadLlmSettings(): Promise<LlmSettings> {
  const db = await getDb();
  const row = await db.get('SELECT api_base, api_key, model FROM settings WHERE id = 1');
  const apiBase = String(row?.api_base || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const apiKey = String(row?.api_key || '').trim();
  const model = String(row?.model || 'gpt-4o').trim();

  if (!apiKey) {
    throw new Error('请先在设置页面配置 API 密钥');
  }

  return { apiBase, apiKey, model };
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function extractMessageText(content: unknown): string {
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && 'text' in part && typeof part.text === 'string') {
          return part.text;
        }
        return '';
      })
      .join('\n');
  }
  return '';
}

export async function callLlmJson<T>({
  systemPrompt,
  userPrompt,
  images,
  temperature = 0.3,
  timeoutMs,
}: {
  systemPrompt: string;
  userPrompt: string;
  images?: string[];
  temperature?: number;
  timeoutMs?: number;
}): Promise<T> {
  const { apiBase, apiKey, model } = await loadLlmSettings();
  const validImages = Array.isArray(images)
    ? images.filter((url) => typeof url === 'string' && url.startsWith('data:image/'))
    : [];
  const hasImages = validImages.length > 0;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs ?? (hasImages ? 60000 : 40000));

  const userContent = hasImages
    ? [
        { type: 'text', text: userPrompt },
        ...validImages.map((url) => ({
          type: 'image_url',
          image_url: { url },
        })),
      ]
    : userPrompt;

  try {
    const response = await fetch(`${apiBase}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      if (hasImages && (response.status === 400 || response.status === 422)) {
        throw new Error(
          `大模型接口错误 (${response.status})：当前模型「${model}」可能不支持图片识别，请在设置页切换为支持视觉的多模态模型。${errText ? ` 详情：${errText.slice(0, 120)}` : ''}`
        );
      }
      throw new Error(`大模型接口错误 (${response.status}): ${errText.slice(0, 160)}`);
    }

    const data = await response.json();
    const content = extractMessageText(data?.choices?.[0]?.message?.content);
    if (!content.trim()) {
      throw new Error('大模型返回内容为空');
    }

    const jsonStr = extractJsonText(content);
    try {
      return JSON.parse(jsonStr) as T;
    } catch {
      throw new Error('大模型返回格式非有效 JSON，请稍后重试');
    }
  } finally {
    clearTimeout(timeout);
  }
}
