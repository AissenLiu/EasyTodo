import { getDb } from '@/lib/db';

export type CommandRecord = {
  id: string;
  name: string;
  description: string;
  tasks: string[];
};

type CommandRow = {
  id: string;
  name: string;
  description: string | null;
  tasks: string;
};

function mapRow(row: CommandRow): CommandRecord {
  let tasks: string[] = [];
  try {
    const parsed = JSON.parse(row.tasks);
    if (Array.isArray(parsed)) {
      tasks = parsed.filter((item): item is string => typeof item === 'string');
    }
  } catch {
    // 模板内容损坏时退化为空数组，避免整张列表读取失败
  }

  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    tasks,
  };
}

export async function listCommands(): Promise<CommandRecord[]> {
  const db = await getDb();
  const rows = (await db.all('SELECT * FROM commands')) as CommandRow[];
  return rows.map(mapRow);
}

export async function getCommand(id: string): Promise<CommandRecord | null> {
  const db = await getDb();
  const row = (await db.get('SELECT * FROM commands WHERE id = ?', [id])) as
    | CommandRow
    | undefined;
  return row ? mapRow(row) : null;
}

/** 允许 Agent 用 `bb`、`/bb` 两种写法引用同一条快捷指令。 */
export async function findCommandByName(name: string): Promise<CommandRecord | null> {
  const normalized = name.trim().replace(/^\//, '').toLowerCase();
  if (!normalized) return null;

  const commands = await listCommands();
  return (
    commands.find((command) => command.name.replace(/^\//, '').toLowerCase() === normalized) ?? null
  );
}

/** 用参数替换模板里的 `{arg}` 占位符；模板没有占位符时原样返回。 */
export function expandCommandTasks(command: CommandRecord, argument?: string): string[] {
  const arg = argument?.trim() ?? '';
  return command.tasks.map((task) => task.replace(/\{arg\}/g, arg).trim());
}
