import React, { useState } from 'react';
import { getBPCategory } from '../lib/bpCategory.js';
import { Check, X, Keyboard, Activity, Heart, FileText } from 'lucide-react';

export default function ManualEntryModal({ isOpen, onClose, onSave }) {
  const [systolic, setSystolic] = useState('120');
  const [diastolic, setDiastolic] = useState('80');
  const [heartRate, setHeartRate] = useState('75');
  const [notes, setNotes] = useState('');

  if (!isOpen) return null;

  const sysNum = Number(systolic) || 120;
  const diaNum = Number(diastolic) || 80;
  const category = getBPCategory(sysNum, diaNum);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!systolic || !diastolic) {
      alert('请完整填写高压和低压数值');
      return;
    }

    onSave({
      systolic: Number(systolic),
      diastolic: Number(diastolic),
      heart_rate: Number(heartRate) || 75,
      notes: notes.trim(),
      timestamp: new Date().toISOString()
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border-2 border-slate-700 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl animate-in fade-in zoom-in duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <h3 className="text-2xl font-black text-white flex items-center gap-2">
            <Keyboard className="w-6 h-6 text-amber-400" />
            手动键盘录入
          </h3>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          
          {/* Category Preview */}
          <div className={`p-3 rounded-2xl border text-center font-bold text-base ${category.color}`}>
            评估结果：{category.label}
          </div>

          {/* Systolic */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4">
            <label className="text-slate-300 font-bold text-sm flex items-center gap-2 mb-1">
              <Activity className="w-5 h-5 text-sky-400" />
              高压 (收缩压) SYS - 最上方数字
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={systolic}
                onChange={e => setSystolic(e.target.value)}
                placeholder="例如 120"
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-2xl font-black text-white focus:border-sky-400 focus:outline-none"
              />
              <span className="text-slate-400 font-medium">mmHg</span>
            </div>
          </div>

          {/* Diastolic */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4">
            <label className="text-slate-300 font-bold text-sm flex items-center gap-2 mb-1">
              <Activity className="w-5 h-5 text-teal-400" />
              低压 (舒张压) DIA - 中间数字
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={diastolic}
                onChange={e => setDiastolic(e.target.value)}
                placeholder="例如 80"
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-2xl font-black text-white focus:border-teal-400 focus:outline-none"
              />
              <span className="text-slate-400 font-medium">mmHg</span>
            </div>
          </div>

          {/* Heart Rate */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4">
            <label className="text-slate-300 font-bold text-sm flex items-center gap-2 mb-1">
              <Heart className="w-5 h-5 text-rose-500" />
              心率 / 脉搏 PULSE - 最下方数字
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={heartRate}
                onChange={e => setHeartRate(e.target.value)}
                placeholder="例如 75"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-2xl font-black text-rose-400 focus:border-rose-500 focus:outline-none"
              />
              <span className="text-slate-400 font-medium">bpm</span>
            </div>
          </div>

          {/* Notes */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4">
            <label className="text-slate-300 font-bold text-sm flex items-center gap-2 mb-1">
              <FileText className="w-5 h-5 text-amber-400" />
              备注信息 (选填)
            </label>
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="例如：餐后测量，早上服药"
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-slate-100 text-sm font-medium focus:border-amber-400 focus:outline-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-3 flex items-center gap-3">
            <button
              type="submit"
              className="flex-1 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-lg flex items-center justify-center gap-2 shadow-xl active:scale-95 transition-all"
            >
              <Check className="w-6 h-6" />
              <span>保存记录</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-4 rounded-2xl bg-slate-800 text-slate-300 font-bold text-base border border-slate-700"
            >
              取消
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
