import { getDb } from '@/lib/db';

export type PublicSettings = {
  api_base: string;
  model: string;
  has_api_key: boolean;
};

/**
 * 对外（含 MCP）暴露的应用设置。
 * `settings` 表里存着 OpenAI 兼容接口的 api_key，这里**只回报是否已配置**，
 * 绝不返回密钥本身。
 */
export async function getPublicSettings(): Promise<PublicSettings> {
  const db = await getDb();
  const row = (await db.get('SELECT api_base, api_key, model FROM settings WHERE id = 1')) as
    | { api_base: string; api_key: string; model: string }
    | undefined;

  return {
    api_base: row?.api_base || 'https://api.openai.com/v1',
    model: row?.model || 'gpt-4o',
    has_api_key: Boolean(row?.api_key),
  };
}
