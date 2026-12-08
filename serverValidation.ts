// Trust-boundary checks for the API: Gemini output and client-sent figures are untrusted.

const MAX_AMOUNT = 1e10; // ₹1,000 crore: far above any real salary or deduction

/** A non-negative whole rupee amount, or null when the value is missing or not a number. */
export function toAmount(value: unknown): number | null {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(n)) return null;
  return Math.min(MAX_AMOUNT, Math.max(0, Math.round(n)));
}

/** Plain single-line text with a length cap (no control characters). */
export function toText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
  return clean || null;
}

const FORM16_AMOUNTS = [
  'grossSalary', 'hraExemption', 'ltaExemption', 'otherIncome', 'deduction80C', 'deduction80D', 'deduction80CCD1B',
  'deduction80E', 'deduction80G', 'deduction80TTA', 'section24b', 'basicSalary', 'tdsDeducted', 'pfContribution',
] as const;

/** Form 16 extraction from Gemini: known keys only, amounts as safe numbers or null. */
export function sanitizeForm16(raw: unknown) {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: Record<string, number | string | null> = {
    assessmentYear: toText(src.assessmentYear, 10),
    employerName: toText(src.employerName, 120),
  };
  for (const key of FORM16_AMOUNTS) out[key] = toAmount(src[key]);
  out.grossSalary = out.grossSalary ?? 0;
  return out;
}

/** Capital gains summary from Gemini. */
export function sanitizePortfolio(raw: unknown) {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const confidence = typeof src.confidence === 'number' && Number.isFinite(src.confidence) ? src.confidence : 0;
  return {
    stcg: toAmount(src.stcg) ?? 0,
    ltcg: toAmount(src.ltcg) ?? 0,
    confidence: Math.min(1, Math.max(0, confidence)),
    explanation: toText(src.explanation, 500) ?? '',
  };
}

const CHAT_AMOUNTS = [
  'grossSalary', 'hraExemption', 'otherIncome', 'tdsDeducted', 'stcg', 'ltcg', 'deduction80C', 'deduction80CCD1B',
  'deduction80CCD2', 'deduction80D', 'deduction80DD', 'deduction80U', 'deduction80DDB', 'deduction80E', 'deduction80EEA',
  'deduction80G', 'deduction80GG', 'deduction80TTA', 'deduction80TTB', 'section24b',
] as const;

/** Client figures that go into the chat system prompt: numbers only, form type from a fixed list. */
export function sanitizeChatTaxData(raw: unknown) {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: Record<string, number> & { formType: 'ITR-1' | 'ITR-2' } = { formType: src.formType === 'ITR-2' ? 'ITR-2' : 'ITR-1' } as any;
  for (const key of CHAT_AMOUNTS) out[key] = toAmount(src[key]) ?? 0;
  return out;
}

/**
 * Drop markdown images and raw HTML image tags from model replies: an injected prompt could
 * otherwise make the browser load an attacker URL carrying the user's figures in its query.
 */
export function stripRemoteImages(reply: string): string {
  return reply.replace(/!\[[^\]]*\](\([^)]*\)|\[[^\]]*\])/g, '').replace(/<img\b[^>]*>/gi, '');
}

// --- Official news feed (Income Tax portal RSS) ---------------------------------------------
// The feed is outside input: every item is reduced to plain text plus a link that must point
// at the official portal over https, so nothing from it can become markup or a foreign link.
export const NEWS_FEED_URL = 'https://www.incometax.gov.in/iec/foportal/rss.xml';
const NEWS_HOST = 'www.incometax.gov.in';
const JUNK_TITLES = /^(notification|e_campaigns.*|test.*)$/i; // internal or empty-meaning entries seen in the feed

export interface NewsItem { id: string; text: string; url: string; date: string }

function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}

function tag(block: string, name: string): string {
  const m = block.match(new RegExp(String.raw`<${name}[^>]*>([\s\S]*?)</${name}>`, 'i'));
  return m ? m[1] : '';
}

/** Parse the portal's RSS into at most `max` safe items, newest first as the feed lists them. */
export function parseOfficialNews(xml: string, max = 8): NewsItem[] {
  const items: NewsItem[] = [];
  for (const block of xml.match(/<item\b[\s\S]*?<\/item>/gi) || []) {
    const text = toText(decodeEntities(tag(block, 'title')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(), 160);
    if (!text || text.length < 8 || JUNK_TITLES.test(text)) continue;
    let url: URL;
    try {
      url = new URL(decodeEntities(tag(block, 'link')).trim());
    } catch { continue; }
    if (url.hostname !== NEWS_HOST || !/^https?:$/.test(url.protocol)) continue;
    url.protocol = 'https:';
    const when = new Date(decodeEntities(tag(block, 'pubDate')).trim());
    items.push({
      id: url.pathname.slice(-40),
      text,
      url: url.toString(),
      date: Number.isNaN(when.getTime()) ? '' : when.toISOString().slice(0, 10),
    });
    if (items.length >= max) break;
  }
  return items;
}
