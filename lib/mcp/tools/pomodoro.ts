import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { jsonResult } from '@/lib/mcp/result';
import {
  getPomodoroSettings,
  listPomodoroSessions,
  updatePomodoroSettings,
} from '@/lib/services/pomodoro';

const ANNOTATION_READ = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const ANNOTATION_WRITE = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export function registerPomodoroTools(server: McpServer) {
  server.registerTool(
    'get_pomodoro_settings',
    {
      title: '读取番茄钟设置',
      description: '获取当前番茄钟的专注时长、短休息、长休息与长休息间隔。',
      inputSchema: z.object({}),
      annotations: ANNOTATION_READ,
    },
    async () => jsonResult(await getPomodoroSettings())
  );

  server.registerTool(
    'update_pomodoro_settings',
    {
      title: '修改番茄钟设置',
      description:
        '调整番茄钟时长。专注 1-180 分钟、短休息 1-90、长休息 1-180、长休息间隔 2-12 个专注。',
      inputSchema: z.object({
        work_minutes: z.number().int().min(1).max(180).optional().describe('专注时长（分钟）'),
        short_break_minutes: z.number().int().min(1).max(90).optional().describe('短休息（分钟）'),
        long_break_minutes: z.number().int().min(1).max(180).optional().describe('长休息（分钟）'),
        long_break_interval: z
          .number()
          .int()
          .min(2)
          .max(12)
          .optional()
          .describe('每完成几个专注进入长休息'),
      }),
      annotations: ANNOTATION_WRITE,
    },
    async (patch) => jsonResult(await updatePomodoroSettings(patch))
  );

  server.registerTool(
    'list_pomodoro_sessions',
    {
      title: '查询专注记录',
      description: '列出番茄钟会话记录，按开始时间倒序。可用于统计某段时间的专注情况。',
      inputSchema: z.object({
        start_date: z.string().optional().describe('起始时间，ISO 格式，如 2026-09-01T00:00:00.000Z'),
        end_date: z.string().optional().describe('结束时间，ISO 格式'),
        limit: z.number().int().min(1).max(500).optional().describe('默认 100'),
      }),
      annotations: ANNOTATION_READ,
    },
    async (args) => {
      const sessions = await listPomodoroSessions({
        startDate: args.start_date,
        endDate: args.end_date,
        limit: args.limit,
      });
      return jsonResult({ count: sessions.length, sessions });
    }
  );
}
