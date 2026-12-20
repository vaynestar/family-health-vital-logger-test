/**
 * Google Sheets Integration:
 * Supports BOTH:
 * 1. No-Login Webhook Sync (Google Apps Script Web App URL) - BEST FOR ELDERLY PARENTS!
 * 2. Direct OAuth 2.0 GIS Client (Google Identity Services)
 */

import { getBPCategory } from './bpCategory.js';

const SCOPES = 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file';

let tokenClient = null;
let gapiInited = false;
let gsisInited = false;
let scriptsPromise = null;

const SHEET_LEVELS = {
  low: '偏低 Low',
  normal: '正常 Normal',
  elevated: '正常高值 Elevated',
  high1: '1级高血压 Stage 1 High',
  high2: '2级高血压 Stage 2 High'
};

const SCRIPT_VERSION = 'VITALS_2'; // change this whenever APPS_SCRIPT changes
const MAIN_SHEET = '血压心率记录 | Vitals';
const DELETED_SHEET = '已删除 | Deleted';
const HEADERS = ['测量时间 Date & Time', '收缩压/高压 Systolic (mmHg)', '舒张压/低压 Diastolic (mmHg)', '心率/脉搏 Heart Rate (BPM)', '血压状态 BP Status', '备注说明 Notes', '记录编号 ID'];
const DELETED_HEADERS = [...HEADERS, '删除时间 Deleted at'];

const sheetTime = (time) => new Date(time).toLocaleString('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
});

function sheetFields(record) {
  return {
    timestamp: sheetTime(record.timestamp),
    systolic: record.systolic,
    diastolic: record.diastolic,
    heart_rate: record.heart_rate,
    category: SHEET_LEVELS[getBPCategory(record.systolic, record.diastolic).level],
    notes: record.notes || '',
    id: record.id,
    // A script from before this feature ignores deleted_at, so the status says it too.
    ...(record.deletedAt && { category: '已删除 Deleted', deleted_at: sheetTime(record.deletedAt) })
  };
}

/**
 * The owner pastes this into Google Sheets. Column G holds the record id, so an edit replaces its
 * own row and a delete moves it to the second sheet. Rows from before the id existed are matched
 * by time and readings when they are deleted.
 */
export const APPS_SCRIPT = `function doGet() {
  return ContentService.createTextOutput("${SCRIPT_VERSION}");
}

function doPost(e) {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = book.getSheets()[0];
  if (sheet.getLastRow() == 0) {
    sheet.appendRow(${JSON.stringify(HEADERS)});
  }
  var data = JSON.parse(e.postData.contents);
  if (data.deleted_at) return moveToDeleted(book, sheet, data);
  var row = [data.timestamp, data.systolic, data.diastolic, data.heart_rate, data.category, data.notes, data.id];
  var ids = sheet.getRange(1, 7, sheet.getLastRow(), 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (data.id && ids[i][0] === data.id) {
      sheet.getRange(i + 1, 1, 1, 7).setValues([row]);
      return ContentService.createTextOutput("SUCCESS");
    }
  }
  sheet.appendRow(row);
  return ContentService.createTextOutput("SUCCESS");
}

function moveToDeleted(book, sheet, data) {
  var bin = book.getSheetByName("${DELETED_SHEET}");
  if (!bin) {
    bin = book.insertSheet("${DELETED_SHEET}", book.getSheets().length);
    bin.appendRow(${JSON.stringify(DELETED_HEADERS)});
  }
  var rows = sheet.getRange(1, 1, sheet.getLastRow(), 7).getValues();
  var found = -1;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i][6] === data.id) { found = i; break; }
    var time = rows[i][0] instanceof Date ? Utilities.formatDate(rows[i][0], book.getSpreadsheetTimeZone(), "yyyy/MM/dd HH:mm") : rows[i][0];
    if (!rows[i][6] && time === data.timestamp && rows[i][1] == data.systolic && rows[i][2] == data.diastolic && rows[i][3] == data.heart_rate) found = i;
  }
  var ids = bin.getRange(1, 7, bin.getLastRow(), 1).getValues();
  var known = ids.some(function (r) { return r[0] === data.id; });
  if (!known) {
    var row = found < 0 ? [data.timestamp, data.systolic, data.diastolic, data.heart_rate, data.category, data.notes] : rows[found].slice(0, 6);
    bin.appendRow(row.concat([data.id, data.deleted_at]));
  }
  if (found >= 0) sheet.deleteRow(found + 1);
  return ContentService.createTextOutput("SUCCESS");
}`;

// -------------------------------------------------------------
// 1. NO-LOGIN WEBHOOK SYNC (Google Apps Script)
// -------------------------------------------------------------
/** True only when Google runs the current script. Older ones cannot answer, and cannot move deleted rows. */
export async function isScriptCurrent(webhookUrl) {
  try {
    const response = await fetch(webhookUrl.trim(), { cache: 'no-store' });
    return (await response.text()).trim() === SCRIPT_VERSION;
  } catch {
    return false;
  }
}

export async function sendRecordViaWebhook(record, webhookUrl) {
  const targetUrl = (webhookUrl || localStorage.getItem('gdrive_webhook_url') || '').trim();
  if (!targetUrl) {
    throw new Error('未配置 Google Apps Script Webhook URL');
  }

  await fetch(targetUrl, {
    method: 'POST',
    mode: 'no-cors',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(sheetFields(record))
  });

  return true;
}

