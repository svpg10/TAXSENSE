# TaxSense: Product

## Product overview
TaxSense helps salaried employees in India work out their income tax for AY 2026-27 (FY 2025-26) before they file. You add your Form 16, see your tax under the old and the new regime side by side, and find the deductions you have not claimed yet. It runs in the browser and keeps nothing on a server.

## Problem statement
Most salaried people file ITR-1 once a year and forget the rules in between. They do not know which regime is cheaper for them, how much of each deduction limit (80C, 80D, NPS, HRA, home loan) they have used, or whether a capital gain moves them to ITR-2. The official portal asks for the figures but does not explain them, and paid filing services want an account and the document on their servers.

## Target users
- Salaried employees in India with a Form 16 from their employer
- People filing ITR-1 (Sahaj), and ITR-2 when they have capital gains or income over ₹50 lakh
- First-time filers who want to understand the numbers before they open the portal

## Goals
1. Show the tax under both regimes, with the recommended one, from the user's own figures.
2. Fill the figures from a Form 16 PDF without sending the document anywhere.
3. Show how much of each deduction limit is used and what the rest would save.
4. Keep the user's data on their device; send text to an outside service only with consent.
5. Work well on a phone.

## Core features (MVP)
| Feature | What it does |
|---|---|
| Form 16 reading | Reads the PDF in the browser (pdf.js) and fills salary, HRA, TDS, 80C and 80D. The user checks every value before it is used. |
| Regime comparison | Old and new regime tax, line by line: standard deduction, deductions, slabs, 87A rebate and marginal relief, cess. |
| Deduction planner | Limits and usage for 80C, 80D, HRA, 80CCD(1B), 80CCD(2), 24(b) and others, with presets. |
| Return form check | Tells the user whether they file ITR-1 or ITR-2. |
| Capital gains | STCG at 20% and LTCG at 12.5% above ₹1.25 lakh, from a broker statement or typed in. |
| Questions | A chat answered by Google Gemini with the user's figures, after the user agrees, with PAN, name and contact details removed. |
| Official updates | Headlines from the Income Tax portal's RSS feed. |
| Export | PDF, JSON and a WhatsApp summary of the result. |

## Out of scope
- Filing the return (TaxSense is not an e-Return Intermediary)
- Accounts, logins or any database
- Business income, ITR-3 and ITR-4
- Tax advice: TaxSense gives an estimate and says so
