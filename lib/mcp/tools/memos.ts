import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { failure, jsonResult } from '@/lib/mcp/result';
import { createMemo, deleteMemo, getMemo, listMemos, updateMemo } from '@/lib/services/memos';

const ANNOTATION_READ = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const ANNOTATION_WRITE = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};

const ANNOTATION_DELETE = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
};

export function registerMemoTools(server: McpServer) {
  server.registerTool(
    'list_memos',
    {
      title: '查询备忘录',
      description: '列出备忘录，可按关键词搜索标题与正文，按最近更新排序。',
      inputSchema: z.object({
        keyword: z.string().optional().describe('在标题和正文中模糊搜索'),
        limit: z.number().int().min(1).max(200).optional().describe('默认 50'),
      }),
      annotations: ANNOTATION_READ,
    },
    async (args) => {
      const memos = await listMemos({ keyword: args.keyword, limit: args.limit });
      return jsonResult({ count: memos.length, memos });
    }
  );

  server.registerTool(
    'get_memo',
    {
      title: '读取单条备忘录',
      description: '按 id 获取备忘录的完整正文。',
      inputSchema: z.object({ id: z.string().describe('备忘录 id') }),
      annotations: ANNOTATION_READ,
    },
    async ({ id }) => {
      const memo = await getMemo(id);
      if (!memo) return failure(`未找到备忘录：${id}`);
      return jsonResult(memo);
    }
  );

  server.registerTool(
    'create_memo',
    {
      title: '新建备忘录',
      description: '创建一条备忘录。不传标题时会自动取正文首行作为标题。',
      inputSchema: z.object({
        content: z.string().describe('正文内容'),
        title: z.string().optional().describe('标题，省略则自动生成'),
      }),
      annotations: ANNOTATION_WRITE,
    },
    async ({ content, title }) => {
      const memo = await createMemo({ title, content });
      return jsonResult(memo);
    }
  );

  server.registerTool(
    'update_memo',
    {
      title: '修改备忘录',
      description: '修改备忘录的标题或正文，只需传要改的字段。',
      inputSchema: z.object({
        id: z.string().describe('备忘录 id'),
        title: z.string().optional(),
        content: z.string().optional(),
      }),
      annotations: ANNOTATION_WRITE,
    },
    async ({ id, title, content }) => {
      const existing = await getMemo(id);
      if (!existing) return failure(`未找到备忘录：${id}`);
      const memo = await updateMemo(id, { title, content });
      return jsonResult(memo);
    }
  );

  server.registerTool(
    'delete_memo',
    {
      title: '删除备忘录',
      description: '按 id 永久删除一条备忘录。此操作不可撤销。',
      inputSchema: z.object({ id: z.string().describe('备忘录 id') }),
      annotations: ANNOTATION_DELETE,
    },
    async ({ id }) => {
      const existing = await getMemo(id);
      if (!existing) return failure(`未找到备忘录：${id}`);
      const removed = await deleteMemo(id);
      return jsonResult({ deleted: removed, id, title: existing.title });
    }
  );
}
