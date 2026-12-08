import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check, CircleAlert, Lock, Scale, Wallet, FileText } from 'lucide-react';
import { calculateTax, formatINR } from '../utils/taxCalculator';
import { TAX_CONFIG } from '../config';
import { Guilloche } from './Guilloche';

interface LandingPageProps {
  onStart: () => void;
}

// A real calculation for a sample salaried profile, shown as the example result.
const SAMPLE = { grossSalary: 1480000, hraExemption: 120000, deduction80C: 150000, deduction80D: 25000, otherIncome: 18000 };
const sample = calculateTax({
  assessmentYear: TAX_CONFIG.assessmentYear, ltaExemption: 0, deduction80TTA: 10000, deduction80G: 0,
  section24b: 0, tdsDeducted: 160000, standardDeductionOld: TAX_CONFIG.standardDeductionOld,
  standardDeductionNew: TAX_CONFIG.standardDeductionNew, ...SAMPLE,
});
const bestIsNew = sample.recommendedRegime === 'NEW';

const TRUST = [
  { icon: Lock, title: 'Private:', body: 'your Form 16 is read on your device and never saved on a server. Start over and it is gone.' },
  { icon: Scale, title: 'Exact:', body: `every figure follows the slabs and limits for AY ${TAX_CONFIG.assessmentYear}.` },
  { icon: Wallet, title: 'Free:', body: 'no account, no sign-up, nothing to pay.' },
];

const STEPS = [
  { title: 'Upload your Form 16.', body: 'Salary, TDS and deductions are filled in from the PDF. You check every figure before it is used.' },
  { title: 'Compare both regimes.', body: 'Your tax under the old and the new regime, line by line, with the slabs that apply to you.' },
  { title: 'Find what you missed.', body: 'See how much of each deduction limit you have used, and what claiming the rest would save.' },
];

const CHECKS = [
  ['80C', 'PF, PPF, ELSS, life insurance, home loan principal', 'Up to ₹1,50,000'],
  ['80D', 'Health insurance for you and your parents', 'Up to ₹25,000 each, ₹50,000 if senior'],
  ['80CCD(1B)', 'Your own NPS contribution, over and above 80C', 'Up to ₹50,000'],
  ['10(13A)', 'House rent allowance, if you pay rent', 'Lowest of three amounts'],
  ['24(b)', 'Interest on a home loan for the house you live in', 'Up to ₹2,00,000'],
  ['80CCD(2)', 'Your employer’s NPS contribution', '10% of basic old, 14% new'],
];

const COMPARE = [
  ['Standard deduction', formatINR(TAX_CONFIG.standardDeductionOld), formatINR(TAX_CONFIG.standardDeductionNew)],
  ['80C, 80D, HRA, home loan', 'Allowed', 'Not allowed'],
  ['No tax (87A rebate) up to', '₹5,00,000 income', '₹12,00,000 income'],
  ['Employer NPS, 80CCD(2)', '10% of basic', '14% of basic'],
];

const reveal = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-80px' },
  transition: { duration: 0.4, ease: 'easeOut' },
} as const;

