import React, { useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { formatToDatetimeLocal, parseSpokenDate } from '../lib/dateParser.js';
import { formatWhen } from '../lib/formatTime.js';
import { useDictation } from '../lib/useDictation.js';

/** When a reading was taken: quick day buttons, voice ("昨天晚上8点"), or the phone's own picker. */
export default function WhenField({ value, onChange, problem }) {
  const [heardDate, setHeardDate] = useState('');

  const dateVoice = useDictation((text) => {
    setHeardDate(text);
    const parsed = parseSpokenDate(text, new Date(value || Date.now()));
    if (!Number.isNaN(parsed.getTime())) onChange(formatToDatetimeLocal(parsed));
  });

  const setDaysAgo = (days) => {
    const time = new Date(value || Date.now());
    const day = new Date();
    day.setDate(day.getDate() - days);
    day.setHours(time.getHours(), time.getMinutes());
    onChange(formatToDatetimeLocal(day));
  };

  return (
    <section>
      <h2 className="text-lg font-bold">什么时候量的？</h2>
      <p aria-live="polite" className="mb-3 text-xl font-bold text-plate">{value ? formatWhen(value) : '请选时间'}</p>

      <div className="grid grid-cols-3 gap-2">
        {['今天', '昨天', '前天'].map((name, days) => (
          <button
            key={name}
            type="button"
            onClick={() => setDaysAgo(days)}
            className="min-h-[3.5rem] rounded-xl bg-plate-tint text-lg font-bold text-plate active:bg-line"
          >
            {name}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={dateVoice.toggle}
        aria-pressed={dateVoice.listening}
        className={`btn mt-3 ${dateVoice.listening ? 'btn-danger' : 'btn-plain'}`}
      >
        {dateVoice.listening ? (
          <Square className="h-6 w-6 fill-current" aria-hidden="true" />
        ) : (
          <Mic className="h-7 w-7" aria-hidden="true" />
        )}
        {dateVoice.listening ? '说完了，按这里' : '用说的改时间'}
      </button>
      <p aria-live="polite" className="mt-2 text-base text-ink-soft">
        {heardDate ? `听到：${heardDate}` : '比如说：“昨天早上8点”'}
      </p>
      {dateVoice.error && <p role="alert" className="mt-1 text-base font-bold text-rec">{dateVoice.error}</p>}

      <label htmlFor="when" className="mb-2 mt-4 block text-lg">或者自己选日期和时间</label>
      <input
        id="when"
        type="datetime-local"
        value={value}
        max={formatToDatetimeLocal(new Date())}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={problem ? 'when-problem' : undefined}
        className="field"
      />
      {problem && <p id="when-problem" role="alert" className="mt-2 text-lg font-bold text-rec">{problem}</p>}
    </section>
  );
}

export const FUTURE = '这个时间还没到，请再选一次';
export const isFuture = (value) => Boolean(value) && new Date(value) > new Date();
