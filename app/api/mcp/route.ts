import { createMcpHandler } from 'mcp-handler';
import {
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
  localhostAllowedOrigins,
  originValidationResponse,
} from '@modelcontextprotocol/server';
import { buildTodoMcpServer, MCP_INSTRUCTIONS, MCP_SERVER_INFO } from '@/lib/mcp/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const mcpHandler = createMcpHandler(
  (server) => {
    buildTodoMcpServer(server);
  },
  {
    serverInfo: MCP_SERVER_INFO,
    instructions: MCP_INSTRUCTIONS,
    verboseLogs: false,
    onEvent: (event) => {
      // 工具级审计在 buildTodoMcpServer 里统一处理，
      // 这里只兜住 handler 自身的异常，避免静默失败。
      if (event.type === 'ERROR') {
        console.error('[mcp] handler error:', event.error);
      }
    },
  }
);

/**
 * MCP 规范要求服务端自行校验 Host 与 Origin，否则恶意网页可以借浏览器
 * 通过 DNS 重绑定访问本机服务。SDK 的入口刻意不做校验，这里补上。
 */
async function handle(request: Request): Promise<Response> {
  const rejected =
    hostHeaderValidationResponse(request, localhostAllowedHostnames()) ??
    originValidationResponse(request, localhostAllowedOrigins());

  if (rejected) return rejected;

  return mcpHandler(request);
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
