import React, { useEffect, useState } from 'react';
import { Check, Mic, Square, Trash2 } from 'lucide-react';
import { formatToDatetimeLocal, parseSpokenDate } from '../lib/dateParser.js';
import { formatWhen } from '../lib/formatTime.js';
import { useDictation } from '../lib/useDictation.js';
import { checkVitals, focusFirstProblem, NotesField, Screen, VitalsFields } from './ui.jsx';

export default function EditRecordModal({ record, saveError, onBack, onSave, onDelete }) {
  const [values, setValues] = useState({
    systolic: record.systolic,
    diastolic: record.diastolic,
    heart_rate: record.heart_rate
  });
  const [problems, setProblems] = useState({});
  const [notes, setNotes] = useState(record.notes || '');
  const [when, setWhen] = useState(formatToDatetimeLocal(new Date(record.timestamp)));
  const [heardDate, setHeardDate] = useState('');
  const [timeProblem, setTimeProblem] = useState('');
  const [askDelete, setAskDelete] = useState(false);

  useEffect(() => setTimeProblem(''), [when]);

  const dateVoice = useDictation((text) => {
    setHeardDate(text);
    const parsed = parseSpokenDate(text, new Date(when || Date.now()));
    if (!Number.isNaN(parsed.getTime())) setWhen(formatToDatetimeLocal(parsed));
  });

  const setDaysAgo = (days) => {
    const time = new Date(when || Date.now());
    const day = new Date();
    day.setDate(day.getDate() - days);
    day.setHours(time.getHours(), time.getMinutes());
    setWhen(formatToDatetimeLocal(day));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const found = checkVitals(values);
    setProblems(found);
    if (Object.keys(found).length) return focusFirstProblem(found);
    if (when && new Date(when) > new Date()) {
      setTimeProblem('这个时间还没到，请再选一次');
      document.getElementById('when').focus();
      return;
    }
    onSave({
      ...record,
      systolic: Number(values.systolic),
      diastolic: Number(values.diastolic),
      heart_rate: Number(values.heart_rate),
      notes: notes.trim(),
      timestamp: when ? new Date(when).toISOString() : record.timestamp
    });
  };

  return (
    <Screen
      title="改这条记录"
      onBack={onBack}
      footer={
        <>
          {saveError && <p role="alert" className="text-lg font-bold text-rec">{saveError}</p>}
          <button type="submit" form="edit-form" className="btn btn-main">
            <Check className="h-7 w-7" strokeWidth={3} aria-hidden="true" />
            改好了，存起来
          </button>
        </>
      }
    >
      <form id="edit-form" noValidate onSubmit={handleSubmit} className="space-y-7">
        <VitalsFields
          values={values}
          problems={problems}
          onChange={(key, value) => {
            setValues((v) => ({ ...v, [key]: value }));
            setProblems((p) => ({ ...p, [key]: undefined }));
          }}
        />

        <section>
          <h2 className="text-lg font-bold">什么时候量的？</h2>
          <p aria-live="polite" className="mb-3 text-xl font-bold text-plate">{when ? formatWhen(when) : '请选时间'}</p>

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
          <input id="when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} aria-describedby={timeProblem ? 'when-problem' : undefined} className="field" />
          {timeProblem && <p id="when-problem" role="alert" className="mt-2 text-lg font-bold text-rec">{timeProblem}</p>}
        </section>

        <NotesField value={notes} onChange={setNotes} />
      </form>

      <div className="mt-8 border-t-2 border-line pt-5">
        {askDelete ? (
          <div role="alert">
            <p className="mb-3 text-xl font-bold">真的要删掉吗？删了就找不回来了。</p>
            <div className="space-y-3">
              <button type="button" onClick={() => setAskDelete(false)} className="btn btn-plain">不删，留着</button>
              <button type="button" onClick={() => onDelete(record.id)} className="btn btn-danger">删掉</button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAskDelete(true)}
            className="flex min-h-[3.5rem] items-center gap-2 text-lg font-bold text-rec"
          >
            <Trash2 className="h-6 w-6" aria-hidden="true" />
            删掉这条记录
          </button>
        )}
      </div>
    </Screen>
  );
}
