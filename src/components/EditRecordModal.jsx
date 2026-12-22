import React, { useEffect, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { formatToDatetimeLocal } from '../lib/dateParser.js';
import WhenField, { FUTURE, isFuture } from './WhenField.jsx';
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
  const [timeProblem, setTimeProblem] = useState('');
  const [askDelete, setAskDelete] = useState(false);

  useEffect(() => setTimeProblem(''), [when]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const found = checkVitals(values);
    setProblems(found);
    if (Object.keys(found).length) return focusFirstProblem(found);
    if (isFuture(when)) {
      setTimeProblem(FUTURE);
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

        <WhenField value={when} onChange={setWhen} problem={timeProblem} />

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
