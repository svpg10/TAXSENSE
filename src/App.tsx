import React, { useState } from 'react';
import { motion } from 'motion/react';
import { TaxData } from './types';
import { TAX_CONFIG } from './config';
import { calculateTax, formatINR, buildTaxData } from './utils/taxCalculator';
import { parseForm16, askGeminiConsent, redactPII } from './utils/localForm16';
import DeductionCard from './components/DeductionCard';
import RegimeComparison from './components/RegimeComparison';
import ChatInterface from './components/ChatInterface';
import ExtractionConfirm from './components/ExtractionConfirm';
import ExportControl from './components/ExportControl';
import FilingGuide from './components/FilingGuide';
import Form16Import from './components/Form16Import';
import { FinanceNewsTicker } from './components/FinanceNewsTicker';
import { PortfolioSync } from './components/PortfolioSync';
import { useTaxStore, useTaxStoreHydrated } from './store/useTaxStore';
import LandingPage from './components/LandingPage';
import GuidelinesInfoBar from './components/GuidelinesInfoBar';
import { Guilloche } from './components/Guilloche';
// One step of the return, in order. The number is the form's own sequence, labelled like the landing sections.
const Step: React.FC<{ n: number; id: string; label: string; title: string; note?: string; tinted?: boolean; children: React.ReactNode }> =
  ({ n, id, label, title, note, tinted, children }) => (
  <section id={id} aria-labelledby={`${id}-title`}
    className={`relative isolate py-12 md:py-16 scroll-mt-4 ${tinted ? 'band-tint' : 'border-t-2 border-ink-900 first:border-t-0'}`}>
    <p className="survey-label"><span className="text-brand-600 mr-3">{String(n).padStart(2, '0')}</span>{label}</p>
    <h2 id={`${id}-title`} className="mt-3 font-display text-[26px] md:text-[32px] font-semibold leading-tight text-ink-900">{title}</h2>
    {note && <p className="mt-2 text-ink-500 max-w-[62ch]">{note}</p>}
    <div className="mt-8">{children}</div>
  </section>
);

const MoneyField: React.FC<{ id: string; label: string; hint: string; value: number; onChange: (v: string) => void }> = ({ id, label, hint, value, onChange }) => (
  <div>
    <label htmlFor={id} className="block font-medium text-ink-800">{label}</label>
    <div className="mt-1.5 flex items-baseline gap-2 bg-field rounded-md px-3 focus-within:ring-2 focus-within:ring-brand-500">
      <span className="figure text-ink-500 text-lg" aria-hidden>₹</span>
      <input id={id} type="text" inputMode="numeric" value={value ? value.toLocaleString('en-IN') : ''} placeholder="0"
        onChange={(e) => onChange(e.target.value)}
        className="figure w-full bg-transparent py-2.5 text-xl text-ink-900 outline-none placeholder:text-ink-300" />
    </div>
    <p className="mt-1 text-sm text-ink-500">{hint}</p>
  </div>
);

