import React, { useEffect, useRef, useState } from 'react';
import { HeartPulse, List } from 'lucide-react';
import Header from './components/Header.jsx';
import HeroReadingCard from './components/HeroReadingCard.jsx';
import VoiceMicButton from './components/VoiceMicButton.jsx';
import ParseConfirmModal from './components/ParseConfirmModal.jsx';
import ManualEntryModal from './components/ManualEntryModal.jsx';
import SavedScreen from './components/SavedScreen.jsx';
import EditRecordModal from './components/EditRecordModal.jsx';
import MachineGuideModal from './components/MachineGuideModal.jsx';
import CalendarModal from './components/CalendarModal.jsx';
import HistoryList from './components/HistoryList.jsx';
import SettingsModal from './components/SettingsModal.jsx';

import { saveRecord, updateRecord, getAllRecords, getDeletedRecords, deleteRecord, markAsDeleted, markAsSynced } from './lib/db.js';
import { parseSpeechTranscript, localExtractVitals } from './lib/gemini.js';
import { isSpeechSupported, createSpeechRecognizer, joinSpeech } from './lib/speechRecognition.js';
import { stopReading, unlockReading } from './lib/readAloud.js';
import { loadGoogleScripts, initGoogleOAuthClient, appendRecordToSheet, isScriptCurrent, moveRecordToDeletedSheet, sendRecordViaWebhook, getStoredAccessToken } from './lib/googleSheets.js';

const ROUND_GAP_MS = 30 * 60 * 1000; // rounds further apart are separate measurements

const syncTarget = () => ({
  webhookUrl: localStorage.getItem('gdrive_webhook_url'),
  sheetId: localStorage.getItem('gdrive_sheet_id'),
  token: getStoredAccessToken()
});

const hasAllNumbers = (text) => {
  const heard = localExtractVitals(text);
  return Boolean(heard && heard.systolic && heard.diastolic && heard.heart_rate);
};

const dropOldRounds = (rounds) => {
  const last = rounds[rounds.length - 1];
  return last && Date.now() - last.at > ROUND_GAP_MS ? [] : rounds;
};

