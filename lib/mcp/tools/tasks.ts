import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { failure, jsonResult } from '@/lib/mcp/result';
import {
  createTask,
  createTasks,
  deleteTask,
  getTask,
  listTasks,
  setTaskCompleted,
  updateTask,
} from '@/lib/services/tasks';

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

const dateField = z
  .string()
  .describe("日期，支持 '今天' / '明天' / '昨天'，或 '2026-09-12' 这种写法");

const tagFields = {
  tag_text: z.string().optional().describe('标签文本，例如「工作」'),
  tag_color: z.string().optional().describe('标签颜色，十六进制或 tailwind 色名'),
  subtasks: z
    .array(
      z.object({
        id: z.string().optional(),
        text: z.string().min(1),
        completed: z.boolean().optional(),
      })
    )
    .optional()
    .describe('子任务列表'),
};

export function registerTaskTools(server: McpServer) {
  server.registerTool(
    'list_tasks',
    {
      title: '查询待办',
      description:
        '按日期、完成状态、标签或关键词查询待办事项。结果按置顶优先、日期倒序排列，与首页展示顺序一致。',
      inputSchema: z.object({
        date: dateField.optional().describe('只看某一天，例如「今天」'),
        start_date: z.string().optional().describe('起始日期（含）'),
        end_date: z.string().optional().describe('结束日期（含）'),
        completed: z.boolean().optional().describe('true 只看已完成，false 只看未完成'),
        pinned: z.boolean().optional().describe('是否只取置顶待办'),
        tag: tagFields.tag_text.describe('按标签文本模糊匹配'),
        keyword: z.string().optional().describe('按待办内容模糊匹配'),
        limit: z.number().int().min(1).max(500).optional().describe('最多返回多少条'),
      }),
      annotations: ANNOTATION_READ,
    },
    async (args) => {
      const tasks = await listTasks({
        date: args.date,
        startDate: args.start_date,
        endDate: args.end_date,
        completed: args.completed,
        pinned: args.pinned,
        tag: args.tag,
        keyword: args.keyword,
        limit: args.limit,
      });
      return jsonResult({ count: tasks.length, tasks });
    }
  );

  server.registerTool(
    'get_task',
    {
      title: '查询单条待办',
      description: '按 id 获取一条待办的完整信息。',
      inputSchema: z.object({ id: z.string().describe('待办 id') }),
      annotations: ANNOTATION_READ,
    },
    async ({ id }) => {
      const task = await getTask(id);
      if (!task) return failure(`未找到待办：${id}`);
      return jsonResult(task);
    }
  );

  server.registerTool(
    'create_task',
    {
      title: '新建待办',
      description: '创建一条待办。不传 date 时默认落到今天。',
      inputSchema: z.object({
        text: z.string().min(1).describe('待办内容'),
        date: dateField.optional(),
        is_pinned: z.boolean().optional().describe('是否置顶'),
        ...tagFields,
      }),
      annotations: ANNOTATION_WRITE,
    },
    async (args) => {
      const task = await createTask({
        text: args.text,
        date: args.date,
        is_pinned: args.is_pinned,
        tag_text: args.tag_text ?? null,
        tag_color: args.tag_color ?? null,
        subtasks: args.subtasks?.map((s, i) => ({
          id: s.id || `sub-${Date.now()}-${i}`,
          text: s.text,
          completed: Boolean(s.completed),
        })),
      });
      return jsonResult(task);
    }
  );

  server.registerTool(
    'create_tasks',
    {
      title: '批量新建待办',
      description: '一次创建多条待办，适合把一份清单或会议纪要转成待办。',
      inputSchema: z.object({
        tasks: z
          .array(
            z.object({
              text: z.string().min(1),
              date: dateField.optional(),
              is_pinned: z.boolean().optional(),
              ...tagFields,
            })
          )
          .min(1)
          .max(100)
          .describe('待办数组'),
      }),
      annotations: ANNOTATION_WRITE,
    },
    async ({ tasks }) => {
      const created = await createTasks(
        tasks.map((item) => ({
          text: item.text,
          date: item.date,
          is_pinned: item.is_pinned,
          tag_text: item.tag_text ?? null,
          tag_color: item.tag_color ?? null,
          subtasks: item.subtasks?.map((s, i) => ({
            id: s.id || `sub-${Date.now()}-${i}`,
            text: s.text,
            completed: Boolean(s.completed),
          })),
        }))
      );
      return jsonResult({ count: created.length, tasks: created });
    }
  );

  server.registerTool(
    'update_task',
    {
      title: '修改待办',
      description: '修改待办的文本、日期、置顶状态或标签。只需传要改的字段。',
      inputSchema: z.object({
        id: z.string().describe('待办 id'),
        text: z.string().min(1).optional(),
        date: dateField.optional(),
        is_pinned: z.boolean().optional(),
        tag_text: z.string().nullable().optional().describe('传 null 可清除标签'),
        tag_color: z.string().nullable().optional(),
        subtasks: z
          .array(
            z.object({
              id: z.string().optional(),
              text: z.string().min(1),
              completed: z.boolean().optional(),
            })
          )
          .optional(),
      }),
      annotations: ANNOTATION_WRITE,
    },
    async ({ id, ...patch }) => {
      const existing = await getTask(id);
      if (!existing) return failure(`未找到待办：${id}`);

      const updated = await updateTask(id, {
        text: patch.text,
        date: patch.date,
        is_pinned: patch.is_pinned,
        tag_text: patch.tag_text,
        tag_color: patch.tag_color,
        subtasks: patch.subtasks?.map((s, i) => ({
          id: s.id || `sub-${Date.now()}-${i}`,
          text: s.text,
          completed: Boolean(s.completed),
        })),
      });
      return jsonResult(updated);
    }
  );

  server.registerTool(
    'set_task_completed',
    {
      title: '标记完成状态',
      description: '把一条待办标记为已完成或未完成。',
      inputSchema: z.object({
        id: z.string().describe('待办 id'),
        completed: z.boolean().describe('true 标记完成，false 恢复未完成'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ id, completed }) => {
      const existing = await getTask(id);
      if (!existing) return failure(`未找到待办：${id}`);
      const updated = await setTaskCompleted(id, completed);
      return jsonResult(updated);
    }
  );

  server.registerTool(
    'delete_task',
    {
      title: '删除待办',
      description: '按 id 永久删除一条待办。此操作不可撤销，调用前请确认 id 正确。',
      inputSchema: z.object({ id: z.string().describe('待办 id') }),
      annotations: ANNOTATION_DELETE,
    },
    async ({ id }) => {
      const existing = await getTask(id);
      if (!existing) return failure(`未找到待办：${id}`);
      const removed = await deleteTask(id);
      return jsonResult({ deleted: removed, id, text: existing.text });
    }
  );
}
