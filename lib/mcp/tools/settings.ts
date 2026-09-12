import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { jsonResult } from '@/lib/mcp/result';
import { getPublicSettings } from '@/lib/services/settings';

export function registerSettingsTools(server: McpServer) {
  server.registerTool(
    'get_app_settings',
    {
      title: '读取应用设置',
      description:
        '读取应用当前使用的 AI 接口配置（接口地址与模型名）以及是否已配置密钥。出于安全考虑，密钥本身永远不会返回。',
      inputSchema: z.object({}),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async () => jsonResult(await getPublicSettings())
  );
}
