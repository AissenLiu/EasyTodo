import { HolidayUtil } from 'lunar-typescript';

export type WidgetId = 'salary' | 'countdowns' | 'water' | 'time_progress';

export const ALL_WIDGET_IDS: WidgetId[] = [
  'salary',
  'countdowns',
  'water',
  'time_progress',
];

export const WIDGET_META: Record<WidgetId, { title: string; subtitle: string }> = {
  salary: {
    title: '今日已赚',
    subtitle: '上班实时薪资跳动与下班进度',
  },
  countdowns: {
    title: '倒计时',
    subtitle: '重要节点、固定周期与法定节假日',
  },
  water: {
    title: '每日喝水',
    subtitle: '一键记录饮水杯数与今日目标圆环',
  },
  time_progress: {
    title: '时间进度',
    subtitle: '直观感受今年、本月与本周流逝进度',
  },
};

export type SalaryMode = 'monthly' | 'daily' | 'hourly';

export type SalaryWidgetConfig = {
  mode: SalaryMode;
  amount: number;
  workdaysPerMonth: number;
  workStart: string;
  workEnd: string;
  hasLunchBreak: boolean;
  lunchStart: string;
  lunchEnd: string;
  currencySymbol: string;
  masked: boolean;
  respectHolidays: boolean;
  previewWorkday: boolean;
};

export type WaterWidgetConfig = {
  dailyGoal: number;
  cupMl: number;
  dateYmd: string;
  count: number;
};

export type TimeProgressWidgetConfig = {
  showYear: boolean;
  showMonth: boolean;
  showWeek: boolean;
  showDay: boolean;
};

export type CountdownsWidgetConfig = {
  sidebarLimit: number;
};

export type WidgetsConfig = {
  pinnedOrder: WidgetId[];
  salary: SalaryWidgetConfig;
  water: WaterWidgetConfig;
  timeProgress: TimeProgressWidgetConfig;
  countdowns: CountdownsWidgetConfig;
};

