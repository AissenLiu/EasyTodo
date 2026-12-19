import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { jsonResult } from '@/lib/mcp/result';
import { getTaskStats } from '@/lib/services/stats';

const ANNOTATION_READ = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export function registerStatsTools(server: McpServer) {
  server.registerTool(
    'get_task_stats',
    {
      title: '统计待办完成情况',
      description:
        '按日期范围统计待办的总数、完成数、完成率与逐日分布，并附带番茄钟的专注次数与总时长。',
      inputSchema: z.object({
        start_date: z.string().optional().describe("起始日期（含），支持 '今天' 或 '2026-09-01'"),
        end_date: z.string().optional().describe('结束日期（含）'),
      }),
      annotations: ANNOTATION_READ,
    },
    async (args) =>
      jsonResult(await getTaskStats({ startDate: args.start_date, endDate: args.end_date }))
  );
}
