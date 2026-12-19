'use client';

import { useState, useMemo } from 'react';
import { Search, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Solar, Lunar, HolidayUtil } from 'lunar-typescript';
import { useNow } from '@/hooks/useNow';
import { useResizablePane } from '@/hooks/useResizablePane';
import RightSidebarWidgets from '@/components/RightSidebarWidgets';

const RIGHT_SIDEBAR_WIDTH_KEY = 'focusflow-right-sidebar-width';

export default function RightSidebar({
  searchQuery = '',
  onSearch,
  selectedDate,
  onSelectDate,
  highlightedDates,
  modeLabel,
}: {
  searchQuery?: string;
  onSearch?: (q: string) => void;
  selectedDate?: Date | null;
  onSelectDate?: (d: Date | null) => void;
  /** 实时同步有任务的日期集合（Date.prototype.toDateString()） */
  highlightedDates?: Set<string>;
  /** 当处于「已完成」按完成日查看模式时，提示当前日历筛选语义 */
  modeLabel?: string;
}) {
  const now = useNow();
  const { width, isResizing, handlePointerDown, resetWidth } = useResizablePane({
    storageKey: RIGHT_SIDEBAR_WIDTH_KEY,
    defaultWidth: 280,
    minWidth: 240,
    maxWidth: 440,
    direction: 'left',
  });
  const [manualCalendarDate, setManualCalendarDate] = useState<Date | null>(null);
  const calendarDate = useMemo(
    () => manualCalendarDate ?? new Date(now.getFullYear(), now.getMonth(), 1),
    [manualCalendarDate, now]
  );

  const datesWithDots = highlightedDates ?? new Set<string>();
  const days = ['一', '二', '三', '四', '五', '六', '日'];

  const calendarCells = useMemo(() => {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const jsFirstDay = new Date(year, month, 1).getDay();
    const firstDay = jsFirstDay === 0 ? 6 : jsFirstDay - 1;

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells: { date: number; month: 'prev' | 'current' | 'next'; fullDate: Date }[] = [];

    for (let i = firstDay - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      cells.push({ date: d, month: 'prev', fullDate: new Date(year, month - 1, d) });
    }
    for (let i = 1; i <= daysInMonth; i++) {
      cells.push({ date: i, month: 'current', fullDate: new Date(year, month, i) });
    }
    let next = 1;
    while (cells.length < 42) {
      cells.push({ date: next++, month: 'next', fullDate: new Date(year, month + 1, next - 1) });
    }

    return cells;
  }, [calendarDate]);

  const prevMonth = () =>
    setManualCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1));
  const nextMonth = () =>
    setManualCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1));

  const monthLabel = `${calendarDate.getFullYear()}年${calendarDate.getMonth() + 1}月`;

  return (
    <div style={{ width }} className="relative shrink-0 h-full flex">
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="调整右侧栏宽度"
        title="拖拽调整宽度，双击恢复默认"
        onPointerDown={handlePointerDown}
        onDoubleClick={resetWidth}
        className="group/resize absolute left-0 top-0 bottom-0 w-[6px] -translate-x-1/2 z-20 cursor-col-resize flex items-center justify-center"
      >
        <span
          className={`h-full w-[2px] rounded-full transition-colors ${
            isResizing
              ? 'bg-gray-400/80'
              : 'bg-transparent group-hover/resize:bg-gray-300/80'
          }`}
        />
      </div>

      <aside className="flex-1 min-w-0 border-l border-[var(--border-hairline)] bg-[var(--surface-inspector)] flex flex-col h-full p-4 overflow-y-auto">
      {/* 苹果风内嵌柔和搜索框 */}
      <div className="relative mb-5">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
        <input
          type="text"
          placeholder="搜索任务或标签..."
          value={searchQuery}
          onChange={(e) => onSearch?.(e.target.value)}
          className="apple-input h-8.5 pl-8.5 pr-7 text-[12.5px]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearch?.('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-gray-400 hover:text-gray-700"
            aria-label="清除搜索"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* 月历 Header */}
      <div className="flex items-center justify-between mb-3 px-0.5">
        <div>
          <h2 className="text-[13.5px] font-semibold tracking-[-0.01em] text-gray-900 tabular-nums">
            {monthLabel}
          </h2>
          {modeLabel && (
            <p className="text-[10.5px] text-emerald-600 mt-0.5">{modeLabel}</p>
          )}
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={prevMonth}
            className="flex h-6.5 w-6.5 items-center justify-center text-gray-400 hover:text-gray-900 hover:bg-[var(--surface-subtle)] rounded-lg transition-colors"
            aria-label="上个月"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setManualCalendarDate(null)}
            className="px-2 py-1 text-[11px] font-medium text-gray-500 hover:text-gray-900 hover:bg-[var(--surface-subtle)] rounded-lg transition-colors"
          >
            今天
          </button>
          <button
            type="button"
            onClick={nextMonth}
            className="flex h-6.5 w-6.5 items-center justify-center text-gray-400 hover:text-gray-900 hover:bg-[var(--surface-subtle)] rounded-lg transition-colors"
            aria-label="下个月"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 清晰无缩放模糊的月历网格 */}
      <div className="grid grid-cols-7 gap-y-1 gap-x-0.5 text-center">
        {days.map((day) => (
          <div key={day} className="text-[11px] text-gray-400 font-medium pb-1.5">
            {day}
          </div>
        ))}
        {calendarCells.map((cell, i) => {
          const isToday = cell.fullDate.toDateString() === now.toDateString();
          const isCurrentMonth = cell.month === 'current';
          const hasTask = datesWithDots.has(cell.fullDate.toDateString()) && isCurrentMonth;

          const solar = Solar.fromYmd(
            cell.fullDate.getFullYear(),
            cell.fullDate.getMonth() + 1,
            cell.fullDate.getDate()
          );
          const lunar = Lunar.fromSolar(solar);
          const holiday = HolidayUtil.getHoliday(solar.getYear(), solar.getMonth(), solar.getDay());

          let lunarText = lunar.getDayInChinese();
          let lunarColor = isCurrentMonth ? 'text-gray-400' : 'text-gray-300/60';

          const jieQi = lunar.getJieQi();
          const festivals = [...solar.getFestivals(), ...lunar.getFestivals()];
          const mainFestival = festivals[0];

          if (mainFestival) {
            lunarText = mainFestival.length > 3 ? mainFestival.substring(0, 3) : mainFestival;
            lunarColor = isCurrentMonth ? 'text-blue-500' : 'text-blue-300/60';
          } else if (jieQi) {
            lunarText = jieQi;
            lunarColor = isCurrentMonth ? 'text-emerald-600' : 'text-emerald-300/60';
          } else if (lunar.getDay() === 1) {
            lunarText = lunar.getMonthInChinese() + '月';
          }

          const isSelected = selectedDate
            ? selectedDate.toDateString() === cell.fullDate.toDateString()
            : false;

          return (
            <button
              type="button"
              key={i}
              onClick={() => {
                if (isCurrentMonth && onSelectDate) {
                  onSelectDate(isSelected ? null : cell.fullDate);
                }
              }}
              className={`flex flex-col items-center justify-start h-[44px] w-full relative pt-1 rounded-xl transition-all ${
                isCurrentMonth
                  ? 'cursor-pointer hover:bg-[var(--surface-elevated)]'
                  : 'cursor-default'
              } ${
                isSelected
                  ? 'bg-[var(--surface-elevated)] ring-1 ring-[var(--border-control)] shadow-[0_1px_3px_rgba(15,23,42,0.06)]'
                  : ''
              }`}
            >
              <span
                className={`flex items-center justify-center w-[22px] h-[22px] rounded-full text-[12px] tabular-nums leading-none ${
                  isToday
                    ? 'bg-gray-900 text-white font-semibold'
                    : isSelected
                    ? 'text-gray-900 font-semibold'
                    : isCurrentMonth
                    ? 'text-gray-800 font-medium'
                    : 'text-gray-300'
                }`}
              >
                {cell.date}
              </span>

              <span className={`text-[9.5px] mt-[2px] leading-none truncate max-w-full px-0.5 ${lunarColor}`}>
                {lunarText}
              </span>

              {holiday && isCurrentMonth && (
                <span
                  className={`absolute top-0.5 right-0.5 text-[8.5px] font-semibold leading-none ${
                    holiday.isWork() ? 'text-gray-400' : 'text-red-500'
                  }`}
                >
                  {holiday.isWork() ? '班' : '休'}
                </span>
              )}

              {hasTask && (
                <span
                  className={`absolute bottom-[2px] w-1 h-1 rounded-full ${
                    modeLabel
                      ? 'bg-emerald-500'
                      : isToday
                      ? 'bg-gray-900'
                      : 'bg-gray-400'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      <RightSidebarWidgets />
    </aside>
    </div>
  );
}
