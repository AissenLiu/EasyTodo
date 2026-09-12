import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { failure, jsonResult } from '@/lib/mcp/result';
import { expandCommandTasks, findCommandByName, getCommand, listCommands } from '@/lib/services/commands';
import { createTasks } from '@/lib/services/tasks';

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

export function registerCommandTools(server: McpServer) {
  server.registerTool(
    'list_commands',
    {
      title: '查询快捷指令',
      description: '列出应用里配置的快捷指令模板（类似 /bb 这种一键展开成多条待办的命令）。',
      inputSchema: z.object({}),
      annotations: ANNOTATION_READ,
    },
    async () => {
      const commands = await listCommands();
      return jsonResult({ count: commands.length, commands });
    }
  );

  server.registerTool(
    'run_command',
    {
      title: '执行快捷指令',
      description:
        '执行一条快捷指令：把模板里的 {arg} 替换成传入的参数，展开成多条待办并创建。适合「按固定流程建一批任务」的场景。',
      inputSchema: z.object({
        command: z.string().describe("指令 id 或名称，名称可以带或不带前导斜杠，如 'bb' 或 '/bb'"),
        argument: z.string().optional().describe('替换模板 {arg} 占位符的参数'),
        date: z.string().optional().describe("这些待办归属的日期，默认今天"),
      }),
      annotations: ANNOTATION_WRITE,
    },
    async ({ command, argument, date }) => {
      const template = (await getCommand(command)) ?? (await findCommandByName(command));
      if (!template) return failure(`未找到快捷指令：${command}`);

      const texts = expandCommandTasks(template, argument);
      if (texts.length === 0) {
        return failure(`快捷指令「${template.name}」没有可展开的待办模板`);
      }

      const created = await createTasks(texts.map((text) => ({ text, date })));
      return jsonResult({
        command: template.name,
        count: created.length,
        tasks: created,
      });
    }
  );
}