export default function App() {
  const hydrated = useTaxStoreHydrated();
  const [isFilingGuideOpen, setIsFilingGuideOpen] = useState(false);

  // Load centralized store values and modifiers
  const incomeProfile = useTaxStore((state) => state.incomeProfile);
  const confirmedDeductions = useTaxStore((state) => state.confirmedDeductions);
  const setIncomeProfile = useTaxStore((state) => state.setIncomeProfile);
  const updateDeduction = useTaxStore((state) => state.updateDeduction);
  const addChatMessage = useTaxStore((state) => state.addChatMessage);
  const setIsStoreExtracting = useTaxStore((state) => state.setIsExtracting);
  const clearSession = useTaxStore((state) => state.clearSession);
  const formType = useTaxStore((state) => state.formType);
  const setFormType = useTaxStore((state) => state.setFormType);
  const multiHouse = useTaxStore((state) => state.multiHouse);
  const setMultiHouse = useTaxStore((state) => state.setMultiHouse);
  const foreignAssets = useTaxStore((state) => state.foreignAssets);
  const setForeignAssets = useTaxStore((state) => state.setForeignAssets);
  const currentStep = useTaxStore((state) => state.currentStep);
  const setStep = useTaxStore((state) => state.setStep);

  // Form 16 extraction UI state
  const [extractedData, setExtractedData] = useState<Partial<TaxData> | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [showConfirmScreen, setShowConfirmScreen] = useState(false);

  // Derive taxData state from Zustand store for calculations and reviews
  const taxData: TaxData = buildTaxData(incomeProfile, confirmedDeductions);

  // Handle manually inputting salary/interest/TDS
  const handleNumericChange = (key: 'grossSalary' | 'otherIncome' | 'tdsDeducted', value: string | number) => {
    const valStr = typeof value === 'number' ? value.toString() : value;
    const cleaned = valStr.replace(/[^0-9]/g, '');
    const valNum = parseInt(cleaned) || 0;
    setIncomeProfile({ [key]: Math.max(0, valNum) });
  };

  // Triggers when raw Form 16 text is parsed
  const handleForm16TextProcessing = async (text: string) => {
    // 1. Read it on this device. The user checks every value on the confirm screen.
    const local = parseForm16(text);
    if (local) {
      setExtractedData(local);
      setShowConfirmScreen(true);
      return;
    }
    // 2. Only with the user's yes: send the text, identifiers removed, to Gemini.
    if (!askGeminiConsent('We could not read this Form 16 on your device. Send its text (name, PAN, TAN and contact details removed) to Google Gemini to read the figures?')) {
      return;
    }
    try {
      setIsExtracting(true);
      setIsStoreExtracting(true);
      setShowConfirmScreen(true);
      setExtractedData(null); // Reset previous extraction

      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: redactPII(text) }),
      });

      const result = await response.json();
      if (result.success && result.data) {
        setExtractedData(result.data);
      } else {
        throw new Error(result.error || 'Failed to extract Form 16 details.');
      }
    } catch (err: any) {
      console.error(err);
      alert(`Extraction failed: ${err.message || 'Please check the file layout and try again.'}`);
      setShowConfirmScreen(false);
    } finally {
      setIsExtracting(false);
      setIsStoreExtracting(false);
    }
  };

  // Triggers when user accepts extracted Form 16 details
  const handleConfirmExtraction = (confirmedData: TaxData) => {
    // 1. Sync values back to store
    setIncomeProfile({
      grossSalary: confirmedData.grossSalary,
      tdsDeducted: confirmedData.tdsDeducted,
      otherIncome: confirmedData.otherIncome,
    });
    updateDeduction('80C', confirmedData.deduction80C);
    updateDeduction('80D', confirmedData.deduction80D);
    updateDeduction('HRA exemption', confirmedData.hraExemption);

    setShowConfirmScreen(false);

    // 2. Append rich notification message to store chat history
    const successMsg = {
      role: 'assistant' as const,
      content: `**Form 16 values applied**

I have synchronized the extracted values into your active tax calculator:
- **Gross Salary**: ${formatINR(confirmedData.grossSalary)}
- **HRA Exemption**: ${formatINR(confirmedData.hraExemption)}
- **TDS Deposited**: ${formatINR(confirmedData.tdsDeducted)}
- **Sec 80C Deductions**: ${formatINR(confirmedData.deduction80C)}
- **Sec 80D Deductions**: ${formatINR(confirmedData.deduction80D)}

According to my calculations, the optimal regime for you is the **${calculateTax(confirmedData).recommendedRegime === 'NEW' ? 'New Tax Regime' : 'Old Tax Regime'}** which saves you **${formatINR(calculateTax(confirmedData).savings)}**. 

Ask me anything about these numbers or how we can file your ITR-1 Sahaj based on this.`,
    };
    addChatMessage(successMsg);
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <p className="text-ink-500">Opening your figures</p>
      </div>
    );
  }

  if (currentStep === 'HOME') {
    return <LandingPage onStart={() => setStep('LANDING')} />;
  }

  const checks = [
    { id: 'chk-itr-high-salary', label: 'My total income is over ₹50 lakh', checked: taxData.grossSalary > 5000000,
      onChange: (c: boolean) => handleNumericChange('grossSalary', c ? 5100000 : 850000) },
    { id: 'chk-itr-capgains', label: 'I sold shares, mutual funds, gold or property this year', checked: taxData.stcg > 0 || taxData.ltcg > 0,
      onChange: (c: boolean) => setIncomeProfile(c ? { stcg: 45000, ltcg: 165000 } : { stcg: 0, ltcg: 0 }) },
    { id: 'chk-itr-multi-house', label: 'I own more than one house', checked: multiHouse, onChange: setMultiHouse },
    { id: 'chk-itr-foreign', label: 'I am a company director, or hold unlisted shares or foreign assets', checked: foreignAssets, onChange: setForeignAssets },
  ];

  const result = calculateTax(taxData);
  const best = result.recommendedRegime === 'NEW' ? result.newRegime : result.oldRegime;

  return (
    <div id="taxsense-app" className="min-h-screen bg-white text-ink-900 flex flex-col antialiased overflow-x-clip">
      <header id="app-header" className="bg-paper-tax border-b-[3px] border-double border-ink-900">
        <div className="max-w-[1120px] mx-auto px-5 md:px-8 min-h-[64px] md:min-h-[76px] grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <button id="btn-open-filing-guide" type="button" onClick={() => setIsFilingGuideOpen(true)} className="masthead-link justify-self-start cursor-pointer">
            {formType} checklist
          </button>
          <button type="button" onClick={() => setStep('HOME')} aria-label="TaxSense home"
            className="font-display text-[24px] md:text-[28px] font-semibold tracking-tight text-ink-900 cursor-pointer">
            Tax<span className="text-brand-600">Sense</span>
          </button>
          <button id="btn-reset-session" type="button"
            onClick={() => { if (window.confirm('Delete all your figures and chat from this browser and start again?')) clearSession(); }}
            className="masthead-link justify-self-end hover:!text-stamp cursor-pointer">
            Start over
          </button>
        </div>
      </header>
      <FinanceNewsTicker />

      {/* Intro on stamp paper, with the landing page's rosette turning faintly behind it */}
      <div className="relative overflow-hidden bg-paper-tax border-b border-ink-900/10">
        <Guilloche className="guilloche-spin absolute -right-[40%] md:-right-[8%] top-1/2 -translate-y-1/2 w-[110%] md:w-[44%] aspect-square text-brand-300 opacity-50 pointer-events-none" />
        <div className="relative max-w-[1040px] mx-auto px-5 md:px-8 py-10 md:py-14">
          <p className="survey-label">For salaried employees in India</p>
          <h1 className="mt-3 font-display text-[34px] md:text-[48px] font-semibold tracking-tight leading-[1.05]">Your return for AY {TAX_CONFIG.assessmentYear}</h1>
          <p className="mt-3 text-lg text-ink-600 max-w-[52ch]">Six short steps. Your figures are saved in this browser only, and you can start over at any time.</p>
        </div>
      </div>

      <div className="flex-1 w-full max-w-[1040px] mx-auto px-5 md:px-8">
        {/* Arriving from the landing page: the form settles in once */}
        <motion.main className="min-w-0" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: 'easeOut' }}>
          {showConfirmScreen && (
            <div id="confirm-overlay" className="pt-4">
              <ExtractionConfirm
                extractedData={extractedData}
                onConfirm={handleConfirmExtraction}
                onCancel={() => setShowConfirmScreen(false)}
                isProcessing={isExtracting}
              />
            </div>
          )}

          <Step n={1} id="step-income" label="Income" title="How much did you earn?" note="Type the figures from your Form 16, or let TaxSense read the PDF on this device.">
            <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-x-10 gap-y-8">
              <div className="space-y-6">
                <div>
                  <MoneyField id="input-gross-salary" label="Gross salary for the year" hint="Before standard deduction and HRA"
                    value={taxData.grossSalary} onChange={(v) => handleNumericChange('grossSalary', v)} />
                  <input type="range" min="200000" max="3000000" step="25000" value={taxData.grossSalary}
                    aria-label="Gross salary slider"
                    onChange={(e) => handleNumericChange('grossSalary', e.target.value)}
                    className="w-full accent-brand-600 mt-3 cursor-pointer" />
                </div>
                <MoneyField id="input-other-income" label="Interest and dividends" hint="Savings account, FDs, dividends"
                  value={taxData.otherIncome} onChange={(v) => handleNumericChange('otherIncome', v)} />
                <MoneyField id="input-tds-deducted" label="Tax already deducted (TDS)" hint="From Part A of Form 16, or Form 26AS"
                  value={taxData.tdsDeducted} onChange={(v) => handleNumericChange('tdsDeducted', v)} />
              </div>
              <div id="form16-import-hub">
                <Form16Import onFileUpload={handleForm16TextProcessing} />
              </div>
            </div>
          </Step>

          <Step n={2} id="step-form" label="Return form" title="Which return do you file?" note="Tick anything that applies. Most salaried people file ITR-1.">
            <ul className="space-y-1 max-w-[62ch]">
              {checks.map((c) => (
                <li key={c.id}>
                  <label htmlFor={c.id} className="flex items-start gap-3 py-2 cursor-pointer text-ink-800">
                    <input id={c.id} type="checkbox" checked={c.checked} onChange={(e) => c.onChange(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-brand-600 cursor-pointer shrink-0" />
                    <span>{c.label}</span>
                  </label>
                </li>
              ))}
            </ul>
            <p className={`mt-5 pl-4 border-l-4 max-w-[62ch] ${formType === 'ITR-2' ? 'border-[#b7791f]' : 'border-brand-600'}`}>
              {formType === 'ITR-2' ? (
                <><strong className="font-semibold">You file ITR-2.</strong> Capital gains, income over ₹50 lakh or a second house moves you off ITR-1. The steps below cover it.</>
              ) : (
                <><strong className="font-semibold">You can file ITR-1 (Sahaj).</strong> It is the short form for salary, one house and interest income.</>
              )}{' '}
              <button id="btn-open-filing-guide-card" type="button" onClick={() => setIsFilingGuideOpen(true)}
                className="text-brand-600 underline underline-offset-2 hover:text-brand-800 cursor-pointer">See the {formType} checklist</button>
            </p>
          </Step>

          <Step n={3} id="step-deductions" label="Deductions" title="What can you claim?" note="Money you put into savings, insurance, rent and loans that lowers your tax. Only the old regime uses most of them.">
            <DeductionCard />
          </Step>

          <Step n={4} id="step-gains" label="Capital gains" title="Did you sell shares or mutual funds?" note="Skip this if you sold nothing this year.">
            <PortfolioSync />
          </Step>

          <Step n={5} tinted id="your-tax" label="Result" title="Your tax" note="Both regimes, worked out from everything above.">
            <div className="space-y-12">
              <RegimeComparison />
              <ExportControl />
            </div>
          </Step>

          <Step n={6} id="step-ask" label="Questions" title="Ask about your return" note="Answers use your figures above. Nothing is sent until you agree.">
            <ChatInterface onFileUpload={handleForm16TextProcessing} />
          </Step>

          <section className="pb-16">
            <GuidelinesInfoBar />
          </section>
        </motion.main>

      </div>

      <footer className="border-t-[3px] border-double border-ink-900 py-8">
        <div className="max-w-[1040px] mx-auto px-5 md:px-8 grid md:grid-cols-[1fr_auto] gap-4 md:gap-12 items-start">
          <p className="max-w-[620px] text-sm text-ink-500">
            Your figures stay in this browser. TaxSense is an independent tool, not affiliated with the Income Tax Department.
            It gives an estimate, not tax advice.
          </p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 text-sm font-medium">
            <a href="/privacy.html" className="min-h-11 inline-flex items-center underline decoration-ink-900/20 underline-offset-4 hover:text-brand-600">Privacy</a>
            <a href="https://www.incometax.gov.in/" target="_blank" rel="noopener noreferrer" className="min-h-11 inline-flex items-center underline decoration-ink-900/20 underline-offset-4 hover:text-brand-600">Income Tax portal</a>
          </nav>
        </div>
      </footer>

      {/* Phones: the result lives at the end of the page, so keep the answer in view */}
      <a href="#your-tax" className="lg:hidden sticky bottom-0 z-40 bg-ink-900 text-white px-5 py-3 flex items-baseline justify-between gap-3">
        <span>Your tax, {result.recommendedRegime === 'NEW' ? 'new' : 'old'} regime</span>
        <span className="figure text-xl font-semibold">{formatINR(best.totalTaxPayable)}</span>
      </a>

      <FilingGuide isOpen={isFilingGuideOpen} onClose={() => setIsFilingGuideOpen(false)} />
    </div>
  );
}
