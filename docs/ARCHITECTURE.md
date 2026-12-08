# TaxSense: Architecture

## App flow
```
Landing page ──Start with my Form 16──▶ App (one scrolling page)
                                         01 Income        type figures or read a Form 16 PDF on the device
                                         02 Return form   ITR-1 or ITR-2
                                         03 Deductions    limits, usage, presets
                                         04 Capital gains broker statement or typed figures
                                         05 Your tax      both regimes, breakdown, export
                                         06 Questions     chat, only after consent
```
A Form 16 is read in the browser first. Only if that fails (for example a scanned PDF) does the app ask the user before sending the text, or the file, to the server for Gemini to read.

## Tech stack (with versions)
| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4 |
| State | Zustand 5, saved to localStorage in this browser only |
| PDF reading | pdfjs-dist 6.5 in the browser; pdf-parse 2.4 on the server as a fallback |
| Charts and motion | Recharts 3, Motion 12 |
| Server | Express 4, run with tsx in development and bundled with esbuild for production |
| Outside service | Google Gemini through `@google/genai` 2.4, server side only |
| Tests | Plain assert scripts run with tsx (`npm test`) |

## Folder structure
```
public/            favicon, touch icon, privacy page
scripts/           tests for the tax calculator, server validation and Form 16 reader
src/App.tsx        the app page: the six steps
src/components/    landing page, steps, ticker, filing guide, export
src/store/         Zustand store (figures, deductions, chat)
src/utils/         tax calculator and the in-browser Form 16 reader
src/config.ts      assessment year and standard deductions
server.ts          Express server: API routes, security headers, rate limit, Vite in development
serverValidation.ts checks every value Gemini returns, and parses the official news feed
docs/              product, architecture, rules, design, tasks and project log
```

## How the parts connect
- **Frontend → server:** `fetch` to `/api/*` on the same origin only.
- **Server → Gemini:** `/api/extract`, `/api/extract-pdf`, `/api/parse-portfolio` and `/api/chat` call Gemini with retries and fallback models. Every reply is checked by `serverValidation.ts` before it is returned.
- **Server → Income Tax portal:** `/api/finance-news` fetches `https://www.incometax.gov.in/iec/foportal/rss.xml` (fixed address, 8 s timeout, 2 MB cap), keeps it for an hour and returns plain-text headlines with links to the portal only.
- **Database:** none. Nothing about the user is written to disk or logs.

## Data model
| Store key | Holds |
|---|---|
| `incomeProfile` | gross salary, other income, TDS, STCG, LTCG |
| `confirmedDeductions` | 80C, 80D, HRA exemption, NPS, 24(b), 80G and others |
| `formType`, `multiHouse`, `foreignAssets` | return form choice |
| `chatHistory` | chat messages |

The tax calculation (`calculateTax`) is a pure function of `TaxData` (`src/types.ts`). The store lives under the localStorage key `taxsense_session_cache`; Start over clears every `taxsense_` key in localStorage and sessionStorage.