export default function App() {
  const [records, setRecords] = useState([]);
  const [unsentDeletes, setUnsentDeletes] = useState(0);
  const [tab, setTab] = useState('record');
  const [screen, setScreen] = useState(null); // { name, ...data }
  const [rounds, setRounds] = useState([]); // kept with “再量一次”, not saved yet
  const [draft, setDraft] = useState(null); // just heard, not checked yet

  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [speechError, setSpeechError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');

  const sessionRef = useRef(null); // current listening session
  const syncingRef = useRef(false);
  // A double tap must not save twice, or go back twice and leave the app.
  const savingRef = useRef(false);
  const openRef = useRef(false);
  const closingRef = useRef(false);

  useEffect(() => {
    loadRecords().then(syncPendingRecords);
    connectGoogle();

    // The phone's own back button closes the open screen instead of the app.
    const handlePop = () => {
      openRef.current = false;
      closingRef.current = false;
      setScreen(null);
      setDraft(null);
      setSaveError('');
    };
    const handleVisible = () => {
      if (!document.hidden) setRounds(dropOldRounds);
    };
    window.addEventListener('online', syncPendingRecords);
    document.addEventListener('visibilitychange', handleVisible);
    window.addEventListener('popstate', handlePop);
    return () => {
      window.removeEventListener('online', syncPendingRecords);
      window.removeEventListener('popstate', handlePop);
      document.removeEventListener('visibilitychange', handleVisible);
    };
  }, []);

  const openScreen = (name, data = {}) => {
    cancelListening();
    setSaveError('');
    if (!openRef.current) window.history.pushState({ screen: name }, '');
    openRef.current = true;
    setScreen({ name, ...data });
  };
  const closeScreen = () => {
    if (!openRef.current || closingRef.current) return;
    closingRef.current = true;
    window.history.back();
  };

  // ---- Records and sync -------------------------------------------------

  async function loadRecords() {
    try {
      setRecords(await getAllRecords());
      setUnsentDeletes((await getDeletedRecords()).length);
    } catch (err) {
      console.error('Error loading IndexedDB records:', err);
    }
  }

  // Only families who chose the Google sign-in need Google's scripts.
  function connectGoogle() {
    const clientId = localStorage.getItem('gdrive_client_id');
    if (!clientId) return;
    loadGoogleScripts()
      .then(() => initGoogleOAuthClient(clientId, () => syncPendingRecords(), (err) => console.warn('OAuth error:', err)))
      .catch((err) => console.warn('Google script load issue:', err));
  }

  async function syncPendingRecords() {
    const { webhookUrl, sheetId, token } = syncTarget();
    if (syncingRef.current || (!webhookUrl && !sheetId)) return;

    syncingRef.current = true;
    setIsSyncing(true);
    setSyncError('');
    try {
      let next;
      while ((next = (await getAllRecords()).find((r) => !r.synced) || (await getDeletedRecords())[0])) {
        if (webhookUrl) {
          // The answer to a sent record cannot be seen, so a delete waits for the right script.
          if (next.deletedAt && !(await isScriptCurrent(webhookUrl))) {
            setSyncError(navigator.onLine ? '删掉的记录还在表格里。请家人在“家人设置”里按“检查连接”。' : '没传成功，等有网络再试。');
            return;
          }
          await sendRecordViaWebhook(next, webhookUrl);
        } else if (!token) throw new Error('Google sign-in expired');
        else if (next.deletedAt) await moveRecordToDeletedSheet(sheetId, next, token);
        else await appendRecordToSheet(sheetId, next, token);

        if (next.deletedAt) await deleteRecord(next.id);
        else await markAsSynced(next.id);
      }
    } catch (err) {
      console.warn('Sync pending records error:', err);
      setSyncError(webhookUrl || token ? '没传成功，等有网络再试。' : '没传成功，请家人在“家人设置”里重新登录。');
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
      await loadRecords();
    }
  }

  const handleSaveRecord = async (data) => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const saved = await saveRecord(data);
      setRounds([]);
      setDraft(null);
      setTranscript('');
      setSaveError('');
      setScreen({ name: 'saved', record: saved });
      await loadRecords();
      syncPendingRecords();
      navigator.storage?.persist?.(); // asks the browser not to clear the records
    } catch (err) {
      console.error('Save failed:', err);
      setSaveError('没存上，请再按一次。还是不行，请找家人帮忙。');
    } finally {
      savingRef.current = false;
    }
  };

  const handleSaveEditedRecord = async (record) => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const saved = await updateRecord(record);
      setSaveError('');
      setScreen({ name: 'saved', record: saved });
      await loadRecords();
      syncPendingRecords();
    } catch (err) {
      console.error('Update failed:', err);
      setSaveError('没存上，请再按一次。还是不行，请找家人帮忙。');
    } finally {
      savingRef.current = false;
    }
  };

  const handleDeleteRecord = async (id) => {
    try {
      const { webhookUrl, sheetId } = syncTarget();
      if (webhookUrl || sheetId) await markAsDeleted(id);
      else await deleteRecord(id);
      await loadRecords();
      closeScreen();
      syncPendingRecords();
    } catch (err) {
      console.error('Delete failed:', err);
      setSaveError('没删掉，请再按一次。');
    }
  };

  const handleExportCSV = () => {
    let csv = '\uFEFF测量时间,高压(收缩压),低压(舒张压),心率(脉搏),备注\n';
    records.forEach((r) => {
      const when = new Date(r.timestamp).toLocaleString('zh-CN');
      csv += `"${when}",${r.systolic},${r.diastolic},${r.heart_rate},"${(r.notes || '').replace(/"/g, '""')}"\n`;
    });

    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `长辈血压心率日志_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // ---- Speech -----------------------------------------------------------

  const handleStartListening = () => {
    stopReading(); // or the microphone hears the phone's own voice
    unlockReading();
    setSpeechError('');
    setTranscript('');

    if (!isSpeechSupported()) {
      openScreen('manual', { notice: '这个手机浏览器听不了说话，请在这里按数字填。' });
      return;
    }

    // Stop and end can both fire; only the first one processes the words.
    const session = { text: '', error: '', done: false, stopping: false, restarts: 0 };
    session.finish = () => {
      if (session.done) return;
      session.done = true;
      session.recognizer.abort(); // frees the microphone if the phone never ended it
      setIsListening(false);
      if (session.text.trim()) processTranscript(session.text);
      else setSpeechError(session.error || '没听到声音。请再按一次，大声一点说。');
    };
    const listen = () => {
      const before = session.text;
      session.recognizer = createSpeechRecognizer({
        onStart: () => !session.done && setIsListening(true),
        onResult: ({ transcript: text }) => {
          if (session.done) return;
          session.text = joinSpeech(before, text);
          setTranscript(session.text);
        },
        onError: ({ message }) => {
          session.error = message;
        },
        onEnd: () => {
          if (session.done) return;
          // Phones stop at a short pause. Keep listening while numbers are missing.
          const heardMore = session.text !== before;
          if (session.stopping || session.error || !heardMore || session.restarts >= 4 || hasAllNumbers(session.text)) {
            session.finish();
            return;
          }
          session.restarts += 1;
          listen();
        }
      });

      try {
        session.recognizer.start();
      } catch (err) {
        console.warn('Error starting recognizer:', err);
        session.error = '麦克风没打开，请再按一次。';
        session.finish();
      }
    };
    sessionRef.current = session;
    listen();
  };

  const handleStopListening = () => {
    const session = sessionRef.current;
    if (!session) return;
    session.stopping = true;
    session.recognizer.stop();
    // The last words arrive just after stop(). Some phones never report the end.
    setTimeout(session.finish, 1500);
  };

  function cancelListening() {
    const session = sessionRef.current;
    if (!session || session.done) return;
    session.done = true;
    session.recognizer.abort();
    setIsListening(false);
  }

  const processTranscript = async (text) => {
    setIsProcessing(true);
    let result;
    try {
      result = await parseSpeechTranscript(text, localStorage.getItem('gemini_api_key') || '');
    } catch (err) {
      console.warn('AI parsing failed, using offline parser:', err);
      result = localExtractVitals(text);
    }
    setIsProcessing(false);

    if (result.systolic === null && result.diastolic === null && result.heart_rate === null) {
      setSpeechError(`听到的是“${text}”，里面没有血压数字。请再按一次，念三个数。`);
      return;
    }
    setRounds(dropOldRounds);
    setDraft(result);
    openScreen('confirm');
  };

  // ---- Confirm screen ---------------------------------------------------

  const handleMeasureAgain = (values) => {
    if (closingRef.current) return;
    const round = { ...values, at: Date.now() };
    setRounds((prev) => [...(draft ? prev : prev.slice(0, -1)), round]);
    closeScreen();
  };

  const confirmRounds = draft ? [...rounds, draft] : rounds;

  const leaveTo = (next) => {
    cancelListening();
    setSpeechError('');
    setTab(next);
    window.scrollTo(0, 0);
  };

  const pendingCount = syncTarget().webhookUrl || syncTarget().sheetId ? records.filter((r) => !r.synced).length + unsentDeletes : 0;

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-xl flex-col">
      <Header onOpenGuide={() => openScreen('guide')} />

      <main className="flex-1 px-4 pb-28 pt-1">
        {tab === 'record' ? (
          <>
            <VoiceMicButton
              isListening={isListening}
              isProcessing={isProcessing}
              transcript={transcript}
              errorMsg={speechError}
              roundNumber={rounds.length + 1}
              onStartListening={handleStartListening}
              onStopListening={handleStopListening}
              onOpenManualEntry={() => openScreen('manual')}
              onFinishRounds={() => openScreen('confirm')}
            />
            {!isListening && !isProcessing && <HeroReadingCard latestRecord={records[0]} />}
          </>
        ) : (
          <HistoryList
            records={records}
            pendingCount={pendingCount}
            isSyncing={isSyncing}
            syncError={syncError}
            onSync={syncPendingRecords}
            onEditRecord={(record) => openScreen('edit', { record })}
            onOpenCalendar={() => openScreen('calendar')}
            onOpenSettings={() => openScreen('settings')}
          />
        )}
      </main>

      <nav aria-label="主菜单" className="fixed inset-x-0 bottom-0 z-10 border-t-2 border-line bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-xl grid-cols-2 gap-2 p-2">
          <TabButton icon={HeartPulse} label="记血压" active={tab === 'record'} onClick={() => leaveTo('record')} />
          <TabButton icon={List} label="看记录" active={tab === 'history'} onClick={() => leaveTo('history')} />
        </div>
      </nav>

      {screen?.name === 'confirm' && confirmRounds.length > 0 && (
        <ParseConfirmModal
          rounds={confirmRounds}
          saveError={saveError}
          onSave={handleSaveRecord}
          onBack={closeScreen}
          onMeasureAgain={handleMeasureAgain}
        />
      )}
      {screen?.name === 'manual' && (
        <ManualEntryModal notice={screen.notice} saveError={saveError} onBack={closeScreen} onSave={handleSaveRecord} />
      )}
      {screen?.name === 'saved' && <SavedScreen record={screen.record} onDone={closeScreen} />}
      {screen?.name === 'edit' && (
        <EditRecordModal
          record={screen.record}
          saveError={saveError}
          onBack={closeScreen}
          onSave={handleSaveEditedRecord}
          onDelete={handleDeleteRecord}
        />
      )}
      {screen?.name === 'guide' && <MachineGuideModal onBack={closeScreen} />}
      {screen?.name === 'calendar' && <CalendarModal records={records} onBack={closeScreen} />}
      {screen?.name === 'settings' && (
        <SettingsModal
          hasRecords={records.length > 0}
          onExportCSV={handleExportCSV}
          onBack={closeScreen}
          onSaved={() => {
            connectGoogle();
            syncPendingRecords();
          }}
        />
      )}
    </div>
  );
}

function TabButton({ icon: Icon, label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-[3.75rem] items-center justify-center gap-2 rounded-xl text-xl font-bold ${
        active ? 'bg-plate-tint text-plate' : 'text-ink-soft'
      }`}
    >
      <Icon className="h-7 w-7" strokeWidth={2.25} aria-hidden="true" />
      {label}
    </button>
  );
}
