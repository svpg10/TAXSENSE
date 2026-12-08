# TaxSense

**File your ITR without the confusion.**

A free tax estimator for salaried employees in India, built for AY 2026-27 (FY 2025-26). Add your Form 16, see your tax under the old and the new regime side by side, and find the deductions you have not claimed yet. Your Form 16 is read in your own browser, and nothing is kept on a server.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

> **Not affiliated with the Income Tax Department.** TaxSense gives an estimate, not tax advice. Check your figures on the [Income Tax portal](https://www.incometax.gov.in/) before you file.

![TaxSense home page](docs/screenshot.png)

## Contents

- [Why it exists](#why-it-exists)
- [What you can do](#what-you-can-do)
- [Quick start](#quick-start)
- [How your data stays private](#how-your-data-stays-private)
- [How the tax is worked out](#how-the-tax-is-worked-out)
- [Project structure](#project-structure)
- [Status and limits](#status-and-limits)
- [License](#license)

## Why it exists

Most salaried people file once a year and forget the rules in between. Which regime is cheaper for me? How much of my 80C limit have I used? Does selling a mutual fund move me to ITR-2? The portal asks for the numbers but does not explain them, and filing services want an account and a copy of your Form 16 on their servers. TaxSense answers those questions on your own device, before you open the portal.

## What you can do

| Step | What happens |
|---|---|
| Income | Type your salary, interest and TDS, or drop in your Form 16 PDF. It is read in the browser and you check every figure before it is used. |
| Return form | Tick what applies and see whether you file ITR-1 (Sahaj) or ITR-2. |
| Deductions | See how much of each limit you have used: 80C, 80D, HRA, NPS under 80CCD(1B) and 80CCD(2), home loan interest under 24(b), and more. |
| Capital gains | Add short and long-term gains from a broker statement, or type them in. |
| Your tax | Both regimes line by line: standard deduction, deductions, slabs, 87A rebate and marginal relief, cess, and which one costs less. Download it as a PDF or JSON. |
| Questions | Ask about your own figures. This optional chat is answered by Google Gemini, only after you agree. |

The top of the app shows the latest updates from the Income Tax Department's own feed, colour-coded by kind: deadlines, alerts, refunds and notices.

![The app: six steps on one page](docs/screenshot-app.png)

![Both regimes worked out from your figures](docs/screenshot-result.png)

<img src="docs/screenshot-mobile.png" alt="TaxSense on a phone" width="300">

## Quick start

You need [Node.js](https://nodejs.org) 20 or later.

```bash
git clone https://github.com/svpg10/TAXSENSE.git
cd TAXSENSE
npm install
cp .env.example .env   # add a Gemini API key if you want the chat and scanned-PDF reading
npm run dev            # open http://127.0.0.1:3000
```

Everything except the Questions chat and scanned PDFs works without a key.

| Command | What it does |
|---|---|
| `npm test` | Runs the tax calculator, server validation and Form 16 reader tests |
| `npm run lint` | Type-checks the project |
| `npm run build` | Builds the site and the server into `dist/` |
| `npm start` | Runs the production build |

| Setting | Meaning |
|---|---|
| `GEMINI_API_KEY` | Used only on the server, for the chat and for scanned PDFs |
| `ALLOWED_ORIGINS` | In production, the sites allowed to call the API (comma-separated) |
| `PORT`, `HOST` | Defaults: `3000`, and `127.0.0.1` in development |

## How your data stays private

TaxSense has **no accounts and no database**. Your figures live in your browser's storage, and "Start over" deletes them.

```mermaid
flowchart LR
    subgraph tab["Your browser"]
        direction TB
        f16["Your Form 16 PDF"] --> read["Read on the device<br/>pdf.js"]
        read --> check["You check the figures"]
        check --> calc["Tax worked out<br/>both regimes"]
        calc --> keep["Saved in this browser only<br/>Start over deletes it"]
    end

    subgraph server["TaxSense server"]
        api["Passes text on, stores nothing"]
    end

    tab -. "only if you agree<br/>PAN, name, phone and email removed" .-> api
    api -.-> gemini["Google Gemini"]
```

| | |
|---|---|
| **What is sent to us** | Nothing, unless you use the Questions chat or a scanned PDF, and only after you agree in a prompt. |
| **What is removed first** | PAN, TAN, Aadhaar, your name, email and phone number. |
| **What is stored on the server** | Nothing. No database, no logs of your text or figures. |
| **What is stored in your browser** | Your figures and chat, so a refresh does not lose them. "Start over" deletes everything. |
| **How it is enforced** | A Content-Security-Policy (`connect-src 'self'`) stops the page from talking to any other site, plus a same-origin check, rate limiting and upload limits on the server. |

The full privacy notice is at [`public/privacy.html`](public/privacy.html).

**Check it yourself:** open your browser's DevTools → Network tab and add a text-based Form 16. You will see no upload.

## How the tax is worked out

- All the maths is in [`src/utils/taxCalculator.ts`](src/utils/taxCalculator.ts), with the year's constants in [`src/config.ts`](src/config.ts). No language model decides a number.
- New regime: slabs at 4, 8, 12, 16, 20 and 24 lakh, standard deduction ₹75,000, and no tax up to ₹12 lakh through the 87A rebate, with marginal relief just above it.
- Old regime: standard deduction ₹50,000, Chapter VI-A deductions, and the 87A rebate up to ₹5 lakh.
- Capital gains: STCG at 20%, LTCG at 12.5% above ₹1.25 lakh. The rebate does not reduce tax on these gains.
- Every rule has a test in [`scripts/taxCalculator.check.ts`](scripts/taxCalculator.check.ts).

| | Old regime | New regime |
|---|---|---|
| Standard deduction | ₹50,000 | ₹75,000 |
| 80C, 80D, HRA, home loan | Allowed | Not allowed |
| No tax (87A rebate) up to | ₹5,00,000 income | ₹12,00,000 income |
| Employer NPS, 80CCD(2) | 10% of basic | 14% of basic |

## Project structure

```
docs/              product, architecture, rules, design, tasks and project log
public/            favicon, touch icon, privacy page
scripts/           tests: tax calculator, server validation, Form 16 reader
server.ts          Express server: API, security headers, rate limit
serverValidation.ts checks every value the API returns, parses the official news feed
src/App.tsx        the app: six steps on one page
src/components/    landing page, steps, news ticker, filing guide, export
src/store/         figures, deductions and chat (Zustand)
src/utils/         tax calculator and the in-browser Form 16 reader
```

Built with React 19, TypeScript, Vite 6, Tailwind CSS 4, Zustand, pdf.js, Recharts, Motion and Express.

More detail: [product](docs/PRD.md), [architecture](docs/ARCHITECTURE.md), [design](docs/DESIGN.md), [rules](docs/RULES.md), [tasks](docs/TASKS.md).

## Status and limits

- Rules are for AY 2026-27 only.
- The Form 16 reader works on text PDFs from common employers. Scanned PDFs need the optional Gemini reading, or the figures typed in.
- Excel import uses `xlsx` 0.18.5, which has a known advisory. CSV import is unaffected; moving to SheetJS's own build is on the task list.
- The site is not hosted yet.

## License

The code is under the [MIT License](LICENSE).

Made by [SVPG](https://github.com/svpg10).