export function formatLocalYmd(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultWidgetsConfig(now: Date = new Date()): WidgetsConfig {
  return {
    pinnedOrder: ['salary', 'countdowns'],
    salary: {
      mode: 'monthly',
      amount: 15000,
      workdaysPerMonth: 21.75,
      workStart: '09:00',
      workEnd: '18:00',
      hasLunchBreak: true,
      lunchStart: '12:00',
      lunchEnd: '13:30',
      currencySymbol: '¥',
      masked: false,
      respectHolidays: true,
      previewWorkday: false,
    },
    water: {
      dailyGoal: 8,
      cupMl: 250,
      dateYmd: formatLocalYmd(now),
      count: 0,
    },
    timeProgress: {
      showYear: true,
      showMonth: true,
      showWeek: true,
      showDay: false,
    },
    countdowns: {
      sidebarLimit: 4,
    },
  };
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeTimeStr(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!/^\d{2}:\d{2}$/.test(trimmed)) return fallback;
  const [hh, mm] = trimmed.split(':').map(Number);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return fallback;
  return trimmed;
}

function normalizeWidgetIdList(value: unknown, fallback: WidgetId[]): WidgetId[] {
  if (!Array.isArray(value)) return fallback;
  const valid = new Set<WidgetId>(ALL_WIDGET_IDS);
  const deduped: WidgetId[] = [];
  for (const item of value) {
    if (typeof item === 'string' && valid.has(item as WidgetId) && !deduped.includes(item as WidgetId)) {
      deduped.push(item as WidgetId);
    }
  }
  return deduped;
}

export function normalizeWidgetsConfig(raw: unknown, now: Date = new Date()): WidgetsConfig {
  const defaults = createDefaultWidgetsConfig(now);
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;

  const rawSalary = (obj.salary && typeof obj.salary === 'object' ? obj.salary : {}) as Record<string, unknown>;
  const rawWater = (obj.water && typeof obj.water === 'object' ? obj.water : {}) as Record<string, unknown>;
  const rawTime = (obj.timeProgress && typeof obj.timeProgress === 'object' ? obj.timeProgress : {}) as Record<string, unknown>;
  const rawCountdowns = (obj.countdowns && typeof obj.countdowns === 'object' ? obj.countdowns : {}) as Record<string, unknown>;

  const salaryMode: SalaryMode =
    rawSalary.mode === 'daily' || rawSalary.mode === 'hourly' ? rawSalary.mode : 'monthly';

  const todayYmd = formatLocalYmd(now);
  const storedWaterDate = typeof rawWater.dateYmd === 'string' ? rawWater.dateYmd : todayYmd;
  const waterCount =
    storedWaterDate === todayYmd
      ? Math.trunc(clampNumber(rawWater.count, defaults.water.count, 0, 99))
      : 0;

  return {
    pinnedOrder: normalizeWidgetIdList(obj.pinnedOrder, defaults.pinnedOrder),
    salary: {
      mode: salaryMode,
      amount: clampNumber(rawSalary.amount, defaults.salary.amount, 0, 10000000),
      workdaysPerMonth: clampNumber(rawSalary.workdaysPerMonth, defaults.salary.workdaysPerMonth, 1, 31),
      workStart: normalizeTimeStr(rawSalary.workStart, defaults.salary.workStart),
      workEnd: normalizeTimeStr(rawSalary.workEnd, defaults.salary.workEnd),
      hasLunchBreak:
        typeof rawSalary.hasLunchBreak === 'boolean'
          ? rawSalary.hasLunchBreak
          : defaults.salary.hasLunchBreak,
      lunchStart: normalizeTimeStr(rawSalary.lunchStart, defaults.salary.lunchStart),
      lunchEnd: normalizeTimeStr(rawSalary.lunchEnd, defaults.salary.lunchEnd),
      currencySymbol:
        typeof rawSalary.currencySymbol === 'string' && rawSalary.currencySymbol.trim()
          ? rawSalary.currencySymbol.trim().slice(0, 4)
          : defaults.salary.currencySymbol,
      masked: typeof rawSalary.masked === 'boolean' ? rawSalary.masked : defaults.salary.masked,
      respectHolidays:
        typeof rawSalary.respectHolidays === 'boolean'
          ? rawSalary.respectHolidays
          : defaults.salary.respectHolidays,
      previewWorkday:
        typeof rawSalary.previewWorkday === 'boolean'
          ? rawSalary.previewWorkday
          : defaults.salary.previewWorkday,
    },
    water: {
      dailyGoal: Math.trunc(clampNumber(rawWater.dailyGoal, defaults.water.dailyGoal, 1, 30)),
      cupMl: Math.trunc(clampNumber(rawWater.cupMl, defaults.water.cupMl, 50, 2000)),
      dateYmd: todayYmd,
      count: waterCount,
    },
    timeProgress: {
      showYear:
        typeof rawTime.showYear === 'boolean' ? rawTime.showYear : defaults.timeProgress.showYear,
      showMonth:
        typeof rawTime.showMonth === 'boolean' ? rawTime.showMonth : defaults.timeProgress.showMonth,
      showWeek:
        typeof rawTime.showWeek === 'boolean' ? rawTime.showWeek : defaults.timeProgress.showWeek,
      showDay:
        typeof rawTime.showDay === 'boolean' ? rawTime.showDay : defaults.timeProgress.showDay,
    },
    countdowns: {
      sidebarLimit: Math.trunc(
        clampNumber(rawCountdowns.sidebarLimit, defaults.countdowns.sidebarLimit, 1, 10)
      ),
    },
  };
}

function parseTimeToSeconds(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 3600 + (m || 0) * 60;
}

function formatDurationHMS(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}小时 ${String(m).padStart(2, '0')}分 ${String(s).padStart(2, '0')}秒`;
  }
  return `${m}分 ${String(s).padStart(2, '0')}秒`;
}

export type SalaryStatus = 'holiday' | 'before_work' | 'working' | 'lunch' | 'after_work';

export type SalaryLiveStats = {
  status: SalaryStatus;
  statusLabel: string;
  subLabel: string;
  isNaturalWorkday: boolean;
  holidayName: string | null;
  earnedToday: number;
  dailyPay: number;
  hourlyRate: number;
  perSecondRate: number;
  progressPercent: number;
  effectiveWorkHours: number;
};

export function detectWorkdayInfo(date: Date): { isWorkday: boolean; holidayName: string | null } {
  const holiday = HolidayUtil.getHoliday(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate()
  );
  if (holiday) {
    if (holiday.isWork()) {
      return { isWorkday: true, holidayName: `${holiday.getName()}调休上班` };
    }
    return { isWorkday: false, holidayName: holiday.getName() };
  }
  const day = date.getDay();
  const isWeekend = day === 0 || day === 6;
  return { isWorkday: !isWeekend, holidayName: isWeekend ? '周末' : null };
}

export function calculateSalaryStats(
  config: SalaryWidgetConfig,
  now: Date = new Date()
): SalaryLiveStats {
  const startSec = parseTimeToSeconds(config.workStart);
  const rawEndSec = parseTimeToSeconds(config.workEnd);
  const endSec = rawEndSec > startSec ? rawEndSec : startSec + 8 * 3600;

  let lunchStartSec = parseTimeToSeconds(config.lunchStart);
  let lunchEndSec = parseTimeToSeconds(config.lunchEnd);
  const useLunch =
    config.hasLunchBreak &&
    lunchEndSec > lunchStartSec &&
    lunchStartSec < endSec &&
    lunchEndSec > startSec;

  if (useLunch) {
    lunchStartSec = Math.max(startSec, lunchStartSec);
    lunchEndSec = Math.min(endSec, lunchEndSec);
  }

  const lunchDuration = useLunch ? Math.max(0, lunchEndSec - lunchStartSec) : 0;
  const effectiveWorkSeconds = Math.max(60, endSec - startSec - lunchDuration);
  const effectiveWorkHours = effectiveWorkSeconds / 3600;

  const dailyPay =
    config.mode === 'monthly'
      ? config.amount / Math.max(1, config.workdaysPerMonth)
      : config.mode === 'daily'
      ? config.amount
      : config.amount * effectiveWorkHours;

  const hourlyRate = dailyPay / Math.max(0.01, effectiveWorkHours);
  const perSecondRate = dailyPay / effectiveWorkSeconds;

  const { isWorkday, holidayName } = detectWorkdayInfo(now);

  if (!isWorkday && config.respectHolidays && !config.previewWorkday) {
    return {
      status: 'holiday',
      statusLabel: holidayName === '周末' ? '周末充电中' : `${holidayName}休假中`,
      subLabel: '今天不搬砖，好好放松',
      isNaturalWorkday: false,
      holidayName,
      earnedToday: 0,
      dailyPay,
      hourlyRate,
      perSecondRate,
      progressPercent: 0,
      effectiveWorkHours,
    };
  }

  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

  if (nowSec < startSec) {
    return {
      status: 'before_work',
      statusLabel: '尚未开工',
      subLabel: `距离上班还有 ${formatDurationHMS(startSec - nowSec)}`,
      isNaturalWorkday: isWorkday,
      holidayName,
      earnedToday: 0,
      dailyPay,
      hourlyRate,
      perSecondRate,
      progressPercent: 0,
      effectiveWorkHours,
    };
  }

  if (nowSec >= endSec) {
    return {
      status: 'after_work',
      statusLabel: '今日已下班',
      subLabel: '辛苦啦，今日薪资已全部落袋',
      isNaturalWorkday: isWorkday,
      holidayName,
      earnedToday: dailyPay,
      dailyPay,
      hourlyRate,
      perSecondRate,
      progressPercent: 100,
      effectiveWorkHours,
    };
  }

  if (useLunch && nowSec >= lunchStartSec && nowSec < lunchEndSec) {
    const workedBeforeLunch = Math.max(0, lunchStartSec - startSec);
    const ratio = workedBeforeLunch / effectiveWorkSeconds;
    return {
      status: 'lunch',
      statusLabel: '午休充电中',
      subLabel: `距离下午开工 ${formatDurationHMS(lunchEndSec - nowSec)}`,
      isNaturalWorkday: isWorkday,
      holidayName,
      earnedToday: dailyPay * ratio,
      dailyPay,
      hourlyRate,
      perSecondRate,
      progressPercent: Math.min(100, Math.max(0, ratio * 100)),
      effectiveWorkHours,
    };
  }

  let workedSeconds = nowSec - startSec;
  if (useLunch && nowSec >= lunchEndSec) {
    workedSeconds -= lunchDuration;
  }
  workedSeconds = Math.max(0, Math.min(effectiveWorkSeconds, workedSeconds));
  const ratio = workedSeconds / effectiveWorkSeconds;

  return {
    status: 'working',
    statusLabel: '搬砖创收中',
    subLabel: `距离下班还有 ${formatDurationHMS(endSec - nowSec)}`,
    isNaturalWorkday: isWorkday,
    holidayName,
    earnedToday: dailyPay * ratio,
    dailyPay,
    hourlyRate,
    perSecondRate,
    progressPercent: Math.min(100, Math.max(0, ratio * 100)),
    effectiveWorkHours,
  };
}

export type TimeProgressItem = {
  key: 'year' | 'month' | 'week' | 'day';
  label: string;
  percent: number;
  detail: string;
};

export function calculateTimeProgress(
  config: TimeProgressWidgetConfig,
  now: Date = new Date()
): TimeProgressItem[] {
  const items: TimeProgressItem[] = [];
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();

  if (config.showYear) {
    const startOfYear = new Date(y, 0, 1).getTime();
    const startOfNextYear = new Date(y + 1, 0, 1).getTime();
    const totalMs = startOfNextYear - startOfYear;
    const elapsedMs = now.getTime() - startOfYear;
    const percent = Math.min(100, Math.max(0, (elapsedMs / totalMs) * 100));
    const daysLeft = Math.max(0, Math.ceil((startOfNextYear - now.getTime()) / (24 * 3600 * 1000)) - 1);
    items.push({
      key: 'year',
      label: `${y} 年`,
      percent,
      detail: `余 ${daysLeft} 天`,
    });
  }

  if (config.showMonth) {
    const startOfMonth = new Date(y, m, 1).getTime();
    const startOfNextMonth = new Date(y, m + 1, 1).getTime();
    const totalMs = startOfNextMonth - startOfMonth;
    const elapsedMs = now.getTime() - startOfMonth;
    const percent = Math.min(100, Math.max(0, (elapsedMs / totalMs) * 100));
    const daysLeft = Math.max(0, Math.ceil((startOfNextMonth - now.getTime()) / (24 * 3600 * 1000)) - 1);
    items.push({
      key: 'month',
      label: `${m + 1} 月`,
      percent,
      detail: `余 ${daysLeft} 天`,
    });
  }

  if (config.showWeek) {
    const jsDay = now.getDay();
    const mondayOffset = jsDay === 0 ? 6 : jsDay - 1;
    const startOfWeek = new Date(y, m, d - mondayOffset, 0, 0, 0, 0).getTime();
    const endOfWeek = startOfWeek + 7 * 24 * 3600 * 1000;
    const percent = Math.min(100, Math.max(0, ((now.getTime() - startOfWeek) / (endOfWeek - startOfWeek)) * 100));
    const daysLeft = Math.max(0, 6 - mondayOffset);
    items.push({
      key: 'week',
      label: '本周',
      percent,
      detail: daysLeft === 0 ? '周日' : `余 ${daysLeft} 天`,
    });
  }

  if (config.showDay) {
    const startOfDay = new Date(y, m, d, 0, 0, 0, 0).getTime();
    const totalMs = 24 * 3600 * 1000;
    const percent = Math.min(100, Math.max(0, ((now.getTime() - startOfDay) / totalMs) * 100));
    const hoursLeft = Math.max(0, 23 - now.getHours());
    items.push({
      key: 'day',
      label: '今日',
      percent,
      detail: `余 ${hoursLeft}h`,
    });
  }

  return items;
}