export default function LandingPage({ onStart }: LandingPageProps) {
  const reduce = useReducedMotion();
  const [leaving, setLeaving] = React.useState(false);

  // Entering the app: the rosette presses down like a stamp, the page lifts away, then the app opens.
  const start = () => {
    if (reduce) return onStart();
    setLeaving(true);
    setTimeout(onStart, 1100);
  };

  const Cta = ({ light }: { light?: boolean }) => (
    <div className="flex flex-col items-start gap-3 mt-8">
      <button
        type="button"
        onClick={start}
        className={`inline-flex items-center gap-2.5 min-h-14 px-7 text-lg font-medium rounded-[10px] transition-colors cursor-pointer ${
          light ? 'bg-white text-ink-900 hover:bg-brand-100' : 'bg-brand-600 text-white hover:bg-brand-700'
        }`}
      >
        <FileText className="w-5 h-5" strokeWidth={1.75} aria-hidden />
        Start with my Form 16
      </button>
      <p className={`text-sm ${light ? 'text-white/70' : 'text-ink-500'}`}>PDF or typed figures, read on your device, never stored</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper-tax text-ink-900 antialiased overflow-x-clip">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 bg-white px-4 py-2 rounded">Skip to content</a>

      {/* Masthead: centred name between two quiet links, over a double rule */}
      <header className="border-b-[3px] border-double border-ink-900">
        <div className="max-w-[1120px] mx-auto px-5 md:px-8 min-h-[72px] md:min-h-[88px] grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <a href="#how" className="masthead-link justify-self-start">How it works</a>
          <a href="/" className="font-display text-[26px] md:text-[32px] font-semibold tracking-tight text-ink-900" aria-label="TaxSense home">
            Tax<span className="text-brand-600">Sense</span>
          </a>
          <a href="/privacy.html" className="masthead-link justify-self-end">Privacy</a>
        </div>
      </header>

      <motion.main
        id="main"
        animate={leaving ? { opacity: 0, y: -24 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeIn' }}
      >
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-ink-900/10 py-12 md:py-24">
          <motion.div
            className="absolute -right-[45%] md:-right-[12%] top-1/2 -translate-y-1/2 w-[130%] md:w-[62%] aspect-square text-brand-300 pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
          >
            <Guilloche className="guilloche-spin w-full h-full" />
          </motion.div>

          <div className="relative max-w-[1120px] mx-auto px-5 md:px-8 grid lg:grid-cols-[1.15fr_0.85fr] gap-12 lg:gap-16 items-center">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }}>
              <p className="survey-label">For salaried employees in India</p>
              <h1 className="font-display font-semibold tracking-tight leading-[1.02] text-[44px] md:text-[72px] mt-4 mb-6 max-w-[13ch]">
                File your ITR without the confusion.
              </h1>
              <p className="text-lg md:text-xl text-ink-600 max-w-[36em]">
                Add your Form 16, see your tax under the old and the new regime side by side, and find the deductions you have
                not claimed yet. Built for AY {TAX_CONFIG.assessmentYear}.
              </p>
              <Cta />
            </motion.div>

            <motion.figure
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2, ease: 'easeOut' }}
              className="w-full max-w-[420px] justify-self-center bg-white border border-ink-900/10 rounded-2xl p-6 grid gap-5 shadow-[0_1px_2px_rgb(20_33_61/0.04),0_8px_24px_rgb(20_33_61/0.06)]"
              aria-label="Example of a result"
            >
              <figcaption className="survey-label">Example result, {formatINR(SAMPLE.grossSalary)} salary</figcaption>
              <div className="flex gap-3 p-4 rounded-xl bg-[#eaf4ee] border border-[#cfe5d8]">
                <span className="mt-2 w-3 h-3 rounded-full bg-note shrink-0 ring-4 ring-note/15" aria-hidden />
                <div>
                  <p className="font-display text-[22px] font-semibold leading-tight text-note">
                    {bestIsNew ? 'New' : 'Old'} regime saves {formatINR(sample.savings)}.
                  </p>
                  <p className="text-sm text-ink-600 mt-1">
                    {formatINR((bestIsNew ? sample.newRegime : sample.oldRegime).totalTaxPayable)} in tax, against{' '}
                    {formatINR((bestIsNew ? sample.oldRegime : sample.newRegime).totalTaxPayable)} in the {bestIsNew ? 'old' : 'new'}.
                  </p>
                </div>
              </div>
              <ul className="grid gap-2.5">
                <li className="flex items-center gap-2.5 pb-2.5 border-b border-dashed border-ink-900/15"><Check className="w-4 h-4 text-note shrink-0" aria-label="Claimed" /> 80C fully used, ₹1,50,000</li>
                <li className="flex items-center gap-2.5 pb-2.5 border-b border-dashed border-ink-900/15"><Check className="w-4 h-4 text-note shrink-0" aria-label="Claimed" /> HRA exemption, ₹1,20,000</li>
                <li className="flex items-center gap-2.5 pb-2.5 border-b border-dashed border-ink-900/15"><CircleAlert className="w-4 h-4 text-[#b7791f] shrink-0" aria-label="Room left" /> 80CCD(1B) NPS not claimed, ₹50,000 left</li>
              </ul>
              <p className="text-sm text-ink-500">Worked out by the same calculator you use inside</p>
            </motion.figure>
          </div>
        </section>

        {/* Trust strip */}
        <section className="bg-white border-b border-ink-900/10" aria-label="Why you can trust it">
          <ul className="max-w-[1120px] mx-auto px-5 md:px-8 grid md:grid-cols-3">
            {TRUST.map(({ icon: Icon, title, body }, i) => (
              <li key={title} className={`flex gap-3 py-5 md:py-6 text-ink-600 ${i ? 'border-t md:border-t-0 md:border-l border-ink-900/10 md:pl-6' : ''} md:pr-6`}>
                <Icon className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden />
                <p><strong className="font-semibold text-ink-900">{title}</strong> {body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* 01 How it works */}
        <section id="how" className="py-16 md:py-24 scroll-mt-4">
          <div className="max-w-[1120px] mx-auto px-5 md:px-8">
            <motion.div {...reveal} className="max-w-[640px] grid gap-3 mb-10">
              <p className="survey-label"><span className="text-brand-600 mr-3">01</span>How it works</p>
              <h2 className="font-display text-[28px] md:text-[36px] font-semibold leading-tight">Three steps, about five minutes.</h2>
            </motion.div>
            <ol className="grid md:grid-cols-3 gap-4 md:gap-6">
              {STEPS.map(({ title, body }, i) => (
                <motion.li key={title} {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }}
                  className="relative pt-6 pr-16 pb-6 border-t-2 border-ink-900 grid gap-2 content-start">
                  <span className="absolute top-4 right-0 font-display text-5xl leading-none text-ink-900/10" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="font-display text-[22px] font-semibold">{title}</h3>
                  <p className="text-ink-600">{body}</p>
                </motion.li>
              ))}
            </ol>
          </div>
        </section>

        {/* 02 What we check */}
        <section className="py-16 md:py-24 bg-brand-50/60 border-y border-ink-900/10">
          <div className="max-w-[1120px] mx-auto px-5 md:px-8 grid lg:grid-cols-[0.9fr_1.1fr] gap-4 lg:gap-16 items-start">
            <motion.div {...reveal} className="max-w-[640px] grid gap-3 mb-6">
              <p className="survey-label"><span className="text-brand-600 mr-3">02</span>What we check</p>
              <h2 className="font-display text-[28px] md:text-[36px] font-semibold leading-tight">Six deductions most salaried people leave on the table.</h2>
              <p className="text-ink-600 text-[17px]">Each one has a limit. TaxSense shows how much of it you have used, and what the rest is worth to you.</p>
            </motion.div>
            <motion.ol {...reveal} className="bg-white border border-ink-900/10 rounded-2xl overflow-hidden">
              {CHECKS.map(([id, title, limit]) => (
                <li key={id} className="flex gap-4 px-5 py-4 border-b border-ink-900/10">
                  <span className="figure shrink-0 w-[5.5rem] text-sm font-semibold text-brand-600 pt-0.5">{id}</span>
                  <div>
                    <p className="font-semibold">{title}</p>
                    <p className="text-sm text-ink-500">{limit}</p>
                  </div>
                </li>
              ))}
              <li className="px-5 py-3 bg-paper-tax text-sm text-ink-500">Source: Income-tax Act, 1961, as amended by the Finance Act, 2025</li>
            </motion.ol>
          </div>
        </section>

        {/* 03 Old or new */}
        <section className="py-16 md:py-24">
          <div className="max-w-[1120px] mx-auto px-5 md:px-8">
            <motion.div {...reveal} className="max-w-[640px] grid gap-3 mb-10">
              <p className="survey-label"><span className="text-brand-600 mr-3">03</span>Old or new regime?</p>
              <h2 className="font-display text-[28px] md:text-[36px] font-semibold leading-tight">Lower slabs, or more deductions. Your numbers decide.</h2>
            </motion.div>
            <motion.div {...reveal} className="overflow-x-auto bg-white border border-ink-900/10 rounded-2xl">
              <table className="w-full min-w-[520px] text-[15px] border-collapse">
                <thead>
                  <tr className="border-b border-ink-900/10">
                    <th scope="col" className="px-5 py-4 text-left"><span className="sr-only">Rule</span></th>
                    <th scope="col" className="survey-label px-5 py-4 text-left">Old regime</th>
                    <th scope="col" className="survey-label px-5 py-4 text-left !text-brand-600">New regime</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARE.map(([rule, old, nu]) => (
                    <tr key={rule} className="border-t border-ink-900/10 first:border-t-0">
                      <th scope="row" className="px-5 py-4 text-left font-semibold w-[34%]">{rule}</th>
                      <td className="px-5 py-4 text-ink-600">{old}</td>
                      <td className="px-5 py-4 font-medium">{nu}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>
          </div>
        </section>

        {/* Closing band */}
        <section className="relative overflow-hidden bg-[#0d1424] text-white py-20">
          <Guilloche className="guilloche-spin absolute -right-[20%] -top-[30%] w-[90%] md:w-[60%] aspect-square text-[#2b4170] pointer-events-none" />
          <div className="relative max-w-[1120px] mx-auto px-5 md:px-8">
            <h2 className="font-display text-[32px] md:text-[48px] font-semibold leading-tight max-w-[16ch]">Know your tax before you file.</h2>
            <Cta light />
          </div>
        </section>
      </motion.main>

      {/* The stamp: a rosette presses in with the name at its centre, then the app opens */}
      {leaving && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center bg-paper-tax"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          aria-hidden
        >
          <motion.div
            className="relative grid place-items-center w-[min(80vw,560px)] aspect-square text-brand-600"
            initial={{ scale: 1.5, rotate: -25, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ duration: 0.7, ease: [0.2, 0.9, 0.25, 1] }}
          >
            <Guilloche className="absolute inset-0 w-full h-full" />
            <span className="relative font-display text-3xl md:text-4xl font-semibold tracking-tight text-ink-900 bg-paper-tax px-3">
              Tax<span className="text-brand-600">Sense</span>
            </span>
          </motion.div>
        </motion.div>
      )}

      <footer className="border-t-[3px] border-double border-ink-900 py-8">
        <div className="max-w-[1120px] mx-auto px-5 md:px-8 grid md:grid-cols-[1fr_auto] gap-4 md:gap-12 items-start">
          <p className="max-w-[620px] text-sm text-ink-500">
            TaxSense is an independent tool. It is not affiliated with the Income Tax Department. It gives an estimate, not tax advice:
            check your figures before you file.
          </p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 text-sm font-medium">
            <a href="/privacy.html" className="min-h-11 inline-flex items-center underline decoration-ink-900/20 underline-offset-4 hover:text-brand-600">Privacy</a>
            <a href="https://www.incometax.gov.in/" target="_blank" rel="noopener noreferrer" className="min-h-11 inline-flex items-center underline decoration-ink-900/20 underline-offset-4 hover:text-brand-600">Income Tax portal</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
