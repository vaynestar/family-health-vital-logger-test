import { convertChineseNumbers } from './gemini.js';

/**
 * Parses Chinese spoken date & time phrases into a JS Date object.
 * e.g. "昨天", "昨天早上8点", "前天下午3点", "3天前", "7月20日 15点"
 */
export function parseSpokenDate(transcriptText, fallbackDate = new Date()) {
  if (!transcriptText || !transcriptText.trim()) {
    return fallbackDate;
  }

  const text = convertChineseNumbers(transcriptText.trim());
  let targetDate = new Date(fallbackDate.getTime());

  const now = new Date();

  // 1. Day offsets
  if (text.includes('大前天')) {
    targetDate.setDate(now.getDate() - 3);
  } else if (text.includes('前天')) {
    targetDate.setDate(now.getDate() - 2);
  } else if (text.includes('昨天')) {
    targetDate.setDate(now.getDate() - 1);
  } else if (text.includes('今天')) {
    targetDate.setDate(now.getDate());
  } else {
    // Check "N天前" e.g. "3天前"
    const daysAgoMatch = text.match(/(\d+)\s*天前/);
    if (daysAgoMatch) {
      const days = parseInt(daysAgoMatch[1], 10);
      targetDate.setDate(now.getDate() - days);
    }
  }

  // 2. Month and Day e.g. "7月20日" or "7月20号"
  const monthDayMatch = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/);
  if (monthDayMatch) {
    const month = parseInt(monthDayMatch[1], 10) - 1; // 0-indexed
    const day = parseInt(monthDayMatch[2], 10);
    targetDate.setMonth(month, day);
  }

  // 3. Time of day e.g. "8点", "8:30", "15:00", "下午3点"
  let isPM = text.includes('下午') || text.includes('晚上') || text.includes('傍晚');
  let isAM = text.includes('早上') || text.includes('上午') || text.includes('早晨') || text.includes('清晨');

  const timeMatch = text.match(/(\d{1,2})\s*[:点]\s*(\d{1,2})?|\s*(\d{1,2})\s*点/);
  if (timeMatch) {
    let hour = parseInt(timeMatch[1] || timeMatch[3], 10);
    let minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;

    if (isPM && hour < 12) {
      hour += 12;
    } else if (isAM && hour === 12) {
      hour = 0;
    }

    targetDate.setHours(hour, minute, 0, 0);
  }

  return targetDate;
}

/**
 * Format JS Date to HTML5 `<input type="datetime-local">` string format (YYYY-MM-DDTHH:mm)
 */
export function formatToDatetimeLocal(dateObj) {
  const d = dateObj || new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}
