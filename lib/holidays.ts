import { HolidayUtil, Lunar } from 'lunar-typescript';

export type UpcomingHoliday = {
  key: string;
  name: string;
  countdownName: string;
  dateYmd: string;
  shortDate: string;
  targetAt: Date;
  restDays?: number;
  source: 'official' | 'calendar';
  description: string;
};

function normalizeHolidayName(raw: string): string {
  if (raw === '元旦节') return '元旦';
  return raw;
}

function parseLocalStartOfDay(ymd: string): Date | null {
  const match = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 0, 0, 0, 0);
}

function formatShortDate(ymd: string, baseYear: number): string {
  const [y, m, d] = ymd.split('-');
  if (!y || !m || !d) return ymd;
  return Number(y) === baseYear ? `${m}-${d}` : ymd;
}

function getOfficialHolidaysForYear(year: number, baseYear: number): UpcomingHoliday[] {
  const raw = HolidayUtil.getHolidays(year).filter((h) => !h.isWork());
  if (raw.length === 0) return [];

  const grouped = new Map<string, { name: string; days: string[] }>();
  for (const h of raw) {
    const groupKey = `${h.getTarget()}:${h.getName()}`;
    const entry = grouped.get(groupKey);
    if (entry) {
      entry.days.push(h.getDay());
    } else {
      grouped.set(groupKey, { name: normalizeHolidayName(h.getName()), days: [h.getDay()] });
    }
  }

  const results: UpcomingHoliday[] = [];
  for (const [groupKey, entry] of grouped) {
    entry.days.sort();
    const startYmd = entry.days[0];
    const targetAt = parseLocalStartOfDay(startYmd);
    if (!targetAt) continue;

    const restDays = entry.days.length;
    const countdownName = year === baseYear ? entry.name : `${year} ${entry.name}`;
    results.push({
      key: `official-${groupKey}`,
      name: entry.name,
      countdownName,
      dateYmd: startYmd,
      shortDate: formatShortDate(startYmd, baseYear),
      targetAt,
      restDays,
      source: 'official',
      description: `${startYmd} 放假首日，共 ${restDays} 天`,
    });
  }

  return results;
}

function getFallbackHolidaysForYear(year: number, baseYear: number): UpcomingHoliday[] {
  const springYmd = Lunar.fromYmd(year, 1, 1).getSolar().toYmd();
  const jieQiTable = Lunar.fromYmd(year, 1, 1).getJieQiTable();
  const qingmingSolar = jieQiTable['清明'];
  const qingmingYmd = qingmingSolar ? qingmingSolar.toYmd() : `${year}-04-05`;
  const dragonBoatYmd = Lunar.fromYmd(year, 5, 5).getSolar().toYmd();
  const midAutumnYmd = Lunar.fromYmd(year, 8, 15).getSolar().toYmd();

  const definitions: { name: string; ymd: string }[] = [
    { name: '元旦', ymd: `${year}-01-01` },
    { name: '春节', ymd: springYmd },
    { name: '清明节', ymd: qingmingYmd },
    { name: '劳动节', ymd: `${year}-05-01` },
    { name: '端午节', ymd: dragonBoatYmd },
    { name: '中秋节', ymd: midAutumnYmd },
    { name: '国庆节', ymd: `${year}-10-01` },
  ];

  const results: UpcomingHoliday[] = [];
  for (const item of definitions) {
    const targetAt = parseLocalStartOfDay(item.ymd);
    if (!targetAt) continue;
    const countdownName = year === baseYear ? item.name : `${year} ${item.name}`;
    results.push({
      key: `calendar-${item.ymd}-${item.name}`,
      name: item.name,
      countdownName,
      dateYmd: item.ymd,
      shortDate: formatShortDate(item.ymd, baseYear),
      targetAt,
      source: 'calendar',
      description: `${item.ymd} 法定节假日`,
    });
  }

  return results;
}

/**
 * 获取当前日期之后的接下来若干个中国法定节假日：
 * 优先使用国务院公布放假首日（HolidayUtil），尚未公布的未来年份自动按公历/农历与节气精确推算。
 */
export function getUpcomingHolidays(baseDate: Date = new Date(), limit = 4): UpcomingHoliday[] {
  const baseYear = baseDate.getFullYear();
  const baseStartOfToday = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    0,
    0,
    0,
    0
  ).getTime();

  const candidates: UpcomingHoliday[] = [];
  for (const year of [baseYear, baseYear + 1]) {
    const official = getOfficialHolidaysForYear(year, baseYear);
    candidates.push(
      ...(official.length > 0 ? official : getFallbackHolidaysForYear(year, baseYear))
    );
  }

  return candidates
    .filter((item) => item.targetAt.getTime() > baseStartOfToday)
    .sort((a, b) => a.targetAt.getTime() - b.targetAt.getTime())
    .slice(0, limit);
}
