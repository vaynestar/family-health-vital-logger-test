import React, { useState } from 'react';
import { CalendarDays, Settings } from 'lucide-react';
import { formatClock, formatDay, formatWhen, sameDay } from '../lib/formatTime.js';
import { Reading } from './HeroReadingCard.jsx';

const DAYS = 3; // she measures about three times a day

function byDay(records) {
  const days = [];
  for (const record of records) {
    const last = days[days.length - 1];
    if (last && sameDay(last[0].timestamp, record.timestamp)) last.push(record);
    else days.push([record]);
  }
  return days;
}

export default function HistoryList({ records, pendingCount, isSyncing, syncError, onSync, onEditRecord, onOpenCalendar, onOpenSettings }) {
  const [shown, setShown] = useState(DAYS);
  const days = byDay(records);

  return (
    <section>
      <h1 className="text-2xl font-bold">以前的记录</h1>

      {pendingCount > 0 && (
        <div className="mt-4 rounded-2xl bg-plate-tint px-4 py-3">
          <p className="text-lg">手机里都存好了。还有 {pendingCount} 条没传给家人。</p>
          {syncError && <p role="alert" className="mt-1 text-lg font-bold text-rec">{syncError}</p>}
          <button type="button" onClick={onSync} disabled={isSyncing} className="btn btn-plain mt-3">
            {isSyncing ? '正在传' : '现在传给家人'}
          </button>
        </div>
      )}

      {records.length === 0 ? (
        <p className="mt-3 text-lg text-ink-soft">还没有记录。按下面的“记血压”，存好以后就能在这里看到。</p>
      ) : (
        <>
          <button type="button" onClick={onOpenCalendar} className="btn btn-main mt-4">
            <CalendarDays className="h-7 w-7" aria-hidden="true" />
            按日历看
          </button>

          {days.slice(0, shown).map((day) => (
            <section key={day[0].timestamp} aria-label={formatDay(day[0].timestamp)} className="mt-5">
              <h2 className="mb-2 flex items-baseline justify-between gap-2 text-xl font-bold">
                {formatDay(day[0].timestamp)}
                <span className="shrink-0 text-base font-normal text-ink-soft">{day.length} 次</span>
              </h2>
              <ul className="divide-y-2 divide-line rounded-2xl border-2 border-line bg-white">
                {day.map((record) => (
                  <li key={record.id} className="px-4 py-3">
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-ink-soft">{formatClock(record.timestamp)}</span>
                      <button
                        type="button"
                        onClick={() => onEditRecord(record)}
                        aria-label={`改一改${formatWhen(record.timestamp)}的记录`}
                        className="-mr-2 min-h-[3.5rem] min-w-[3.5rem] rounded-xl px-3 text-lg font-bold text-plate underline decoration-2 underline-offset-4"
                      >
                        改一改
                      </button>
                    </div>
                    <Reading record={record} />
                    {record.notes && <p className="mt-2 break-words text-lg">{record.notes}</p>}
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {days.length > shown && (
            <button type="button" onClick={() => setShown(shown + 7)} className="btn btn-plain mt-4">
              再看更早的
            </button>
          )}
        </>
      )}

      <button
        type="button"
        onClick={onOpenSettings}
        className="mx-auto mt-8 flex min-h-[3.5rem] items-center gap-2 px-4 text-lg text-ink-soft"
      >
        <Settings className="h-6 w-6" aria-hidden="true" />
        家人设置
      </button>
    </section>
  );
}
