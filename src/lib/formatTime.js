const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const WEEKDAYS = '日一二三四五六';

/** "今天 12月22日", "12月8日", "2025年12月8日" */
function dayName(d) {
  const now = new Date();
  const daysAgo = Math.round((dayStart(now) - dayStart(d)) / 86400000);
  let day = `${d.getMonth() + 1}月${d.getDate()}日`;
  if (d.getFullYear() !== now.getFullYear()) day = `${d.getFullYear()}年${day}`;
  const near = ['今天', '昨天', '前天'][daysAgo];
  return near ? `${near} ${day}` : day;
}

/** "今天 12月22日 上午8:05" */
export function formatWhen(value) {
  const d = new Date(value);
  return `${dayName(d)} ${formatClock(d)}`;
}

/** "今天 12月22日 星期二", for the day headings in the history. */
export function formatDay(value) {
  const d = new Date(value);
  return `${dayName(d)} 星期${WEEKDAYS[d.getDay()]}`;
}

export const sameDay = (a, b) => dayStart(new Date(a)) === dayStart(new Date(b));

export function formatClock(value) {
  const d = new Date(value);
  const h = d.getHours();
  const part = h < 5 ? '凌晨' : h < 12 ? '上午' : h < 13 ? '中午' : h < 18 ? '下午' : '晚上';
  return `${part}${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
}
