# TaxSense: Project log

## Current status
December 2026. The app works end to end for AY 2026-27. Form 16 reading runs on the device, the landing page and app use the stamp-paper design, and all tests pass. Not hosted yet.

## Completed
- Tax rules fixed and covered by tests (rebate, marginal relief, 80CCD(2) caps, 80G guard).
- In-browser Form 16 reader with consent before any Gemini call.
- Security pass: rate limit, same-origin check, headers, CSP, validation of Gemini replies, upload limits.
- Official news ticker from the Income Tax portal RSS feed.
- Redesign: landing page, one-page app with six steps, guilloche motif, entry animation.

## In progress
- README and screenshots.

## Decisions (with why)
- **No accounts and no database.** Nothing to breach and nothing to manage under data-protection law; figures stay in the user's browser.
- **Read Form 16 in the browser first.** Salary documents should not leave the device unless the user agrees.
- **Gemini only with consent, with identifiers removed.** The chat and scanned PDFs need it; the rest does not.
- **News from the official RSS feed, not generated.** Generated headlines could be wrong; the portal's feed is real.
- **One scrolling page, no fixed side panel.** A fixed panel next to scrolling content felt uncomfortable.
- **Guilloche rosette as the only decoration.** It comes from stamp paper and notes, so it belongs to a tax product.

## Known bugs
- `xlsx` 0.18.5 has a known high-severity advisory (prototype pollution, ReDoS).
- Some buttons are smaller than 44 px on phones.
- The Form 16 review screen and filing guide dialog still use the older styling.

## Changes log
- 2026-12-08: tax fixes, security pass, in-browser Form 16, privacy page.
- 2026-12-09: official news ticker, redesign of landing page and app, docs.
