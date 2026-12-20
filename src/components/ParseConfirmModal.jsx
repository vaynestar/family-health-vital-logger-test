import React, { useEffect, useState } from 'react';
import { Check, Volume2 } from 'lucide-react';
import { getBPCategory } from '../lib/bpCategory.js';
import { canReadAloud, readAloud, stopReading } from '../lib/readAloud.js';
import { checkVitals, focusFirstProblem, LevelTag, NotesField, Screen, VITALS, VitalsFields } from './ui.jsx';

const pick = (r) => ({ systolic: r.systolic ?? '', diastolic: r.diastolic ?? '', heart_rate: r.heart_rate ?? '' });

/** What the phone says: the numbers and note it has, then what to do next. */
function spokenCheck(values, notes) {
  const problems = checkVitals(values);
  const numbers = VITALS.filter(({ key }) => values[key] !== '').map(({ key, name }) => `${name}${values[key]}`);
  const missing = VITALS.filter(({ key }) => values[key] === '').map(({ name }) => name);
  const wrong = VITALS.filter(({ key }) => values[key] !== '' && problems[key]).map(({ key }) => problems[key]);

  let next = '对吗？';
  if (missing.length) next = `没听清${missing.join('和')}，请填上。`;
  else if (wrong.length) next = `${wrong[0]}。`;
  const note = notes?.trim() ? `补充：${notes.trim()}。` : '';
  return `${numbers.join('，')}。${note}${next}`;
}

/** `rounds` holds every reading of this sitting; the last one is the newest. */
export default function ParseConfirmModal({ rounds, saveError, onSave, onBack, onSayAgain, onMeasureAgain }) {
  const newest = rounds[rounds.length - 1];
  const [selected, setSelected] = useState(rounds.length - 1);
  const [values, setValues] = useState(() => pick(newest));
  const [notes, setNotes] = useState(newest.notes || '');
  const [problems, setProblems] = useState(() =>
    Object.fromEntries(
      VITALS.filter(({ key }) => newest[key] === null).map(({ key, name }) => [key, `没听清${name}，请填上`])
    )
  );

  useEffect(() => {
    readAloud(spokenCheck(pick(newest), newest.notes));
    return stopReading;
  }, []);

  const canAverage = rounds.length > 1 && rounds.every((r) => Object.keys(checkVitals(pick(r))).length === 0);

  const choose = (index) => {
    setSelected(index);
    setProblems({});
    let next;
    let nextNotes;
    if (index === 'average') {
      const mean = (key) => Math.round(rounds.reduce((sum, r) => sum + Number(r[key]), 0) / rounds.length);
      next = { systolic: mean('systolic'), diastolic: mean('diastolic'), heart_rate: mean('heart_rate') };
      const said = new Set(rounds.map((r) => r.notes).filter(Boolean));
      nextNotes = [`${rounds.length}次测量的平均值`, ...said].join('，');
    } else {
      next = pick(rounds[index]);
      nextNotes = rounds[index].notes || '';
    }
    setValues(next);
    setNotes(nextNotes);
    readAloud(spokenCheck(next, nextNotes));
  };

  const ifValid = (action) => () => {
    const found = checkVitals(values);
    setProblems(found);
    if (Object.keys(found).length) return focusFirstProblem(found);
    action({
      systolic: Number(values.systolic),
      diastolic: Number(values.diastolic),
      heart_rate: Number(values.heart_rate),
      notes: notes.trim()
    });
  };

  const complete = Object.keys(checkVitals(values)).length === 0;

  return (
    <Screen
      title="看看对不对"
      onBack={onBack}
      footer={
        <>
          {saveError && <p role="alert" className="text-lg font-bold text-rec">{saveError}</p>}
          <button
            type="button"
            onClick={ifValid((v) => onSave({ ...v, timestamp: new Date().toISOString() }))}
            className="btn btn-main min-h-[4.5rem] text-2xl"
          >
            <Check className="h-8 w-8" strokeWidth={3} aria-hidden="true" />
            对，存起来
          </button>
          <button type="button" onClick={onSayAgain} className="btn btn-plain">不对，重新说</button>
        </>
      }
    >
      {rounds.length > 1 && (
        <div className="mb-4">
          <p className="mb-2 text-lg font-bold">量了 {rounds.length} 次，存哪个？</p>
          <div className="flex flex-wrap gap-2">
            {[...rounds.keys(), ...(canAverage ? ['average'] : [])].map((index) => (
              <button
                key={index}
                type="button"
                aria-pressed={selected === index}
                onClick={() => choose(index)}
                className={`min-h-[3.5rem] rounded-xl border-2 border-plate px-4 text-lg font-bold ${
                  selected === index ? 'bg-plate text-white' : 'bg-white text-plate'
                }`}
              >
                {index === 'average' ? '平均数' : `第${index + 1}次`}
              </button>
            ))}
          </div>
        </div>
      )}

      {canReadAloud() && (
        <button type="button" onClick={() => readAloud(spokenCheck(values, notes))} className="btn btn-plain mb-4">
          <Volume2 className="h-7 w-7" strokeWidth={2.25} aria-hidden="true" />
          念给我听
        </button>
      )}

      <VitalsFields
        values={values}
        problems={problems}
        onChange={(key, value) => {
          stopReading(); // the number being read has just changed
          setValues((v) => ({ ...v, [key]: value }));
          setProblems((p) => ({ ...p, [key]: undefined }));
        }}
      />

      {complete && (
        <p className="mt-4 flex items-center gap-3 text-xl font-bold">
          这次血压 <LevelTag category={getBPCategory(values.systolic, values.diastolic)} className="text-xl" />
        </p>
      )}

      <div className="mt-5">
        <NotesField value={notes} onChange={setNotes} />
      </div>

      {selected === rounds.length - 1 && (
        <button
          type="button"
          onClick={ifValid(onMeasureAgain)}
          className="mt-5 min-h-[3.5rem] text-lg font-bold text-plate underline decoration-2 underline-offset-4"
        >
          先不存，再量一次
        </button>
      )}
    </Screen>
  );
}
