import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import {
  createDefaultWidgetsConfig,
  normalizeWidgetsConfig,
  type WidgetsConfig,
} from '@/lib/widgets';

async function readStoredConfig(): Promise<WidgetsConfig> {
  const db = await getDb();
  const row = await db.get<{ config_json: string }>(
    'SELECT config_json FROM widget_state WHERE id = 1'
  );
  if (!row?.config_json) {
    return createDefaultWidgetsConfig();
  }
  try {
    return normalizeWidgetsConfig(JSON.parse(row.config_json));
  } catch {
    return createDefaultWidgetsConfig();
  }
}

export async function GET() {
  try {
    const config = await readStoredConfig();
    return NextResponse.json(config);
  } catch (error) {
    console.error('Failed to read widget config:', error);
    return NextResponse.json({ error: '读取小组件配置失败' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const current = await readStoredConfig();

    const mergedRaw = {
      ...current,
      ...(body && typeof body === 'object' ? body : {}),
      salary: {
        ...current.salary,
        ...(body?.salary && typeof body.salary === 'object' ? body.salary : {}),
      },
      water: {
        ...current.water,
        ...(body?.water && typeof body.water === 'object' ? body.water : {}),
      },
      timeProgress: {
        ...current.timeProgress,
        ...(body?.timeProgress && typeof body.timeProgress === 'object'
          ? body.timeProgress
          : {}),
      },
      countdowns: {
        ...current.countdowns,
        ...(body?.countdowns && typeof body.countdowns === 'object' ? body.countdowns : {}),
      },
    };

    const next = normalizeWidgetsConfig(mergedRaw);
    const db = await getDb();
    await db.run(
      `INSERT INTO widget_state (id, config_json, updated_at)
       VALUES (1, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         config_json = excluded.config_json,
         updated_at = datetime('now')`,
      [JSON.stringify(next)]
    );

    return NextResponse.json(next);
  } catch (error) {
    console.error('Failed to update widget config:', error);
    return NextResponse.json({ error: '保存小组件配置失败' }, { status: 500 });
  }
}
