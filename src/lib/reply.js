import { cleanVitals, convertChineseNumbers, localExtractVitals, namedVitals } from './gemini.js';

// A day or a clock time. "今天" or "早上" alone changes nothing.
const TIME_WORDS = /[昨前]天|昨晚|\d+\s*[点号]|\d+\s*月|\d+\s*天前/;
const tokens = (text) => convertChineseNumbers(text).replace(/[\s，。！？、,.：:“”"]/g, '').match(/\d+|./g) || [];

const ASKING = /^(?:对吗|对不对|好吗|是吗)$/;

/**
 * The last words of the phone's own voice can reach the microphone when it opens
 * ("…对吗" + "不对，高压145"). Drops them from the start of what was heard.
 * Two words count only when they are the question itself: "心率" can be her answer
 * to "…还是心率？".
 */
export function stripEcho(heard, spoken) {
  const words = tokens(heard);
  const said = tokens(spoken || '');
  for (let k = Math.min(words.length, said.length); k >= 2; k--) {
    const tail = said.slice(-k).join('');
    if (words.slice(0, k).join('') === tail && (k >= 3 || ASKING.test(tail))) return words.slice(k).join('');
  }
  return words.join('');
}

const KEYS = ['systolic', 'diastolic', 'heart_rate'];
// A stray 嗯 or 啊 is not a yes, because a yes saves the reading.
const YES = /^(?=.*[对队是好错确以题改存])(?:嗯|啊|对|队|是|的|了|好|没错|没有错|正确|可以|没问题|不用改|都|存起来|存|保存)+$/;
// "不是135", "135不对", "135改成": the number to replace, not the new one.
const DENIED = /不是\s*(\d+)|(\d+)[，,。\s]*(?:不对|错|改成|改为|换成|不是(?=[，,\s]*(?:是|应该)))/g;

/**
 * Understands her answer to "对吗？".
 * `asked` is what the phone has just asked about: { key } for "高压应该是多少？",
 * { number } for "145是高压、低压，还是心率？".
 * A number is never put in a field she did not point to; the phone asks instead.
 */
export function readReply(raw, values, asked = {}) {
  const denied = [];
  const text = convertChineseNumbers(raw).replace(DENIED, (_, a, b) => {
    denied.push(Number(a || b));
    return ' ';
  });
  const named = namedVitals(text);
  if (!named.length && TIME_WORDS.test(text)) return { type: 'when' }; // "昨天晚上8点量的"
  const numbers = (text.match(/\d+/g) || []).map(Number).filter((n) => n >= 30 && n <= 260);
  const missing = KEYS.filter((key) => values[key] === '');
  const deniedKeys = KEYS.filter((key) => denied.includes(Number(values[key])));

  const set = (changes) => {
    const clean = cleanVitals(changes);
    const heard = KEYS.filter((key) => key in changes);
    const bad = heard.find((key) => clean[key] === null);
    if (bad) return { type: 'howMuch', key: bad };
    return { type: 'set', changes: Object.fromEntries(heard.map((key) => [key, String(clean[key])])) };
  };

  if (numbers.length === 3 || (named.length && numbers.length)) {
    const found = localExtractVitals(text);
    const keys = (numbers.length === 3 ? KEYS : named).filter((key) => found[key] !== null);
    if (keys.length) return set(Object.fromEntries(keys.map((key) => [key, found[key]])));
    if (named.length === 1 && numbers.length === 1) return set({ [named[0]]: numbers[0] }); // "145是高压"
  }

  if (named.length) {
    if (named.length === 1 && asked.number) return set({ [named[0]]: asked.number });
    if (named.length === 1 && !/(?<!不)对/.test(text)) return { type: 'howMuch', key: named[0] };
    return { type: /不|错/.test(raw) ? 'no' : 'unclear' };
  }

  if (numbers.length === 2) {
    const [first, second] = missing.length === 2 ? missing : KEYS;
    return set({ [first]: numbers[0], [second]: numbers[1] });
  }
  if (numbers.length === 1) {
    const key = deniedKeys.length === 1 ? deniedKeys[0] : asked.key || (missing.length === 1 && missing[0]);
    return key ? set({ [key]: numbers[0] }) : { type: 'which', number: numbers[0] };
  }

  if (deniedKeys.length === 1) return { type: 'howMuch', key: deniedKeys[0] };
  const plain = raw.replace(/[\s，。！？、,.]/g, '');
  if (YES.test(plain)) return { type: 'yes' };
  if (/^(?:我)?(?:还)?(?:要|想)?(?:补充|备注)/.test(plain)) {
    const { notes } = localExtractVitals(raw);
    if (notes) return { type: 'note', notes };
  }
  return { type: /不|错/.test(plain) ? 'no' : 'unclear' };
}
