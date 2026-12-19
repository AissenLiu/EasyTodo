import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import {
  normalizeMemoCategory,
  normalizeMemoTitle,
  sortMemosByUpdatedAt,
} from '@/lib/memos';

type MemoRow = {
  id: string;
  title: string;
  content: string;
  category: string | null;
  is_pinned: number | boolean;
  created_at: string;
  updated_at: string;
};

function normalizeLimit(input: string | null) {
  const parsed = Number(input ?? '0');
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.max(1, Math.min(200, Math.trunc(parsed)));
}

export async function GET(req: NextRequest) {
  try {
    const db = await getDb();
    const q = req.nextUrl.searchParams.get('q')?.trim() ?? '';
    const category = req.nextUrl.searchParams.get('category')?.trim() ?? '';
    const limit = normalizeLimit(req.nextUrl.searchParams.get('limit'));

    const params: Array<string | number> = [];
    const clauses: string[] = [];

    if (q) {
      clauses.push('(title LIKE ? OR content LIKE ? OR category LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (category) {
      clauses.push('category = ?');
      params.push(category);
    }

    const baseSql = `
      SELECT id, title, content, category, is_pinned, created_at, updated_at
      FROM memos
      ${clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''}
      ORDER BY is_pinned DESC, updated_at DESC
      ${limit ? 'LIMIT ?' : ''}
    `;

    if (limit) {
      params.push(limit);
    }

    const rows = (await db.all(baseSql, params)) as MemoRow[];
    const mapped = rows.map((row) => ({
      ...row,
      category: row.category || null,
      is_pinned: Boolean(row.is_pinned),
    }));
    return NextResponse.json(sortMemosByUpdatedAt(mapped));
  } catch (error) {
    console.error('Failed to fetch memos:', error);
    return NextResponse.json({ error: 'Failed to fetch memos' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const now = new Date().toISOString();
    const id = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : randomUUID();
    const content = typeof body.content === 'string' ? body.content : '';
    const title = normalizeMemoTitle(body.title, content);
    const category = normalizeMemoCategory(body.category);
    const isPinned = Boolean(body.is_pinned);

    const db = await getDb();
    await db.run(
      `INSERT INTO memos (id, title, content, category, is_pinned, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, title, content, category, isPinned ? 1 : 0, now, now]
    );

    return NextResponse.json(
      {
        id,
        title,
        content,
        category,
        is_pinned: isPinned,
        created_at: now,
        updated_at: now,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Failed to create memo:', error);
    return NextResponse.json({ error: 'Failed to create memo' }, { status: 500 });
  }
}
