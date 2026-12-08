/// <reference types="vite/client" />
// Everything in this file runs in the user's browser: documents are read and parsed here,
// and nothing leaves the device unless the user agrees in askGeminiConsent().
import type { TaxData } from '../types';

/** Extract the text layer of a PDF in the browser. Returns '' for scanned (image-only) PDFs. */
export async function pdfToText(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  let text = '';
  for (let p = 1; p <= pdf.numPages; p++) {
    const content = await (await pdf.getPage(p)).getTextContent();
    for (const item of content.items) {
      if ('str' in item) text += item.str + (item.hasEOL ? '\n' : ' ');
    }
    text += '\n';
  }
  return text;
}

// An amount: Indian/Western grouped digits, or a decimal, or 3+ plain digits.
// Section numbers such as 80C, 17(1), 10(13A) are excluded by the look-arounds.
const AMOUNT = /(?<![\w(.,])(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d{1,2})?(?![\w)%])/g;

function amountsIn(line: string): number[] {
  return (line.match(AMOUNT) || [])
    .filter((m) => m.includes('.') || m.includes(',') || m.replace(/\D/g, '').length >= 3)
    .map((m) => Math.round(parseFloat(m.replace(/,/g, ''))));
}

// Label patterns per field, most specific first (TRACES Form 16 Part B wording).
const FIELDS: [keyof TaxData, RegExp[]][] = [
  ['grossSalary', [/salary as per provisions contained in section 17\s*\(1\)/i, /gross salary/i]],
  ['basicSalary', [/\bbasic\s+(salary|pay)\b/i]],
  ['hraExemption', [/house rent allowance|10\s*\(13A\)/i]],
  ['deduction80C', [/\b80C\b/i]],
  ['deduction80CCD1B', [/80CCD\s*\(1B\)/i]],
  ['deduction80D', [/\b80D\b/i]],
  ['deduction80E', [/\b80E\b/i]],
  ['deduction80G', [/\b80G\b/i]],
  ['deduction80TTA', [/\b80TTA\b/i]],
  ['section24b', [/24\s*\(b\)|interest on (borrowed capital|housing loan|home loan)/i]],
  ['otherIncome', [/income from other sources|any other income reported by the employee/i]],
  ['tdsDeducted', [/total tax deducted|tax deducted at source|amount of tax deducted/i]],
];

/**
 * Parse Form 16 text into calculator fields. Takes the last amount on the label's line
 * (Form 16 lists gross then deductible), or the next line when the label line has none.
 * Returns null when it cannot find the gross salary, so the caller can fall back.
 */
export function parseForm16(text: string): Partial<TaxData> | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: Partial<TaxData> = {};
  for (const [field, patterns] of FIELDS) {
    for (const re of patterns) {
      const i = lines.findIndex((l) => re.test(l));
      if (i === -1) continue;
      const found = amountsIn(lines[i].replace(re, ' ')).at(-1) ?? amountsIn(lines[i + 1] || '').at(-1);
      if (found !== undefined) { (out as any)[field] = found; break; }
    }
  }
  return out.grossSalary && out.grossSalary >= 10000 ? out : null;
}

/**
 * Remove identifiers before any text is sent to Gemini: PAN, TAN, Aadhaar, email, phone,
 * and the line after "Name and address of the Employer/Employee" labels.
 * shortcut: label-based name removal only covers Form 16 layouts; free-typed names in chat are not detected.
 */
export function redactPII(text: string): string {
  return text
    .replace(/(name and address of the (?:employer|employee|deductor|deductee)[^\n]*\n)[^\n]*/gi, '$1[name removed]')
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[PAN removed]')
    .replace(/\b[A-Z]{4}\d{5}[A-Z]\b/g, '[TAN removed]')
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[Aadhaar removed]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email removed]')
    .replace(/(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, '[phone removed]');
}

/**
 * Ask before anything goes to Google Gemini. With rememberKey, a "yes" is kept for this tab only.
 */
export function askGeminiConsent(message: string, rememberKey?: string): boolean {
  const key = rememberKey && `taxsense_consent_${rememberKey}`;
  if (key && sessionStorage.getItem(key) === 'yes') return true;
  const ok = window.confirm(`${message}\n\nGoogle Gemini will read it to answer. TaxSense does not store it.`);
  if (ok && key) sessionStorage.setItem(key, 'yes');
  return ok;
}

/**
 * Get a PDF's text for the Form 16 flow: read on the device; a scanned PDF has no text layer,
 * so only then, and only with consent, send the file to the server for Gemini to read.
 * Returns null when the user says no.
 */
export async function readForm16Pdf(file: File): Promise<string | null> {
  const local = await pdfToText(file);
  if (local.trim().length >= 50) return local;
  if (!askGeminiConsent('This PDF is a scanned image, so it cannot be read on your device. Send the whole PDF to Google Gemini to read it? Your name and PAN cannot be removed from an image.')) {
    return null;
  }
  const formData = new FormData();
  formData.append('file', file);
  const response = await fetch('/api/extract-pdf', { method: 'POST', body: formData });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.text) throw new Error(result.error || 'Could not read this PDF.');
  return result.text;
}
