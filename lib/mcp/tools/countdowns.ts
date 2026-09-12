import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { failure, jsonResult } from '@/lib/mcp/result';
import {
  createCountdown,
  deleteCountdown,
  getCountdown,
  listCountdowns,
  updateCountdown,
} from '@/lib/services/countdowns';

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

const displayUnit = z
  .enum(['day', 'day_hour', 'day_hour_minute', 'day_hour_minute_second'])
  .describe('展示粒度：天 / 天+小时 / 天+小时+分 / 天+小时+分+秒');

const editableFields = {
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  display_unit: displayUnit.optional(),
  mode: z
    .enum(['target', 'cycle'])
    .optional()
    .describe('target=指定日期倒计时，cycle=固定周期倒计时（每周/每月）'),
  target_at: z.string().optional().describe("指定日期模式的目标时间，如 '2026-10-01 00:00'"),
  cycle_type: z.enum(['weekly', 'monthly']).optional().describe('周期类型，mode=cycle 时必填'),
  cycle_value: z
    .string()
    .optional()
    .describe("weekly 传星期几如 '1,3,5'（0 表示周日）；monthly 传日期如 '15'"),
  time_of_day: z.string().optional().describe("周期倒计时的触发时刻，'HH:mm'，默认 09:00"),
  is_active: z.boolean().optional().describe('是否启用'),
};

export function registerCountdownTools(server: McpServer) {
  server.registerTool(
    'list_countdowns',
    {
      title: '查询倒计时',
      description:
        '列出倒计时，包含下次到期时间与剩余时间文案，按到期先后排序。周期倒计时会自动算出下一次触发时间。',
      inputSchema: z.object({
        active_only: z.boolean().optional().describe('是否只看已启用的倒计时'),
      }),
      annotations: ANNOTATION_READ,
    },
    async ({ active_only }) => {
      const countdowns = await listCountdowns({ activeOnly: active_only });
      return jsonResult({ count: countdowns.length, countdowns });
    }
  );

  server.registerTool(
    'create_countdown',
    {
      title: '新建倒计时',
      description:
        '创建倒计时。指定日期用 mode=target 配 target_at；固定周期用 mode=cycle 配 cycle_type + cycle_value。',
      inputSchema: z.object({
        name: z.string().min(1).describe('名称，例如「项目上线」'),
        description: z.string().optional(),
        display_unit: displayUnit.optional(),
        mode: z.enum(['target', 'cycle']),
        target_at: z.string().optional().describe("mode=target 时的目标时间"),
        cycle_type: z.enum(['weekly', 'monthly']).optional().describe('mode=cycle 时的周期类型'),
        cycle_value: z.string().optional().describe("weekly 如 '1,3,5'；monthly 如 '15'"),
        time_of_day: z.string().optional().describe("mode=cycle 时的触发时刻 'HH:mm'"),
        is_active: z.boolean().optional(),
      }),
      annotations: ANNOTATION_WRITE,
    },
    async (args) => {
      const record = await createCountdown({
        name: args.name,
        description: args.description,
        display_unit: args.display_unit as never,
        mode: args.mode as never,
        target_at: args.target_at ?? null,
        cycle_type: (args.cycle_type ?? null) as never,
        cycle_value: args.cycle_value ?? null,
        time_of_day: args.time_of_day ?? null,
        is_active: args.is_active ?? true,
      });
      return jsonResult(record);
    }
  );

  server.registerTool(
    'update_countdown',
    {
      title: '修改倒计时',
      description: '修改倒计时的任意字段，只需传要改的部分。',
      inputSchema: z.object({ id: z.string().describe('倒计时 id'), ...editableFields }),
      annotations: ANNOTATION_WRITE,
    },
    async ({ id, ...patch }) => {
      const existing = await getCountdown(id);
      if (!existing) return failure(`未找到倒计时：${id}`);

      const updated = await updateCountdown(id, {
        name: patch.name,
        description: patch.description,
        display_unit: patch.display_unit as never,
        mode: patch.mode as never,
        target_at: patch.target_at,
        cycle_type: patch.cycle_type as never,
        cycle_value: patch.cycle_value,
        time_of_day: patch.time_of_day,
        is_active: patch.is_active,
      });
      return jsonResult(updated);
    }
  );

  server.registerTool(
    'delete_countdown',
    {
      title: '删除倒计时',
      description: '按 id 永久删除一个倒计时。此操作不可撤销。',
      inputSchema: z.object({ id: z.string().describe('倒计时 id') }),
      annotations: ANNOTATION_DELETE,
    },
    async ({ id }) => {
      const existing = await getCountdown(id);
      if (!existing) return failure(`未找到倒计时：${id}`);
      const removed = await deleteCountdown(id);
      return jsonResult({ deleted: removed, id, name: existing.name });
    }
  );
}
