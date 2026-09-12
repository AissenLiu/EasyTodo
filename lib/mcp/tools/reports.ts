import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { failure, jsonResult } from '@/lib/mcp/result';
import { getReport, listReports, saveReport } from '@/lib/services/reports';
import { getTaskStats } from '@/lib/services/stats';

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

export function registerReportTools(server: McpServer) {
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

  server.registerTool(
    'list_reports',
    {
      title: '查询报告',
      description: '列出已保存的日报 / 周报，按报告日期倒序。列表不返回正文，正文请用 get_report 读取。',
      inputSchema: z.object({
        type: z.enum(['daily', 'weekly']).optional().describe('报告类型'),
        date: z.string().optional().describe('报告日期'),
        limit: z.number().int().min(1).max(200).optional().describe('默认 30'),
      }),
      annotations: ANNOTATION_READ,
    },
    async (args) => {
      const reports = await listReports({
        type: args.type,
        date: args.date,
        limit: args.limit,
      });
      return jsonResult({
        count: reports.length,
        reports: reports.map(({ content, ...rest }) => ({
          ...rest,
          content_length: content.length,
        })),
      });
    }
  );

  server.registerTool(
    'get_report',
    {
      title: '读取报告正文',
      description: '按 id 读取一份报告的完整正文。',
      inputSchema: z.object({ id: z.string().describe('报告 id') }),
      annotations: ANNOTATION_READ,
    },
    async ({ id }) => {
      const report = await getReport(id);
      if (!report) return failure(`未找到报告：${id}`);
      return jsonResult(report);
    }
  );

  server.registerTool(
    'save_report',
    {
      title: '保存报告',
      description:
        '保存一份日报或周报。同一「类型 + 日期」会覆盖旧内容。推荐的用法是先调用 list_tasks 取当日或本周数据，自行撰写报告后再调用本工具落库。',
      inputSchema: z.object({
        content: z.string().min(1).describe('报告正文，支持 Markdown'),
        report_type: z.enum(['daily', 'weekly']).describe('daily 日报 / weekly 周报'),
        report_date: z.string().describe("报告日期，如 '2026-09-12'"),
      }),
      annotations: ANNOTATION_WRITE,
    },
    async (args) =>
      jsonResult(
        await saveReport({
          content: args.content,
          report_type: args.report_type,
          report_date: args.report_date,
        })
      )
  );
}
