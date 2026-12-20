const CN_DIGITS = {
  '零': 0, '〇': 0, '一': 1, '幺': 1, '二': 2, '两': 2, '三': 3, '四': 4,
  '五': 5, '六': 6, '七': 7, '八': 8, '九': 9
};

// A ones digit never swallows the start of the next number, so
// "一百三十五八十五七十二" reads as 135, 85, 72.
const CN_NUMBER = /([一二两])百(?:零([一二三四五六七八九])|([一二三四五六七八九])十(?:([一二三四五六七八九])(?!十))?|([一二三四五六七八九])(?!十))?|([一二三四五六七八九])?十(?:([一二三四五六七八九])(?!十))?|[零〇一幺二两三四五六七八九]+/g;

/**
 * Converts spoken Chinese numbers ("一百三十五", "一百三", "八十五", "一三五") to digits.
 */
export function convertChineseNumbers(str) {
  if (!str) return '';

  return str
    .replace(/一白|一佰|1百/g, '一百')
    .replace(CN_NUMBER, (match, hundreds, zeroOnes, tens, ones, shortTens, plainTens, plainOnes, offset, full) => {
      let value;
      if (hundreds) {
        value = CN_DIGITS[hundreds] * 100
          + (CN_DIGITS[tens || shortTens] || 0) * 10
          + (CN_DIGITS[zeroOnes || ones] || 0);
      } else if (match.includes('十')) {
        value = (plainTens ? CN_DIGITS[plainTens] : 1) * 10 + (CN_DIGITS[plainOnes] || 0);
      } else {
        value = [...match].map((c) => CN_DIGITS[c]).join('');
      }
      const next = full[offset + match.length];
      return next && /[\d零〇一幺二两三四五六七八九十]/.test(next) ? `${value} ` : String(value);
    });
}

// Anything outside these ranges is a mishearing, not a reading.
export const VITAL_RANGES = {
  systolic: [50, 260],
  diastolic: [30, 180],
  heart_rate: [30, 220]
};

function validVital(key, value) {
  const n = Number(value);
  const [min, max] = VITAL_RANGES[key];
  return value !== null && value !== '' && Number.isInteger(n) && n >= min && n <= max ? n : null;
}

// "补充吃过药了" means the note is "吃过药了", but "补充维生素" is a note itself.
const NOTE_LEAD = /^(?:(?:然后|另外)?(?:我)?(?:还)?(?:要|想)?(?:补充(?!了|水|维|营养|钙|蛋白|体力|能量|电解质)|备注)(?:一下)?(?:是|说)?|然后|另外)[：:，,、\s]*/;

/** Numbers that were not heard, or make no sense, become null. They are never guessed. */
export function cleanVitals(data) {
  return {
    systolic: validVital('systolic', data?.systolic ?? null),
    diastolic: validVital('diastolic', data?.diastolic ?? null),
    heart_rate: validVital('heart_rate', data?.heart_rate ?? null),
    notes: typeof data?.notes === 'string' ? data.notes.trim().replace(NOTE_LEAD, '') : ''
  };
}

const SYS_WORDS = '第1个|第1项|第1|最上面|上面|高压|收缩压|高的';
const DIA_WORDS = '第2个|第2项|第2|中间|低压|舒张压|低的';
const PULSE_WORDS = '第3个|第3项|第3|最下面|下面|最下|脉搏|心率|心跳';
const ALL_WORDS = `${SYS_WORDS}|${DIA_WORDS}|${PULSE_WORDS}`;

/** Which of the three readings the words mention. */
export function namedVitals(text) {
  return Object.entries({ systolic: SYS_WORDS, diastolic: DIA_WORDS, heart_rate: PULSE_WORDS })
    .filter(([, words]) => new RegExp(words).test(text))
    .map(([key]) => key);
}

/**
 * Offline parser. Supports "高压/低压/心率", "第一个/第二个/第三个",
 * "上面/中间/下面", and three bare numbers in monitor order.
 */
