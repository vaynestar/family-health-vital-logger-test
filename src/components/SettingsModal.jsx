import React, { useState, useEffect } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { Screen } from './ui.jsx';
import { APPS_SCRIPT, createHealthSpreadsheet, isScriptCurrent, requestGoogleAccessToken, getStoredAccessToken } from '../lib/googleSheets.js';

export default function SettingsModal({ hasRecords, onExportCSV, onBack, onSaved }) {
  const [webhookUrl, setWebhookUrl] = useState('');
  const [clientId, setClientId] = useState('');
  const [sheetId, setSheetId] = useState('');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [isCreatingSheet, setIsCreatingSheet] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [check, setCheck] = useState(''); // '', 'checking', 'ok' or 'bad'

  useEffect(() => {
    setWebhookUrl(localStorage.getItem('gdrive_webhook_url') || '');
    setClientId(localStorage.getItem('gdrive_client_id') || '');
    setSheetId(localStorage.getItem('gdrive_sheet_id') || '');
    setGeminiApiKey(localStorage.getItem('gemini_api_key') || '');
    setGoogleConnected(!!getStoredAccessToken());
  }, []);

  const handleSave = (e) => {
    e.preventDefault();
    localStorage.setItem('gdrive_webhook_url', webhookUrl.trim());
    localStorage.setItem('gdrive_client_id', clientId.trim());
    localStorage.setItem('gdrive_sheet_id', sheetId.trim());
    localStorage.setItem('gemini_api_key', geminiApiKey.trim());

    setSavedSuccess(true);
    onSaved();
  };

  const handleCopyScript = () => {
    navigator.clipboard.writeText(APPS_SCRIPT);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const handleCheck = async () => {
    setCheck('checking');
    const ok = await isScriptCurrent(webhookUrl);
    setCheck(ok ? 'ok' : 'bad');
    if (ok && webhookUrl.trim() === localStorage.getItem('gdrive_webhook_url')) onSaved(); // sends what was waiting
  };

  const handleGoogleLogin = () => {
    try {
      requestGoogleAccessToken();
    } catch (err) {
      alert(err.message || 'Google 登录初始化失败，请先填入有效的 Client ID');
    }
  };

  const handleAutoCreateSheet = async () => {
    const token = getStoredAccessToken();
    if (!token) {
      alert('请先登录 Google 帐号后再创建表格');
      return;
    }

    try {
      setIsCreatingSheet(true);
      const newSheetId = await createHealthSpreadsheet(token);
      setSheetId(newSheetId);
      localStorage.setItem('gdrive_sheet_id', newSheetId);
      alert(`创建成功！Google Sheet ID 已自动填入：\n${newSheetId}`);
    } catch (err) {
      alert(`创建 Google Sheet 失败: ${err.message}`);
    } finally {
      setIsCreatingSheet(false);
    }
  };

  const edit = (setter) => (e) => {
    setter(e.target.value);
    setSavedSuccess(false);
  };

  return (
    <Screen
      title="家人设置"
      onBack={onBack}
      footer={
        <button type="submit" form="settings-form" className="btn btn-main">
          {savedSuccess && <Check className="h-7 w-7" strokeWidth={3} aria-hidden="true" />}
          <span aria-live="polite">{savedSuccess ? '设置存好了' : '保存设置'}</span>
        </button>
      }
    >
      <p className="rounded-2xl bg-plate-tint px-4 py-3 text-lg">这里由家人来设置，平时记血压用不到。</p>

      <form id="settings-form" onSubmit={handleSave} className="mt-7 space-y-10">
        <section>
          <h2 className="text-xl font-bold">方案 A：免登录自动同步（推荐）</h2>
          <p className="mt-2">
            在您的 Google Sheet 里添加一段 Apps Script 代码，把生成的 Webhook 链接填在下面。父母不用登录 Gmail，记录会自动写进表格。
          </p>
          <button type="button" onClick={handleCopyScript} className="btn btn-plain mt-4 text-lg">
            {copiedScript ? <Check className="h-6 w-6" aria-hidden="true" /> : <Copy className="h-6 w-6" aria-hidden="true" />}
            {copiedScript ? '代码已复制' : '复制 Apps Script 代码'}
          </button>
          <TextSetting
            id="webhook-url"
            label="Webhook 链接"
            value={webhookUrl}
            onChange={(e) => {
              edit(setWebhookUrl)(e);
              setCheck('');
            }}
            placeholder="https://script.google.com/…/exec"
          />
          {webhookUrl.trim() && (
            <button type="button" onClick={handleCheck} disabled={check === 'checking'} className="btn btn-plain mt-3 text-lg">
              {check === 'checking' ? '正在检查' : '检查连接'}
            </button>
          )}
          <div role="status">
            {check === 'ok' && <p className="mt-3 text-lg font-bold text-good">连接正常，代码是最新的。</p>}
            {check === 'bad' && (
              <div className="mt-3 text-lg">
                <p className="font-bold text-rec">连不上，或者表格里的代码还是旧的。</p>
                <p className="mt-1">
                  请先复制上面的代码，贴到 Apps Script 里换掉旧的，存好。再按 Deploy → Manage deployments → 铅笔，Version 选 New version，按 Deploy。“Who has access”要选 Anyone。
                </p>
              </div>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-bold">方案 B：登录 Google 账号</h2>
          <TextSetting
            id="client-id"
            label="Google OAuth Client ID"
            value={clientId}
            onChange={edit(setClientId)}
            placeholder="….apps.googleusercontent.com"
          />
          <p className="mt-4">Google 账号：{googleConnected ? '已授权' : '未授权'}</p>
          <button type="button" onClick={handleGoogleLogin} className="btn btn-plain mt-2 text-lg">
            {googleConnected ? '重新授权' : '登录 Google'}
          </button>
          <TextSetting
            id="sheet-id"
            label="Google Sheet ID"
            value={sheetId}
            onChange={edit(setSheetId)}
            placeholder="表格网址里的 ID"
          />
          <button type="button" onClick={handleAutoCreateSheet} disabled={isCreatingSheet} className="btn btn-plain mt-3 text-lg">
            {isCreatingSheet ? '正在创建' : '自动创建新表格'}
          </button>
        </section>

        <section>
          <h2 className="text-xl font-bold">Gemini API Key</h2>
          <p className="mt-2">Vercel 已设置 GEMINI_API_KEY 时可以留空。</p>
          <TextSetting
            id="gemini-key"
            type="password"
            label="API Key"
            value={geminiApiKey}
            onChange={edit(setGeminiApiKey)}
            placeholder="AQ… 或 AIzaSy…"
          />
        </section>

        <section>
          <h2 className="text-xl font-bold">导出全部记录</h2>
          <button type="button" onClick={onExportCSV} disabled={!hasRecords} className="btn btn-plain mt-3 text-lg disabled:opacity-50">
            <Download className="h-6 w-6" aria-hidden="true" />
            {hasRecords ? '下载 CSV 表格' : '还没有记录可导出'}
          </button>
        </section>
      </form>
    </Screen>
  );
}

function TextSetting({ id, label, type = 'text', ...props }) {
  return (
    <div className="mt-4">
      <label htmlFor={id} className="mb-1.5 block font-bold">{label}</label>
      <input id={id} type={type} autoComplete="off" spellCheck={false} className="field text-base" {...props} />
    </div>
  );
}
