import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { checkVitals, focusFirstProblem, NotesField, Screen, VitalsFields } from './ui.jsx';

export default function ManualEntryModal({ notice, saveError, onBack, onSave }) {
  const [values, setValues] = useState({ systolic: '', diastolic: '', heart_rate: '' });
  const [notes, setNotes] = useState('');
  const [problems, setProblems] = useState({});

  const handleSubmit = (e) => {
    e.preventDefault();
    const found = checkVitals(values);
    setProblems(found);
    if (Object.keys(found).length) return focusFirstProblem(found);
    onSave({
      systolic: Number(values.systolic),
      diastolic: Number(values.diastolic),
      heart_rate: Number(values.heart_rate),
      notes: notes.trim(),
      timestamp: new Date().toISOString()
    });
  };

  return (
    <Screen
      title="按数字填"
      onBack={onBack}
      footer={
        <>
          {saveError && <p role="alert" className="text-lg font-bold text-rec">{saveError}</p>}
          <button type="submit" form="manual-form" className="btn btn-main min-h-[4.5rem] text-2xl">
            <Check className="h-8 w-8" strokeWidth={3} aria-hidden="true" />
            填好，存起来
          </button>
        </>
      }
    >
      {notice && <p className="mb-4 rounded-2xl bg-plate-tint px-4 py-3 text-lg">{notice}</p>}
      <p className="mb-3 text-lg">看着血压计，从上往下填。按一下白框就能打数字：</p>
      <form id="manual-form" noValidate onSubmit={handleSubmit} className="space-y-5">
        <VitalsFields
          values={values}
          problems={problems}
          onChange={(key, value) => {
            setValues((v) => ({ ...v, [key]: value }));
            setProblems((p) => ({ ...p, [key]: undefined }));
          }}
        />
        <NotesField value={notes} onChange={setNotes} />
      </form>
    </Screen>
  );
}