export function localExtractVitals(rawText) {
  if (!rawText) return null;

  const text = convertChineseNumbers(rawText);
  const after = (words) => {
    const match = text.match(new RegExp(`(?:${words})(?:(?!${ALL_WORDS})[^\\d])*(\\d{2,3})(?!\\d)`));
    return match ? Number(match[1]) : null;
  };

  let systolic = after(SYS_WORDS);
  let diastolic = after(DIA_WORDS);
  let heartRate = after(PULSE_WORDS);

  // Fall back to monitor order only when it is unambiguous: all three numbers
  // are there, or no keyword was heard at all.
  const numbers = (text.match(/\d+/g) || []).map(Number).filter((n) => n >= 30 && n <= 260);
  const heardKeyword = systolic !== null || diastolic !== null || heartRate !== null;
  if (numbers.length === 3 || !heardKeyword) {
    systolic = systolic ?? numbers[0] ?? null;
    diastolic = diastolic ?? numbers[1] ?? null;
    heartRate = heartRate ?? numbers[2] ?? null;
  }

  const notes = text
    .replace(new RegExp(`(?:${ALL_WORDS})(?:的)?(?:数字|数)?(?:是|为)?`, 'g'), ' ')
    .replace(/\d{2,}|毫米汞柱|每分钟|mmHg|bpm/gi, ' ')
    .replace(/(^|\D)1(?=[下点些直样般起定会])/g, '$1一') // "有一点头晕" is not a number
    .replace(/[，。！？、\s,.]+/g, ' ')
    .trim();

  return {
    ...cleanVitals({ systolic, diastolic, heart_rate: heartRate, notes: notes.length > 1 ? notes : '' }),
    isFallback: true
  };
}

const FILLER = /^(?:好|对|是|的|了|吧|呢|啊|嗯|谢谢|说?完|没|就这样|这样|就|\s)+$/;

/** What she said after the last number. The AI sometimes leaves this note out. */
export function noteAfterNumbers(text) {
  const [, rest] = convertChineseNumbers(text).match(/^.*\d{2,}(.*)$/s) || [];
  const notes = rest ? localExtractVitals(rest).notes : '';
  return FILLER.test(notes) ? '' : notes;
}

const AI_WAIT_MS = 8000;

/** Asks the AI first, and uses the offline parser when it fails or takes too long. */
export async function parseSpeechTranscript(transcript, customApiKey = '') {
  if (!transcript || !transcript.trim()) {
    throw new Error('语音文本为空');
  }

  const cleanText = transcript.trim();
  const tooSlow = new Promise((resolve) => setTimeout(resolve, AI_WAIT_MS, null));
  const heard = await Promise.race([askAI(cleanText, customApiKey), tooSlow]);
  if (!heard) return localExtractVitals(cleanText);
  return { ...heard, notes: heard.notes || noteAfterNumbers(cleanText) };
}

async function askAI(cleanText, customApiKey) {

  // 1. Try Vercel Serverless Endpoint (/api/parse) first
  try {
    const res = await fetch('/api/parse', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        transcript: cleanText,
        apiKey: customApiKey ? customApiKey.trim() : ''
      })
    });

    if (res.ok) {
      const data = await res.json();
      if (data) return cleanVitals(data);
    }
  } catch (err) {
    console.warn('Vercel API endpoint unavailable, attempting direct fallback:', err);
  }

  // 2. Client-side Gemini API fallback if API key is provided
  const apiKey = (customApiKey || localStorage.getItem('gemini_api_key') || '').trim();
  if (apiKey) {
    try {
      const { GoogleGenAI, Type } = await import('@google/genai'); // large, so only when needed
      const ai = new GoogleGenAI({ apiKey });
      const systemInstruction = `你是一个为长辈解析中文血压与心率口述语音的 AI 助手。
长辈可能会说：
- "高压、低压、心率"
- "第一个、第二个、第三个"
- "上面、中间、下面"

解析映射规则：
- 第1个 / 第一个 / 上面 / 高压 = systolic (收缩压)
- 第2个 / 第二个 / 中间 / 低压 = diastolic (舒张压)
- 第3个 / 第三个 / 下面 / 心率 / 脉搏 = heart_rate (心率)

严格要求：第二个/中间必须是低压(diastolic)，第三个/下面必须是心率(heart_rate)！绝对不能颠倒！
没有说到或听不清的数值必须返回 null，绝对不能猜测或填写默认值。
只返回结构化 JSON。`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `语音内容: "${cleanText}"`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              systolic: { type: Type.INTEGER, nullable: true },
              diastolic: { type: Type.INTEGER, nullable: true },
              heart_rate: { type: Type.INTEGER, nullable: true },
              notes: { type: Type.STRING }
            },
            required: ['systolic', 'diastolic', 'heart_rate']
          }
        }
      });

      const parsed = JSON.parse(response.text);
      if (parsed) return cleanVitals(parsed);
    } catch (geminiErr) {
      console.warn('Gemini API parse failed, using local extraction fallback:', geminiErr);
    }
  }

  return null;
}
