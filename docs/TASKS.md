# TaxSense: Tasks

Status: `todo`, `doing`, `done`.

## Phase 1: Correct numbers
| # | Task | Status | Done when |
|---|---|---|---|
| 1 | 87A rebate and marginal relief for both regimes | done | `npm test` covers ₹12L, ₹12.1L and capital gains cases |
| 2 | Separate 80CCD(2) caps per regime (10% old, 14% new) | done | test passes |
| 3 | One `buildTaxData` used by the app and the chat | done | chat and screen show the same tax |

## Phase 2: Privacy and security
| # | Task | Status | Done when |
|---|---|---|---|
| 4 | Read Form 16 in the browser with pdf.js | done | a text PDF fills figures with no network call |
| 5 | Ask before sending anything to Gemini; remove PAN, name and contact details | done | browser test: "no" sends nothing |
| 6 | Rate limit, same-origin check, headers, CSP, input caps | done | headers present in production build |
| 7 | Validate every Gemini reply on the server | done | `serverValidation.check.ts` passes |
| 8 | Privacy page | done | `/privacy.html` returns 200 |
| 9 | Replace `xlsx` 0.18.5 (SheetJS build or CSV only) | todo | `npm audit --omit=dev` is clean |
| 10 | Move to the paid Gemini tier before launch | todo | key is on a paid project |

## Phase 3: Design
| # | Task | Status | Done when |
|---|---|---|---|
| 11 | Landing page that explains the product, with the rosette | done | no overflow at 375, 768, 1440 px |
| 12 | App as one scrolling page of six steps | done | no fixed side panel |
| 13 | Official news from the Income Tax portal RSS feed | done | ticker shows real headlines |
| 14 | Redesign the Form 16 review screen and the filing guide dialog | todo | matches DESIGN.md |
| 15 | Bring all tap targets to 44 px on phones | todo | layout check reports 0 small targets |

## Phase 4: Release
| # | Task | Status | Done when |
|---|---|---|---|
| 16 | README, docs and screenshots | doing | README renders on GitHub with screenshots |
| 17 | Host the site | todo | public URL works with `ALLOWED_ORIGINS` set |
