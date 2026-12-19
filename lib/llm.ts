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

export async function callLlmJson<T>({
  systemPrompt,
  userPrompt,
  temperature = 0.3,
}: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}): Promise<T> {
  const { apiBase, apiKey, model } = await loadLlmSettings();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 40000);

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
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`大模型接口错误 (${response.status}): ${errText.slice(0, 160)}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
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
