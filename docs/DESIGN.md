# TaxSense: Design

## Design principles
1. **Stamp paper, not a portal.** The look borrows from Indian stamp paper and printed forms: a centred masthead over a double rule, numbered sections, small-caps labels. It feels official without any emblem or "government portal" styling.
2. **One pattern, quietly.** The guilloche rosette (the fine-line print on notes and stamp paper) is the only decoration. It turns slowly behind the landing hero, the app intro and the closing band.
3. **Explain, then get out of the way.** The landing page explains the product; the app is one page of six numbered steps that scroll together. No fixed side panels.
4. **Colour means something.** Green for money saved, red for tax owed and alerts, yellow for deadlines, blue for actions.
5. **Mobile first.** Designed at 375 px, tap targets at least 44 px.

## Colors
| Token | Hex | Use |
|---|---|---|
| `brand-600` | `#2343b8` | primary: buttons, links, focus, step numbers |
| `brand-50` | `#eef2fd` | secondary: tinted band behind "Your tax" |
| `paper-tax` | `#f4f5f0` | landing background, app masthead and intro |
| `paper` | `#ffffff` | app background, cards |
| `ink-900` | `#14213d` | main text, double rules |
| `ink-500` | `#5e6982` | secondary text |
| `ink-900 / 10%` | | hairline borders |
| `note` | `#12805c` | saved, refunds |
| `stamp` | `#c62d32` | tax owed, errors |
| deadline | `#b7791f` | ITR-2 notice, deadlines |
| news band | `#0d1424` | dark ticker strip and closing band |

## Typography
- Headings and figures: **Anek Latin** (Ek Type), semibold; figures use tabular digits.
- Body and UI: **Mukta** (Ek Type), 17 px, line-height 1.55.
- Labels: Mukta 12–13 px, uppercase, letter-spacing 0.08em (`survey-label`).
- Scale (px): 13 · 15 · 17 · 22 · 28 · 36 · 48 · hero 44 → 72.

## Spacing scale
4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96 px. Sections 48 mobile / 64–96 desktop. Page gutter 20 / 32. Landing max width 1120 px; app column 1040 px.

## Components
- **Button (primary):** `brand-600` fill, white text, min-height 48–56 px, radius 10 px. Hover `brand-700`.
- **Button (quiet):** 1 px border at 15% ink, ink text.
- **Input:** light field background, no border, 2 px focus ring in brand blue; figures in Anek with tabular digits.
- **Card:** white, 1 px hairline, radius 16 px, a soft neutral shadow only on the landing preview.
- **Step:** small-caps label `01 INCOME`, a question as the heading, a short note, then the content. Steps are separated by a 2 px ink rule.
- **Masthead:** two small-caps actions either side of the centred wordmark, 3 px double rule below.
- **Ticker:** dark band; each headline starts with its kind in colour (Deadline, Alert, Refund and relief, Notice).

## Motion
- Rosette: one turn every 160 s, off for reduced motion.
- Landing sections fade up once when scrolled into view.
- Entering the app: the page lifts away, the rosette presses in with the name at its centre, then the app settles in (about 1 s).

## Voice of the copy
Plain, calm, second person. Questions as step titles ("How much did you earn?"). Say what a button does ("Start with my Form 16", "Start over"). No hype words, no exclamation marks, no promises about refunds.
