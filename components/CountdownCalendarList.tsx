'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  buildCountdownRemainingText,
  type CountdownRecord,
} from '@/lib/countdowns';
import { useNow } from '@/hooks/useNow';

type CountdownListItem = CountdownRecord & {
  next_due_at: string | null;
  next_due_text: string;
  remaining_text: string;
};

type CountdownCalendarListProps = {
  items?: CountdownListItem[];
  limit?: number;
  title?: string;
  className?: string;
  embedded?: boolean;
};

export default function CountdownCalendarList({
  items,
  limit = 5,
  title = '倒计时',
  className = '',
  embedded = false,
}: CountdownCalendarListProps) {
  const now = useNow('second');
  const [list, setList] = useState<CountdownListItem[]>([]);
  const [loading, setLoading] = useState(items === undefined);

  useEffect(() => {
    if (items) {
      setList(items.slice(0, limit));
      setLoading(false);
      return;
    }

    let mounted = true;

    const fetchData = async () => {
      try {
        const res = await fetch(`/api/countdowns?activeOnly=1&limit=${limit}`);
        const data = await res.json();
        if (mounted) {
          setList(Array.isArray(data) ? data : []);
        }
      } catch {
        if (mounted) {
          setList([]);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchData();
    const timer = setInterval(fetchData, 30 * 1000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [items, limit]);

  const displayList = useMemo(
    () =>
      list.slice(0, limit).map((item) => ({
        ...item,
        remaining_text: buildCountdownRemainingText(item.next_due_at, item.display_unit, now),
      })),
    [list, limit, now]
  );

  return (
    <section
      className={
        embedded
          ? className
          : `mt-5 pt-4 border-t border-[var(--border-hairline)] ${className}`
      }
    >
      <div className="mb-2 flex items-center justify-between px-0.5">
        <Link
          href="/widgets?tab=countdowns"
          draggable={false}
          className="text-[11.5px] font-semibold text-gray-500 hover:text-gray-900 transition-colors"
        >
          {title}
        </Link>
        <span className="text-[11px] text-gray-400 tabular-nums">{list.length} 项</span>
      </div>

      <div className="space-y-2">
        {loading ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-3.5 text-center text-[12px] text-gray-400">
            加载中...
          </div>
        ) : list.length === 0 ? (
          <Link
            href="/widgets?tab=countdowns"
            draggable={false}
            className="block rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-3.5 text-center text-[12px] text-gray-400 hover:text-gray-700 transition-colors"
          >
            暂无倒计时，点击前往添加
          </Link>
        ) : (
          displayList.map((item) => {
            const rawDue = (item.next_due_text || '').split(' ')[0];
            const currentYearPrefix = `${now.getFullYear()}-`;
            const compactDue = rawDue
              ? rawDue.startsWith(currentYearPrefix)
                ? rawDue.slice(currentYearPrefix.length)
                : rawDue
              : '--';
            return (
              <Link
                key={item.id}
                href="/widgets?tab=countdowns"
                draggable={false}
                className="block rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.025)] hover:border-[var(--border-control)] transition-all"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div
                    className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-gray-900"
                    title={item.name}
                  >
                    {item.name}
                  </div>
                  <span
                    className="shrink-0 text-[10.5px] text-gray-400 tabular-nums"
                    title={item.next_due_text || undefined}
                  >
                    {compactDue}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center">
                  <span className="inline-flex max-w-full truncate rounded-lg bg-[var(--surface-subtle)] px-2 py-0.5 text-[11.5px] font-semibold tabular-nums text-gray-800">
                    {item.remaining_text || '无到期时间'}
                  </span>
                </div>
              </Link>
            );
          })
        )}
      </div>
    </section>
  );
}
