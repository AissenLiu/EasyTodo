import { randomUUID } from 'node:crypto';
import { getDb } from '@/lib/db';
import {
  buildCountdownSummary,
  normalizeCountdownRecord,
  sortCountdownsByDue,
  type CountdownRecord,
  type CountdownSummary,
} from '@/lib/countdowns';

export type CountdownWithSummary = CountdownRecord & { summary: CountdownSummary };

const COLUMNS = [
  'id',
  'name',
  'description',
  'display_unit',
  'mode',
  'target_at',
  'cycle_type',
  'cycle_value',
  'time_of_day',
  'is_active',
  'created_at',
  'updated_at',
] as const;

function toRowValues(record: CountdownRecord): unknown[] {
  return [
    record.id,
    record.name,
    record.description,
    record.display_unit,
    record.mode,
    record.target_at,
    record.cycle_type,
    record.cycle_value,
    record.time_of_day,
    record.is_active ? 1 : 0,
    record.created_at,
    record.updated_at,
  ];
}

function mapRow(row: Record<string, unknown>): CountdownRecord {
  return normalizeCountdownRecord(row);
}

export async function listCountdowns(
  query: { activeOnly?: boolean } = {}
): Promise<CountdownWithSummary[]> {
  const db = await getDb();
  const rows = (await db.all('SELECT * FROM countdowns')) as Record<string, unknown>[];
  const records = rows.map(mapRow);
  const filtered = query.activeOnly ? records.filter((record) => record.is_active) : records;

  const baseDate = new Date();
  return sortCountdownsByDue(filtered, baseDate).map((record) => ({
    ...record,
    summary: buildCountdownSummary(record, baseDate),
  }));
}

export async function getCountdown(id: string): Promise<CountdownRecord | null> {
  const db = await getDb();
  const row = (await db.get('SELECT * FROM countdowns WHERE id = ?', [id])) as
    | Record<string, unknown>
    | undefined;
  return row ? mapRow(row) : null;
}

export async function createCountdown(
  input: Partial<CountdownRecord> & { name: string }
): Promise<CountdownRecord> {
  const db = await getDb();
  const record = normalizeCountdownRecord({
    ...input,
    id: input.id && input.id.trim() ? input.id : randomUUID(),
  });

  await db.run(
    `INSERT INTO countdowns (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map(() => '?').join(', ')})`,
    toRowValues(record)
  );

  return record;
}

export async function updateCountdown(
  id: string,
  patch: Partial<CountdownRecord>
): Promise<CountdownRecord | null> {
  const existing = await getCountdown(id);
  if (!existing) return null;

  const merged = normalizeCountdownRecord({
    ...existing,
    ...patch,
    id,
    updated_at: new Date().toISOString(),
  });

  const db = await getDb();
  const assignments = COLUMNS.filter((column) => column !== 'id')
    .map((column) => `${column} = ?`)
    .join(', ');
  const values = toRowValues(merged).slice(1);

  await db.run(`UPDATE countdowns SET ${assignments} WHERE id = ?`, [...values, id]);
  return getCountdown(id);
}

export async function deleteCountdown(id: string): Promise<boolean> {
  const db = await getDb();
  const result = await db.run('DELETE FROM countdowns WHERE id = ?', [id]);
  return (result.changes ?? 0) > 0;
}
