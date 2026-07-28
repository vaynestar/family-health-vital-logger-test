import React, { useState, useEffect } from 'react';
import { getBPCategory } from '../lib/bpCategory.js';
import { Check, X, Plus, Minus, Heart, Activity, FileText, Calendar, Clock, Mic, Volume2, Sparkles, MessageSquare } from 'lucide-react';
import { formatToDatetimeLocal, parseSpokenDate } from '../lib/dateParser.js';
import { isSpeechSupported, createSpeechRecognizer } from '../lib/speechRecognition.js';

export default function EditRecordModal({
  record,
  isOpen,
  onClose,
  onSave
}) {
  const [systolic, setSystolic] = useState(120);
  const [diastolic, setDiastolic] = useState(80);
  const [heartRate, setHeartRate] = useState(72);
  const [notes, setNotes] = useState('');
  const [datetimeStr, setDatetimeStr] = useState('');
  
  // Voice editing date state
  const [isListeningDate, setIsListeningDate] = useState(false);
  const [dateTranscript, setDateTranscript] = useState('');

  // Voice editing notes state
  const [isListeningNotes, setIsListeningNotes] = useState(false);

  useEffect(() => {
    if (record && isOpen) {
      setSystolic(Number(record.systolic) || 120);
      setDiastolic(Number(record.diastolic) || 80);
      setHeartRate(Number(record.heart_rate) || 72);
      setNotes(record.notes || '');

      const d = record.timestamp ? new Date(record.timestamp) : new Date();
      setDatetimeStr(formatToDatetimeLocal(d));
    }
  }, [record, isOpen]);

  if (!isOpen || !record) return null;

  const category = getBPCategory(systolic, diastolic);

  // Quick Date Presets
  const setPresetDay = (daysOffset) => {
    const d = datetimeStr ? new Date(datetimeStr) : new Date();
    const target = new Date();
    target.setDate(target.getDate() - daysOffset);
    target.setHours(d.getHours(), d.getMinutes());
    setDatetimeStr(formatToDatetimeLocal(target));
  };

  // Voice Date Handler
  const handleVoiceEditDate = () => {
    if (!isSpeechSupported()) {
      alert('当前浏览器不支持语音识别');
      return;
    }

    if (isListeningDate) {
      setIsListeningDate(false);
      return;
    }

    setDateTranscript('');
    const recognizer = createSpeechRecognizer({
      onStart: () => setIsListeningDate(true),
      onResult: ({ transcript }) => {
        setDateTranscript(transcript);
        const parsedDate = parseSpokenDate(transcript, new Date(datetimeStr || Date.now()));
        setDatetimeStr(formatToDatetimeLocal(parsedDate));
      },
      onError: () => setIsListeningDate(false),
      onEnd: () => setIsListeningDate(false)
    });

    if (recognizer) {
      try {
        recognizer.start();
      } catch (e) {
        setIsListeningDate(false);
      }
    }
  };

  // Voice Notes Handler
  const handleVoiceNotes = () => {
    if (!isSpeechSupported()) {
      alert('当前浏览器不支持语音识别');
      return;
    }

    if (isListeningNotes) {
      setIsListeningNotes(false);
      return;
    }

    const recognizer = createSpeechRecognizer({
      onStart: () => setIsListeningNotes(true),
      onResult: ({ transcript }) => {
        setNotes(transcript);
      },
      onError: () => setIsListeningNotes(false),
      onEnd: () => setIsListeningNotes(false)
    });

    if (recognizer) {
      try {
        recognizer.start();
      } catch (e) {
        setIsListeningNotes(false);
      }
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    const finalDate = datetimeStr ? new Date(datetimeStr).toISOString() : record.timestamp;

    onSave({
      ...record,
      systolic: Number(systolic),
      diastolic: Number(diastolic),
      heart_rate: Number(heartRate),
      notes: notes.trim(),
      timestamp: finalDate
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border-2 border-slate-700 rounded-3xl p-4 sm:p-6 max-w-md w-full shadow-2xl animate-in fade-in zoom-in duration-150 my-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <h3 className="text-xl font-black text-white flex items-center gap-2">
            ✏️ 修改测量记录与日期
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-3 space-y-3">

          {/* Prominent Senior-Friendly Voice & Date Section */}
          <div className="bg-slate-950 border-2 border-sky-500/50 rounded-2xl p-3.5 space-y-3 shadow-lg">
            
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-sky-400" />
                <span>修改测量日期时间</span>
              </label>
              <span className="text-[10px] text-slate-400 font-bold bg-slate-900 px-2 py-0.5 rounded-full border border-slate-800">
                支持语音/选择
              </span>
            </div>

            {/* Highly Visible Prominent Voice Change Button */}
            <button
              type="button"
              onClick={handleVoiceEditDate}
              className={`w-full py-3 px-4 rounded-2xl border-2 flex items-center justify-center gap-2.5 transition-all shadow-lg active:scale-95 ${
                isListeningDate
                  ? 'bg-rose-600 border-rose-400 text-white animate-pulse shadow-rose-950/80'
                  : 'bg-gradient-to-r from-sky-600 via-sky-500 to-teal-500 hover:from-sky-500 hover:to-teal-400 border-sky-300/40 text-white shadow-sky-950/80 font-black'
              }`}
            >
              {isListeningDate ? (
                <>
                  <Volume2 className="w-6 h-6 text-white animate-bounce shrink-0" />
                  <span className="text-base font-extrabold tracking-wide">正在倾听... 请说修改日期</span>
                </>
              ) : (
                <>
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                    <Mic className="w-5 h-5 text-white drop-shadow" />
                  </div>
                  <span className="text-base sm:text-lg font-black tracking-wide">
                    🎙️ 点击按键：用语音改日期
                  </span>
                </>
              )}
            </button>

            {/* Live Speech Recognition Feedback */}
            {dateTranscript && (
              <div className="text-xs text-amber-300 font-bold bg-slate-900/90 p-2.5 rounded-xl border border-amber-500/40 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-amber-400 shrink-0" />
                <span>已识别人声：“{dateTranscript}”</span>
              </div>
            )}

            {/* Quick Speech Examples Helper Tags */}
            <div className="text-[11px] text-slate-400 font-semibold space-y-1">
              <div className="flex items-center gap-1 text-slate-400">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>口述示范：直接说出以下任意词汇即可自动更新</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-emerald-300 font-bold text-[11px]">“昨天”</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-sky-300 font-bold text-[11px]">“前天”</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-amber-300 font-bold text-[11px]">“7月20日 15点”</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-rose-300 font-bold text-[11px]">“3天前”</span>
              </div>
            </div>

            {/* Manual Datetime Input Divider */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400 font-bold">
                <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-slate-400" /> 或下拉直接选择精准时间：</span>
              </div>

              {/* Datetime Input */}
              <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2">
                <Calendar className="w-4 h-4 text-sky-400 shrink-0" />
                <input
                  type="datetime-local"
                  value={datetimeStr}
                  onChange={e => setDatetimeStr(e.target.value)}
                  className="w-full bg-transparent text-white font-black text-sm focus:outline-none [color-scheme:dark]"
                />
              </div>

              {/* Quick Date Presets */}
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className="text-[11px] text-slate-500 font-bold">快捷按钮：</span>
                <button
                  type="button"
                  onClick={() => setPresetDay(0)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-xs border border-slate-800 active:scale-95"
                >
                  📅 今天
                </button>
                <button
                  type="button"
                  onClick={() => setPresetDay(1)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-xs border border-slate-800 active:scale-95"
                >
                  ⏪ 昨天
                </button>
                <button
                  type="button"
                  onClick={() => setPresetDay(2)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-xs border border-slate-800 active:scale-95"
                >
                  ⏪ 前天
                </button>
              </div>
            </div>

          </div>

          {/* Category Banner */}
          <div className={`py-1.5 px-3 rounded-xl border text-center font-bold text-xs ${category.color}`}>
            分类：{category.label}
          </div>

          {/* Value Fine-Tuning Grid */}
          <div className="space-y-2">
            
            {/* Systolic (高压) */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="text-slate-200 font-bold text-xs sm:text-sm">高压 (SYS)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSystolic(prev => Math.max(50, prev - 1))}
                  className="w-8 h-8 rounded-lg bg-slate-800 text-white font-black flex items-center justify-center border border-slate-700 active:scale-95"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  value={systolic}
                  onChange={e => setSystolic(Number(e.target.value))}
                  className="w-14 text-center text-xl font-black bg-transparent text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setSystolic(prev => Math.min(260, prev + 1))}
                  className="w-8 h-8 rounded-lg bg-slate-800 text-white font-black flex items-center justify-center border border-slate-700 active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Diastolic (低压) */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-teal-400 shrink-0" />
                <span className="text-slate-200 font-bold text-xs sm:text-sm">低压 (DIA)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDiastolic(prev => Math.max(30, prev - 1))}
                  className="w-8 h-8 rounded-lg bg-slate-800 text-white font-black flex items-center justify-center border border-slate-700 active:scale-95"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  value={diastolic}
                  onChange={e => setDiastolic(Number(e.target.value))}
                  className="w-14 text-center text-xl font-black bg-transparent text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setDiastolic(prev => Math.min(180, prev + 1))}
                  className="w-8 h-8 rounded-lg bg-slate-800 text-white font-black flex items-center justify-center border border-slate-700 active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Heart Rate (心率) */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-rose-500 shrink-0" />
                <span className="text-slate-200 font-bold text-xs sm:text-sm">心率 (PULSE)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHeartRate(prev => Math.max(30, prev - 1))}
                  className="w-8 h-8 rounded-lg bg-slate-800 text-white font-black flex items-center justify-center border border-slate-700 active:scale-95"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  value={heartRate}
                  onChange={e => setHeartRate(Number(e.target.value))}
                  className="w-14 text-center text-xl font-black bg-transparent text-rose-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setHeartRate(prev => Math.min(220, prev + 1))}
                  className="w-8 h-8 rounded-lg bg-slate-800 text-white font-black flex items-center justify-center border border-slate-700 active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Notes with Voice Input Button */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-slate-300 font-bold text-xs">
                  <FileText className="w-3.5 h-3.5 text-amber-400" />
                  <span>备注说明 (选填，支持键盘打字或语音输入)</span>
                </div>
                
                {/* Voice Input Button for Remark */}
                <button
                  type="button"
                  onClick={handleVoiceNotes}
                  className={`px-2 py-0.5 rounded-lg text-xs font-bold flex items-center gap-1 border transition-all active:scale-95 ${
                    isListeningNotes
                      ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                      : 'bg-slate-900 border-slate-700 text-amber-300 hover:bg-slate-800'
                  }`}
                >
                  {isListeningNotes ? <Volume2 className="w-3.5 h-3.5 animate-bounce" /> : <Mic className="w-3.5 h-3.5 text-amber-400" />}
                  <span>{isListeningNotes ? '说备注中...' : '🎤 语音填备注'}</span>
                </button>
              </div>

              <input
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="支持键盘输入或点击上按钮语音读出 (如：早上服药)"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs font-medium focus:outline-none focus:border-amber-400"
              />
            </div>

          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 py-3 rounded-2xl bg-sky-600 hover:bg-sky-500 active:bg-sky-700 text-white font-black text-base flex items-center justify-center gap-1.5 shadow-lg active:scale-95"
            >
              <Check className="w-5 h-5" />
              <span>保存修改后的记录</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs border border-slate-700"
            >
              取消
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
