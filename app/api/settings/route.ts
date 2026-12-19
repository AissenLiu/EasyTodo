import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { DEFAULT_APP_ICON, normalizeAppIconId } from '@/lib/appIcons';

export async function GET() {
  try {
    const db = await getDb();
    const row = await db.get('SELECT * FROM settings WHERE id = 1');
    if (!row) {
      return NextResponse.json({
        apiBase: 'https://api.openai.com/v1',
        apiKey: '',
        model: 'gpt-4o',
        appIcon: DEFAULT_APP_ICON,
      });
    }
    return NextResponse.json({
      apiBase: row.api_base,
      apiKey: row.api_key,
      model: row.model,
      appIcon: normalizeAppIconId(row.app_icon),
    });
  } catch (error) {
    console.error('Failed to fetch settings:', error);
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const db = await getDb();
    const existing = await db.get('SELECT * FROM settings WHERE id = 1');

    const nextApiBase =
      typeof body.apiBase === 'string'
        ? body.apiBase
        : existing?.api_base ?? 'https://api.openai.com/v1';
    const nextApiKey =
      typeof body.apiKey === 'string' ? body.apiKey : existing?.api_key ?? '';
    const nextModel =
      typeof body.model === 'string' ? body.model : existing?.model ?? 'gpt-4o';
    const nextAppIcon =
      body.appIcon !== undefined
        ? normalizeAppIconId(body.appIcon)
        : normalizeAppIconId(existing?.app_icon);

    await db.run(
      `INSERT INTO settings (id, api_base, api_key, model, app_icon)
       VALUES (1, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         api_base = excluded.api_base,
         api_key = excluded.api_key,
         model = excluded.model,
         app_icon = excluded.app_icon`,
      [nextApiBase, nextApiKey, nextModel, nextAppIcon]
    );

    return NextResponse.json({
      success: true,
      apiBase: nextApiBase,
      apiKey: nextApiKey,
      model: nextModel,
      appIcon: nextAppIcon,
    });
  } catch (error) {
    console.error('Failed to save settings:', error);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
  }
}
