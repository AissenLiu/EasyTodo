import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { failure, jsonResult } from '@/lib/mcp/result';
import {
  clearClipboard,
  deleteClipboardItem,
  searchClipboard,
} from '@/lib/services/clipboard';

const ANNOTATION_READ = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const ANNOTATION_DELETE = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
};

export function registerClipboardTools(server: McpServer) {
  server.registerTool(
    'search_clipboard',
    {
      title: '查询剪切板历史',
      description:
        '搜索系统剪切板历史记录。注意：这是本机复制过的内容，可能包含密码、验证码等敏感信息，请谨慎使用与转述。',
      inputSchema: z.object({
        keyword: z.string().optional().describe('按内容模糊搜索'),
        limit: z.number().int().min(1).max(200).optional().describe('默认 50'),
      }),
      annotations: {
        ...ANNOTATION_READ,
        openWorldHint: false,
      },
    },
    async (args) => {
      const items = await searchClipboard({ keyword: args.keyword, limit: args.limit });
      return jsonResult({ count: items.length, items });
    }
  );

  server.registerTool(
    'delete_clipboard_item',
    {
      title: '删除单条剪切板记录',
      description: '按 id 删除一条剪切板历史。',
      inputSchema: z.object({ id: z.string().describe('剪切板记录 id') }),
      annotations: ANNOTATION_DELETE,
    },
    async ({ id }) => {
      const removed = await deleteClipboardItem(id);
      if (!removed) return failure(`未找到剪切板记录：${id}`);
      return jsonResult({ deleted: true, id });
    }
  );

  server.registerTool(
    'clear_clipboard',
    {
      title: '清空剪切板历史',
      description: '清空全部剪切板历史记录。影响范围大且不可撤销，调用前必须向用户确认。',
      inputSchema: z.object({
        confirm: z.literal(true).describe('必须显式传 true 才会执行清空'),
      }),
      annotations: ANNOTATION_DELETE,
    },
    async () => {
      const removed = await clearClipboard();
      return jsonResult({ deleted: removed });
    }
  );
}
