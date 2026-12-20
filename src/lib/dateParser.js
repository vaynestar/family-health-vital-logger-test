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
  const now = new Date();
  const target = new Date(fallbackDate.getTime());

  // 1. Day, counted back from today
  const ago = text.match(/(\d+)\s*天前/);
  let daysAgo = null;
  if (text.includes('大前天')) daysAgo = 3;
  else if (text.includes('前天')) daysAgo = 2;
  else if (text.includes('昨天') || text.includes('昨晚')) daysAgo = 1;
  else if (text.includes('今天') || text.includes('今早')) daysAgo = 0;
  else if (ago) daysAgo = Number(ago[1]);
  if (daysAgo !== null) target.setFullYear(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);

  // 2. Month and day e.g. "7月20日" or "7月20号". Readings are never in the future.
  const monthDay = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/);
  if (monthDay) {
    const [month, day] = [Number(monthDay[1]) - 1, Number(monthDay[2])];
    const year = now.getFullYear();
    target.setFullYear(new Date(year, month, day) > now ? year - 1 : year, month, day);
  }

  // 3. Time of day e.g. "8点", "8点半", "3点一刻", "8:30", "下午3点"
  const time = text.match(/(\d{1,2})\s*[:：点]\s*(半|[一1三3]刻|\d{1,2})?/);
  if (time) {
    let hour = Number(time[1]);
    const part = time[2] || '';
    const minute = part === '半' ? 30 : part.endsWith('刻') ? (/[一1]/.test(part) ? 15 : 45) : Number(part);

    if (/下午|傍晚|中午/.test(text) && hour < (text.includes('中午') ? 6 : 12)) hour += 12;
    else if (/晚/.test(text)) {
      if (hour < 5 || hour === 12) hour += hour === 12 ? 12 : 24; // after midnight is the next day
      else if (hour < 12) hour += 12;
    } else if (/夜/.test(text) && hour >= 6 && hour < 12) hour += 12;
    else if (/早|上午|凌晨|夜/.test(text) && hour === 12) hour = 0;

    target.setHours(hour, minute, 0, 0);
  }

  return target;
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
