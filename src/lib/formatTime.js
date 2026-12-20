const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "今天 上午8:05", "昨天 下午3:20", "12月8日 上午9:00" */
export function formatWhen(value) {
  const d = new Date(value);
  const now = new Date();
  const daysAgo = Math.round((dayStart(now) - dayStart(d)) / 86400000);

  let day = `${d.getMonth() + 1}月${d.getDate()}日`;
  if (d.getFullYear() !== now.getFullYear()) day = `${d.getFullYear()}年${day}`;
  if (daysAgo === 0) day = '今天';
  if (daysAgo === 1) day = '昨天';
  if (daysAgo === 2) day = '前天';

  return `${day} ${formatClock(d)}`;
}

export function formatClock(value) {
  const d = new Date(value);
  const h = d.getHours();
  const part = h < 5 ? '凌晨' : h < 12 ? '上午' : h < 13 ? '中午' : h < 18 ? '下午' : '晚上';
  return `${part}${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
}
