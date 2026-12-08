import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import { sanitizeForm16, sanitizePortfolio, sanitizeChatTaxData, stripRemoteImages, parseOfficialNews, NEWS_FEED_URL, type NewsItem } from './serverValidation';

dotenv.config();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 }, // 10MB limit
  fileFilter: (_req, file, cb) => cb(null, file.mimetype === 'application/pdf'),
});

const isProd = process.env.NODE_ENV === 'production';

// Scripts only from this site; Google Fonts for type; API calls only to this site.
// Inline style attributes stay allowed (React, motion and charts set them).
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

// Every /api call spends the Gemini key, so cap calls per IP.
// shortcut: in-memory, per process; move to a shared store (e.g. Redis) if you run several instances.
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 30;
const hits = new Map<string, { count: number; reset: number }>();
function rateLimit(req: any, res: any, next: any) {
  const now = Date.now();
  const key = req.ip || 'unknown';
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    if (hits.size > 10000) hits.clear();
    hits.set(key, { count: 1, reset: now + RATE_WINDOW_MS });
    return next();
  }
  if (++entry.count > RATE_MAX) {
    res.set('Retry-After', String(Math.ceil((entry.reset - now) / 1000)));
    return res.status(429).json({ error: 'Too many requests. Please wait a few minutes and try again.' });
  }
  next();
}

// Browsers send Origin on cross-site calls: only this site (and ALLOWED_ORIGINS) may call the API.
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean);
function sameOriginOnly(req: any, res: any, next: any) {
  const origin = req.get('origin');
  if (!origin) return next();
  const self = `${req.protocol}://${req.get('host')}`;
  if (origin === self || allowedOrigins.includes(origin)) return next();
  res.status(403).json({ error: 'Requests from other websites are not allowed.' });
}

// Gemini client, created on first use so the server starts without a key.
let aiClient: GoogleGenAI | null = null;

function getAI(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required but missing. Add it to your .env file.');
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
}

/**
 * Robust wrapper around generateContent that handles transient 503 errors
 * through automatic retries (exponential backoff) and fallback models.
 */
async function generateContentWithRetryAndFallback(params: {
  contents: any;
  config?: any;
}) {
  const modelsToTry = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];
  let lastError: any = null;

  for (const modelName of modelsToTry) {
    let attempts = 0;
    const maxAttempts = 5;
    let delay = 1000; // starting delay in milliseconds

    while (attempts < maxAttempts) {
      try {
        console.log(`Attempting generateContent using model: ${modelName} (attempt ${attempts + 1}/${maxAttempts})`);
        const aiInstance = getAI();
        const response = await aiInstance.models.generateContent({
          model: modelName,
          contents: params.contents,
          config: params.config,
        });
        return response;
      } catch (error: any) {
        lastError = error;
        attempts++;
        
        // Extract error message, status, and code dynamically and robustly from different formats
        const errorObject = error?.error || error;
        const errorStatus = error?.status || error?.statusCode || errorObject?.code || errorObject?.status;
        const errorMessage = error?.message || errorObject?.message || (typeof error === 'object' ? JSON.stringify(error) : String(error));
        
        const isUnavailable = 
          errorStatus === 'UNAVAILABLE' || 
          errorStatus === 503 || 
          errorStatus === '503' ||
          errorMessage.includes('503') ||
          errorMessage.includes('UNAVAILABLE') ||
          errorMessage.includes('high demand') ||
          errorMessage.includes('Resource has been exhausted') ||
          errorMessage.includes('overloaded');

        if (isUnavailable && attempts < maxAttempts) {
          console.warn(`Model ${modelName} unavailable. Retrying in ${delay}ms... (Attempt ${attempts}/${maxAttempts})`);
          await new Promise((resolve) => setTimeout(resolve, delay));
          delay *= 2;
        } else {
          console.warn(`Model ${modelName} failed on attempt ${attempts}/${maxAttempts} with error:`, errorMessage);
          break; // Switch to the next model in the fallback list
        }
      }
    }
  }

  throw lastError || new Error('Failed to generate content after trying multiple fallback models.');
}

// Official news from the Income Tax portal's RSS feed, fetched by the server from one fixed URL
// (no user input reaches the request) and cached for an hour. Stale items are served if the portal is down.
let cachedNews: NewsItem[] = [];
let lastNewsFetchTime = 0;
let newsInFlight: Promise<void> | null = null;
const CACHE_DURATION_MS = 3600000; // 1 hour
const MAX_FEED_BYTES = 2 * 1024 * 1024;