// -------------------------------------------------------------
// 2. OAUTH 2.0 GIS CLIENT
// -------------------------------------------------------------
export function loadGoogleScripts() {
  scriptsPromise ||= new Promise((resolve, reject) => {
    if (!document.getElementById('google-gis-script')) {
      const scriptGis = document.createElement('script');
      scriptGis.id = 'google-gis-script';
      scriptGis.src = 'https://accounts.google.com/gsi/client';
      scriptGis.async = true;
      scriptGis.defer = true;
      scriptGis.onload = () => {
        gsisInited = true;
        if (gapiInited) resolve();
      };
      scriptGis.onerror = reject;
      document.body.appendChild(scriptGis);
    } else {
      gsisInited = true;
    }

    if (!document.getElementById('google-gapi-script')) {
      const scriptGapi = document.createElement('script');
      scriptGapi.id = 'google-gapi-script';
      scriptGapi.src = 'https://apis.google.com/js/api.js';
      scriptGapi.async = true;
      scriptGapi.defer = true;
      scriptGapi.onload = () => {
        window.gapi.load('client', async () => {
          gapiInited = true;
          if (gsisInited) resolve();
        });
      };
      scriptGapi.onerror = reject;
      document.body.appendChild(scriptGapi);
    } else {
      gapiInited = true;
      if (gsisInited) resolve();
    }
  });
  return scriptsPromise;
}

export function initGoogleOAuthClient(clientId, onTokenReceived, onError) {
  if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) {
    return null;
  }

  tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPES,
    callback: async (resp) => {
      if (resp.error !== undefined) {
        if (onError) onError(resp);
        return;
      }
      localStorage.setItem('gdrive_access_token', resp.access_token);
      localStorage.setItem('gdrive_token_expires_at', Date.now() + (resp.expires_in * 1000));
      if (onTokenReceived) onTokenReceived(resp.access_token);
    },
  });

  return tokenClient;
}

export function requestGoogleAccessToken() {
  if (tokenClient) {
    tokenClient.requestAccessToken({ prompt: 'consent' });
  } else {
    throw new Error('Google OAuth 客户端未初始化');
  }
}

export function getStoredAccessToken() {
  const token = localStorage.getItem('gdrive_access_token');
  const expiresAt = Number(localStorage.getItem('gdrive_token_expires_at') || 0);
  if (token && Date.now() < expiresAt - 60000) {
    return token;
  }
  return null;
}

export async function createHealthSpreadsheet(accessToken) {
  const response = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      properties: { title: '长辈健康血压心率日志 | Family Health Vital Logger' },
      sheets: [{
        properties: { title: MAIN_SHEET },
        data: [{
          startRow: 0, startColumn: 0,
          rowData: [{
            values: HEADERS.map((stringValue) => ({ userEnteredValue: { stringValue } }))
          }]
        }]
      }]
    })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || '创建 Google Sheet 失败');
  }

  const data = await response.json();
  return data.spreadsheetId;
}

function sheetsApi(spreadsheetId, accessToken) {
  const token = accessToken || getStoredAccessToken();
  if (!token) {
    throw new Error('Google 帐号未登录或 Access Token 已过期');
  }

  return async (path, method, body) => {
    const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}${path}`, {
      method,
      body: body && JSON.stringify(body),
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || '写入 Google Sheet 失败');
    return data;
  };
}

const range = (sheet, cells) => `/values/${encodeURIComponent(`'${sheet}'!${cells}`)}`;
const asRow = (f) => [f.timestamp, f.systolic, f.diastolic, f.heart_rate, f.category, f.notes, f.id];

export async function appendRecordToSheet(spreadsheetId, record, accessToken) {
  const request = sheetsApi(spreadsheetId, accessToken);
  const values = [asRow(sheetFields(record))];
  const ids = (await request(range(MAIN_SHEET, 'G:G'))).values || [];
  const row = ids.findIndex(([cell]) => cell === record.id) + 1;
  if (row) return request(`${range(MAIN_SHEET, `A${row}:G${row}`)}?valueInputOption=USER_ENTERED`, 'PUT', { values });
  return request(`${range(MAIN_SHEET, 'A:G')}:append?valueInputOption=USER_ENTERED`, 'POST', { values });
}

/** Copies the row to the second sheet before removing it, so a lost connection never loses it. */
export async function moveRecordToDeletedSheet(spreadsheetId, record, accessToken) {
  const request = sheetsApi(spreadsheetId, accessToken);
  const append = (row) =>
    request(`${range(DELETED_SHEET, 'A:H')}:append?valueInputOption=USER_ENTERED`, 'POST', { values: [row] });

  const { sheets } = await request('?fields=sheets.properties(sheetId,title)');
  if (!sheets.some((s) => s.properties.title === DELETED_SHEET)) {
    await request(':batchUpdate', 'POST', { requests: [{ addSheet: { properties: { title: DELETED_SHEET } } }] });
    await append(DELETED_HEADERS);
  }

  const gone = sheetFields(record);
  const rows = (await request(range(MAIN_SHEET, 'A:G'))).values || [];
  let index = rows.findIndex((r) => r[6] === gone.id);
  if (index < 0) {
    const reading = asRow(gone).slice(0, 4).join();
    index = rows.map((r) => !r[6] && r.slice(0, 4).join() === reading).lastIndexOf(true);
  }

  const known = (await request(range(DELETED_SHEET, 'G:G'))).values || [];
  if (!known.some(([cell]) => cell === gone.id)) {
    const row = index < 0 ? asRow(gone) : Object.assign(Array(7).fill(''), rows[index], { 6: gone.id });
    await append([...row, gone.deleted_at]);
  }
  if (index >= 0) {
    const { sheetId } = sheets.find((s) => s.properties.title === MAIN_SHEET).properties;
    await request(':batchUpdate', 'POST', {
      requests: [{ deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: index, endIndex: index + 1 } } }]
    });
  }
}
