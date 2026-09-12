/** MCP 工具的统一返回形态：把结构化数据序列化成可读文本。 */
export function jsonResult(data: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

/** 工具执行成功但业务上不该继续时（例如目标记录不存在）的返回。 */
export function failure(message: string) {
  return {
    isError: true,
    content: [{ type: 'text' as const, text: message }],
  };
}
