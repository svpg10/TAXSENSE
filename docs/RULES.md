# TaxSense: Working rules

## Do
- Read the Form 16 on the device first. Ask before any text leaves the browser.
- Remove PAN, TAN, Aadhaar, name, email and phone (`redactPII`) before sending text to Gemini.
- Keep tax rules in `src/utils/taxCalculator.ts` and `src/config.ts`, and add a test for every rule change.
- Check every value that comes back from Gemini on the server.
- Write UI text in plain words, sentence case.

## Don't
- Don't add a database, accounts or analytics.
- Don't log document text, salaries, chat messages or file names.
- Don't put the Gemini key in client code.
- Don't loosen the content security policy or add third-party scripts.
- Don't promise a refund or a result. TaxSense gives an estimate.

## Libraries allowed (and banned)
- Allowed: what is in `package.json`. Use pdf.js for PDFs, Recharts for charts, lucide-react for icons.
- Banned: tracking or analytics scripts, client-side Gemini calls, libraries that upload files to their own servers.
- Pending: `xlsx` 0.18.5 has a known advisory. Use SheetJS's own build or CSV only.

## Coding standards
- TypeScript everywhere; `npm run lint` (tsc) must pass.
- Small, readable changes. Comment only the reason the code cannot show.
- Money is whole rupees; format with `formatINR`.

## Error handling
- Errors to the user say what went wrong and what to do next ("Updates are unavailable right now. See the latest news on incometax.gov.in").
- The server returns generic messages and logs details without personal data.
- If Gemini is unavailable, the user can still type figures by hand.

## Security rules
- Same-origin check and a per-IP rate limit (30 requests in 10 minutes) on `/api/*`.
- Headers: nosniff, `X-Frame-Options: DENY`, Referrer-Policy, and a content security policy in production (`connect-src 'self'`).
- Uploads: PDF only for Form 16, size-capped; request bodies capped at 200 KB.
- The news fetch uses one fixed URL and keeps only links to `www.incometax.gov.in`.

## Constraints
- Rules are for AY 2026-27. Update `src/config.ts` and the tests when the year changes.
- Must work at 375 px wide, with keyboard focus visible and reduced motion respected.
