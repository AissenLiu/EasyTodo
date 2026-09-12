import { randomUUID } from 'node:crypto';
import { getDb } from '@/lib/db';

export type AuditEntry = {
  tool_name: string;
  args?: unknown;
  ok: boolean;
  error?: string | null;
  duration_ms?: number | null;
  client_origin?: string | null;
};

const MAX_ARG_CHARS = 2000;

function safeStringify(value: unknown): string | null {
  if (value === undefined) return null;
  try {
    const text = JSON.stringify(value);
    if (typeof text !== 'string') return null;
    return text.length > MAX_ARG_CHARS ? `${text.slice(0, MAX_ARG_CHARS)}…(truncated)` : text;
  } catch {
    return null;
  }
}

/**
 * 记录一次 MCP 工具调用。
 * 审计写失败绝不能让工具本身报错，因此这里吞掉异常只打日志。
 */
export async function recordToolCall(entry: AuditEntry): Promise<void> {
  try {
    const db = await getDb();
    await db.run(
      `INSERT INTO mcp_audit_logs
        (id, tool_name, args_json, ok, error, duration_ms, client_origin)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        randomUUID(),
        entry.tool_name,
        safeStringify(entry.args),
        entry.ok ? 1 : 0,
        entry.error ?? null,
        entry.duration_ms ?? null,
        entry.client_origin ?? null,
      ]
    );
  } catch (error) {
    console.error('[mcp] 写入审计日志失败:', error);
  }
}