async function refreshNews() {
  const response = await fetch(NEWS_FEED_URL, {
    signal: AbortSignal.timeout(8000),
    headers: { 'User-Agent': 'TaxSense/1.0 (+news ticker)', Accept: 'application/rss+xml, application/xml' },
  });
  if (!response.ok) throw new Error(`Feed returned ${response.status}`);
  if (Number(response.headers.get('content-length') || 0) > MAX_FEED_BYTES) throw new Error('Feed too large');
  const xml = (await response.text()).slice(0, MAX_FEED_BYTES);
  const items = parseOfficialNews(xml);
  if (items.length === 0) throw new Error('Feed had no usable items');
  cachedNews = items;
  lastNewsFetchTime = Date.now();
}

async function financeNewsHandler(_req: any, res: any) {
  if (Date.now() - lastNewsFetchTime >= CACHE_DURATION_MS) {
    newsInFlight ??= refreshNews()
      .catch((err) => console.warn('Official news feed unavailable:', err?.message || err))
      .finally(() => { newsInFlight = null; });
    await newsInFlight;
  }
  res.set('Cache-Control', 'public, max-age=900');
  res.json({ success: cachedNews.length > 0, news: cachedNews, source: 'https://www.incometax.gov.in/iec/foportal/latest-news' });
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  if (isProd) app.set('trust proxy', 1); // real client IP behind one hosting proxy, for rate limiting
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
    // Production only: the Vite dev server injects inline scripts for hot reload.
    if (isProd) res.set('Content-Security-Policy', CSP);
    next();
  });
  app.use(express.json({ limit: '200kb' }));
  app.use('/api', sameOriginOnly);
  app.use(['/api/chat', '/api/extract', '/api/extract-pdf', '/api/parse-portfolio', '/api/finance-news'], rateLimit);

  // API: Health Check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // API: Generate Indian Finance and Tax News Ticker items
  app.get('/api/finance-news', financeNewsHandler);

  // API: Extract PDF Text
  app.post('/api/extract-pdf', upload.single('file'), async (req: any, res: any) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Upload a PDF file (max 10 MB).' });
        return;
      }

      let text = '';
      try {
        const parser = new PDFParse({ data: req.file.buffer });
        const pdfData = await parser.getText();
        text = pdfData.text || '';
      } catch (parseError) {
        console.warn('Local PDFParse failed, trying Gemini API fallback:', parseError);
      }

      // If local extraction resulted in no text, empty, or too short, use Gemini as an OCR fallback
      if (!text || text.trim().length < 50) {
        console.log('Falling back to Gemini to extract text from PDF...');
        const response = await generateContentWithRetryAndFallback({
          contents: [
            {
              inlineData: {
                data: req.file.buffer.toString('base64'),
                mimeType: 'application/pdf'
              }
            },
            'Please extract and transcribe all the visible text from this document as plain text. Do not summarize or explain, output the full raw text content of the Form 16 document.'
          ]
        });
        text = response.text || '';
      }

      if (!text || text.trim().length === 0) {
        throw new Error('Could not extract any text from the PDF.');
      }

      res.json({ text });
    } catch (error: any) {
      console.error('PDF parsing failed:', error);
      res.status(422).json({ error: 'Could not read PDF. Try copying and pasting the text instead.' });
    }
  });

  // API: Extract Portfolio Capital Gains Information
  app.post('/api/parse-portfolio', async (req, res) => {
    try {
      const { text } = req.body;
      if (!text || typeof text !== 'string') {
        res.status(400).json({ error: 'File content is required.' });
        return;
      }

      const prompt = `You are an expert Indian tax assistant. We have a CSV/text capital gains statement of stock/mutual fund transactions.
Analyze the following text content of the ledger and calculate the total Short-Term Capital Gains (STCG) and total Long-Term Capital Gains (LTCG).
If there are individual transactions, sum them up. If there is a summary section (e.g. "STCG Total", "Realized LTCG", "Short Term", "Long Term"), use those values.
Note: STCG applies to short term gains, LTCG to long term. Round values to nearest integer.
Return ONLY a JSON object with this exact structure:
{
  "stcg": number,
  "ltcg": number,
  "confidence": number (0 to 1),
  "explanation": "brief description of how you extracted the values"
}

Ledger content:
${text.slice(0, 15000)}
`;

      const response = await generateContentWithRetryAndFallback({
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              stcg: { type: Type.INTEGER },
              ltcg: { type: Type.INTEGER },
              confidence: { type: Type.NUMBER },
              explanation: { type: Type.STRING }
            },
            required: ['stcg', 'ltcg']
          }
        }
      });

      const responseText = response.text?.trim() || '{}';
      const result = sanitizePortfolio(JSON.parse(responseText));
      res.json(result);
    } catch (err: any) {
      console.error('Gemini portfolio parsing failed:', err);
      res.status(500).json({ error: 'Could not read this statement. Check the file and try again.' });
    }
  });

  // API: Extract Form 16 Information
  app.post('/api/extract', async (req, res) => {
    try {
      const { text } = req.body;
      if (!text || typeof text !== 'string') {
        res.status(400).json({ error: 'Text content from Form 16 is required.' });
        return;
      }
      if (text.length > 60000) {
        res.status(413).json({ error: 'This text is too long. Paste only Part B of Form 16.' });
        return;
      }

      // Query Gemini model for structured tax extraction with automatic fallback/retry
      const response = await generateContentWithRetryAndFallback({
        contents: `Please extract standard tax parameters from the following Form 16 text and return it strictly as JSON according to the schema.
        Extract ALL deduction fields visible in Part B of the Form 16. For any field not explicitly present in the document, return null — do not guess or assume values.
        Look for standard terms:
        - "Gross Salary" or "Section 17(1)" or "Salary as per provisions contained in section 17(1)" for gross salary.
        - "HRA" or "House Rent Allowance" or "10(13A)" for HRA exemption.
        - "Standard Deduction" or "Section 16(ia)" for standard deduction (usually 50,000 in old regimes).
        - "80C" or "Provident Fund" or "PPF" or "ELSS" or "Life Insurance" or "Section 80C" for 80C.
        - "80D" or "Health Insurance" or "Section 80D" for 80D.
        - "80CCD(1B)" or "NPS" for standalone NPS.
        - "80E" or "Education Loan" for education loan interest.
        - "80G" or "Donation" or "Charitable" for charitable donations.
        - "80TTA" or "Savings Bank Interest" for 80TTA.
        - "Section 24" or "24(b)" or "Interest on Borrowed Capital" or "Home Loan Interest" for section 24b.
        - "Basic" or "Basic Salary" or "Basic Pay" for basicSalary.
        - "Other Income" or "Income from Other Sources" or "Section 56" for otherIncome.
        - "TDS" or "Tax Deducted at Source" or "Total tax deducted" or "Section 192" for TDS.

        Here is the Form 16 text:
        ${text}
        `,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              assessmentYear: { type: Type.STRING, description: 'The assessment year e.g. "2025-26"' },
              grossSalary: { type: Type.INTEGER, description: 'Gross Salary amount in INR' },
              hraExemption: { type: Type.INTEGER, description: 'HRA exemption amount computed and shown in Form 16 Part B.', nullable: true },
              ltaExemption: { type: Type.INTEGER, description: 'LTA exemption in INR', nullable: true },
              otherIncome: { type: Type.INTEGER, description: 'Any other income declared.', nullable: true },
              deduction80C: { type: Type.INTEGER, description: 'Total 80C deductions (EPF+PPF+ELSS+LIC+home loan principal). Cap ₹1,50,000.', nullable: true },
              deduction80D: { type: Type.INTEGER, description: 'Health insurance premium paid. Cap ₹25,000 self / ₹50,000 parents.', nullable: true },
              deduction80CCD1B: { type: Type.INTEGER, description: 'Standalone NPS contribution under 80CCD(1B). Cap ₹50,000.', nullable: true },
              deduction80E: { type: Type.INTEGER, description: 'Education loan interest paid under Section 80E.', nullable: true },
              deduction80G: { type: Type.INTEGER, description: 'Charitable donations under Section 80G.', nullable: true },
              deduction80TTA: { type: Type.INTEGER, description: 'Savings bank interest under 80TTA. Cap ₹10,000.', nullable: true },
              section24b: { type: Type.INTEGER, description: 'Home loan interest under Section 24(b). Cap ₹2,00,000.', nullable: true },
              basicSalary: { type: Type.INTEGER, description: 'Basic salary component.', nullable: true },
              tdsDeducted: { type: Type.INTEGER, description: 'Tax Deducted at Source (TDS) in INR', nullable: true },
              employerName: { type: Type.STRING, description: 'Name of the employer company', nullable: true },
              pfContribution: { type: Type.INTEGER, description: 'Provident Fund (PF) contribution amount', nullable: true }
            },
            required: ['grossSalary'],
          },
        },
      });

      const jsonStr = response.text?.trim() || '{}';
      const parsedData = sanitizeForm16(JSON.parse(jsonStr));

      res.json({ success: true, data: parsedData });
    } catch (error: any) {
      console.error('Error during extraction:', error);
      res.status(500).json({ error: 'Could not read this Form 16. Check the text and try again.' });
    }
  });

  // API: Conversational Agent Turns
  app.post('/api/chat', async (req, res) => {
    try {
      const { messages, taxData, chatHistory } = req.body;
      
      const resolvedMessages = messages || chatHistory;
      if (!resolvedMessages || !Array.isArray(resolvedMessages)) {
        res.status(400).json({ error: 'Conversation messages array is required.' });
        return;
      }

      // Figures go into the system prompt: numbers only, form type from a fixed list
      const resolvedTaxData = sanitizeChatTaxData(taxData);

      // We append a custom instructions system prompt that incorporates user's actual figures!
      const stcg = Number(resolvedTaxData?.stcg) || 0;
      const ltcg = Number(resolvedTaxData?.ltcg) || 0;
      const calculatedFormType = (stcg > 0 || ltcg > 0) ? 'ITR-2' : (resolvedTaxData?.formType || 'ITR-1');

      const systemInstruction = `You are the TaxSense assistant. You help with Indian Income Tax filing for individuals for AY 2026-27.
      Your core mission is to help taxpayers understand old vs new tax regimes, optimize their deductions under Chapter VI-A, and route them correctly through ITR workflows:
      - **ITR-1 (Sahaj)**: For individuals with salary income, one house property, other sources (interest etc.), and total income up to ₹50 Lakhs.
      - **ITR-2**: Automatically upgraded when Capital Gains (short-term/long-term gains from stocks, mutual funds, crypto, or other investments) or multiple house properties are present.

      User's Active Filing Status:
      - Current Routed Form: **${calculatedFormType}** ${calculatedFormType === 'ITR-2' ? '(Upgraded due to Capital Gains / Investments)' : '(Salaried / Simple Income)'}

      Keep answers clear, concise, objective, encouraging, and highly structured. 
      
      FORMATTING GUIDELINE (CRITICAL):
      - Whenever presenting comparison of figures, tax regime breakdowns, lists of values, or numeric summaries (e.g., Gross Salary, Standard Deduction, Taxable Income, or Net Tax Liability under New vs Old regime), you MUST present it as a clean Markdown table with tabular columns (e.g. | Component | New Tax Regime (Default) | Old Tax Regime |).
      - Do not output tabular info as raw lists or bullet text if a table can be used.
      - Use standard Markdown bullets (* or -) for other lists.
      - Never leave raw, untidy lines. Align table columns cleanly.
      
      NEVER invent or state regulations that don't exist. Reference exact sections of the Income Tax Act when applicable (e.g., standard deduction of Section 16(ia) of ₹50,000 for old / ₹75,000 for new regime, 80C limit of ₹1.5L, 80CCD(1B) up to ₹50k, 80CCD(2), 80D up to ₹25k/₹50k, 80DD, 80U, 80DDB, 80E, 80EEA, 80G, 80GG, 80TTA up to ₹10k, 80TTB up to ₹50k, 87A rebate).
      
      Here are the user's active, real-time tax figures for AY 2026-27:
      - Assessment Year: AY 2026-27 (Financial Year 2025-26)
      - Form Type: ${calculatedFormType}
      - Gross Salary: ₹${resolvedTaxData?.grossSalary?.toLocaleString('en-IN') || '0'}
      - HRA Exemption: ₹${resolvedTaxData?.hraExemption?.toLocaleString('en-IN') || '0'}
      - Standard Deduction (Old): ₹50,000 (fixed)
      - Standard Deduction (New): ₹75,000 (fixed for FY 2025-26 / Budget 2025 update)
      - Other Income (FD/Interest): ₹${resolvedTaxData?.otherIncome?.toLocaleString('en-IN') || '0'}
      
      Claimed Chapter VI-A Deductions:
      - Section 80C/80CCC/80CCD(1) (EPF, PPF, ELSS, Life Insurance, principal home loan): ₹${resolvedTaxData?.deduction80C?.toLocaleString('en-IN') || '0'} (Combined limit: ₹1.5 Lakhs)
      - Section 80CCD(1B) (Standalone Employee NPS): ₹${resolvedTaxData?.deduction80CCD1B?.toLocaleString('en-IN') || '0'} (Max ₹50,000)
      - Section 80CCD(2) (Employer NPS Contribution): ₹${resolvedTaxData?.deduction80CCD2?.toLocaleString('en-IN') || '0'} (Deductible under both Old & New regime up to 10% of salary)
      - Section 80D (Health Insurance Premium): ₹${resolvedTaxData?.deduction80D?.toLocaleString('en-IN') || '0'} (Max ₹25,000 self / ₹50,000 senior citizen)
      - Section 80DD/80U (Disability support/Self disability): ₹${((resolvedTaxData?.deduction80DD || 0) + (resolvedTaxData?.deduction80U || 0))?.toLocaleString('en-IN') || '0'} (Max ₹75,000 standard / ₹1,25,000 severe)
      - Section 80DDB (Specified diseases like cancer): ₹${resolvedTaxData?.deduction80DDB?.toLocaleString('en-IN') || '0'} (Max ₹40,000 standard / ₹1,00,000 senior)
      - Section 80E (Education Loan Interest): ₹${resolvedTaxData?.deduction80E?.toLocaleString('en-IN') || '0'} (Fully deductible, no upper limit, up to 8 years)
      - Section 80EE/80EEA (Additional first-time home buyer interest): ₹${resolvedTaxData?.deduction80EEA?.toLocaleString('en-IN') || '0'} (Max ₹1.5 Lakhs)
      - Section 80G (Charitable Donations): ₹${resolvedTaxData?.deduction80G?.toLocaleString('en-IN') || '0'} (50% or 100% eligibility rules)
      - Section 80GG (Rent paid without HRA): ₹${resolvedTaxData?.deduction80GG?.toLocaleString('en-IN') || '0'} (Capped at ₹5,000/month = ₹60,000/year)
      - Section 80TTA/80TTB (Savings interest exemption): ₹${(resolvedTaxData?.deduction80TTB || resolvedTaxData?.deduction80TTA || 0)?.toLocaleString('en-IN') || '0'} (TTA standard ₹10k max / TTB senior ₹50k max)
      - Section 24b Home Loan Interest: ₹${resolvedTaxData?.section24b?.toLocaleString('en-IN') || '0'} (Max ₹2 Lakhs)
      - Tax Deducted at Source (TDS): ₹${resolvedTaxData?.tdsDeducted?.toLocaleString('en-IN') || '0'}

      Portfolio & Capital Gains (ITR-2):
      - Short-Term Capital Gains (STCG, Section 111A): ₹${stcg.toLocaleString('en-IN')} (Taxed at flat 20% on listed equity under Union Budget 2024)
      - Long-Term Capital Gains (LTCG, Section 112A): ₹${ltcg.toLocaleString('en-IN')} (Taxed at flat 12.5% after ₹1.25 Lakhs annual exemption ceiling)

      Be hyper-personalized!
      - If user is on ITR-2, congratulate them on portfolio sync, explain that simple ITR-1 (Sahaj) does not permit capital gains reporting, and advise them on how the 20% STCG and 12.5% LTCG (after ₹1.25L exemption) are taxed separately from slab rates.
      - Check if they have maxed out 80C (₹1,50,000). If not, suggest options like PPF, EPF, ELSS, or LIC.
      - Recommend New vs Old based on their numbers. Present New Regime with ₹75,000 standard deduction + 80CCD(2), and contrast it with Old regime which allows standard 80C, 80D, HRA etc.
      - Keep responses friendly but professional. Maintain a high-trust, financial-grade tone. Do not use sales hype.`;

      // Map messages to Gemini contents: last 20 turns, text only, each capped
      const contents = resolvedMessages
        .filter((msg: any) => msg && typeof msg.content === 'string')
        .slice(-20)
        .map((msg: any) => ({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content.slice(0, 4000) }],
        }));
      if (contents.length === 0) {
        res.status(400).json({ error: 'Conversation messages array is required.' });
        return;
      }

      // Generate conversational turn with automatic fallback/retry
      const response = await generateContentWithRetryAndFallback({
        contents,
        config: {
          systemInstruction,
          temperature: 0.7,
        },
      });

      res.json({
        success: true,
        reply: stripRemoteImages(response.text || '') || `I am here to help you file your ${calculatedFormType}. Please ask me any questions about your tax slabs, deductions, or capital gains!`,
      });
    } catch (error: any) {
      console.error('Error during chat:', error);
      res.status(500).json({ error: 'The assistant is unavailable right now. Please try again in a minute.' });
    }
  });

  // Vite static middleware serving or production fallback
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // Single-page app with one route: anything else is a real 404 (the app shows its start screen).
    app.get('*', (req, res) => {
      res.status(req.path === '/' ? 200 : 404).sendFile(path.join(distPath, 'index.html'));
    });
  }

  const HOST = process.env.HOST || (isProd ? '0.0.0.0' : '127.0.0.1');
  app.listen(PORT, HOST, () => {
    console.log(`TaxSense server running on http://${HOST}:${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
  });
}

startServer();
