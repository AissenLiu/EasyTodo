import type { McpServer } from '@modelcontextprotocol/server';
import { recordToolCall } from '@/lib/mcp/audit';
import { registerClipboardTools } from '@/lib/mcp/tools/clipboard';
import { registerCommandTools } from '@/lib/mcp/tools/commands';
import { registerCountdownTools } from '@/lib/mcp/tools/countdowns';
import { registerMemoTools } from '@/lib/mcp/tools/memos';
import { registerPomodoroTools } from '@/lib/mcp/tools/pomodoro';
import { registerReportTools } from '@/lib/mcp/tools/reports';
import { registerSettingsTools } from '@/lib/mcp/tools/settings';
import { registerTaskTools } from '@/lib/mcp/tools/tasks';

export const MCP_SERVER_INFO = {
  name: 'jijian-todo',
  version: '1.0.0',
};

export const MCP_INSTRUCTIONS = [
  '极简待办（本地桌面待办应用）的 MCP 服务。',
  '可以读写待办、备忘录、倒计时、番茄钟设置与统计、日报周报、快捷指令和剪切板历史。',
  '日期字段支持「今天 / 明天 / 昨天」或 2026-09-12 这类写法。',
  '删除类操作不可撤销，执行前请与用户确认。',
].join('\n');

type ToolHandler = (args: never, extra: never) => Promise<unknown>;

/**
 * 给 registerTool 统一套一层审计。
 *
 * 不用 handler 的 onEvent 是因为它的 REQUEST_COMPLETED 事件只带
 * method / duration / status，拿不到具体是哪个工具、传了什么参数，
 * 无法满足「谁在什么时候删了什么」的追溯诉求。
 */
function instrumentToolAudit(server: McpServer) {
  const originalRegisterTool = server.registerTool.bind(server) as (
    name: string,
    config: unknown,
    handler: ToolHandler
  ) => unknown;

  (server as unknown as { registerTool: unknown }).registerTool = (
    name: string,
    config: unknown,
    handler: ToolHandler
  ) =>
    originalRegisterTool(name, config, async (args, extra) => {
      const started = Date.now();
      try {
        const result = await handler(args, extra);
        const isError = Boolean(
          result && typeof result === 'object' && (result as { isError?: boolean }).isError
        );
        void recordToolCall({
          tool_name: name,
          args,
          ok: !isError,
          error: isError ? 'tool returned isError' : null,
          duration_ms: Date.now() - started,
        });
        return result;
      } catch (error) {
        void recordToolCall({
          tool_name: name,
          args,
          ok: false,
          error: error instanceof Error ? error.message : String(error),
          duration_ms: Date.now() - started,
        });
        throw error;
      }
    });
}

/** 把所有领域的工具注册到一个 MCP Server 实例上。 */
export function buildTodoMcpServer(server: McpServer) {
  instrumentToolAudit(server);

  registerTaskTools(server);
  registerMemoTools(server);
  registerCountdownTools(server);
  registerPomodoroTools(server);
  registerReportTools(server);
  registerCommandTools(server);
  registerClipboardTools(server);
  registerSettingsTools(server);
}
