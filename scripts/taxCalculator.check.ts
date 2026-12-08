// Self-check for the tax engine. Run: npm test
import assert from 'node:assert/strict';
import { calculateTax } from '../src/utils/taxCalculator';
import type { TaxData } from '../src/types';

const base: TaxData = {
  assessmentYear: '2026-27', grossSalary: 0, hraExemption: 0, ltaExemption: 0,
  standardDeductionOld: 50000, standardDeductionNew: 75000, otherIncome: 0,
  deduction80C: 0, deduction80D: 0, deduction80TTA: 0, deduction80G: 0, section24b: 0, tdsDeducted: 0,
};
const t = (d: Partial<TaxData>) => calculateTax({ ...base, ...d });

// ₹12L taxable in new regime -> zero tax (rebate)
assert.equal(t({ grossSalary: 1275000 }).newRegime.totalTaxPayable, 0);
// ₹12.1L taxable -> marginal relief caps tax at ₹10,000 + 4% cess
assert.equal(t({ grossSalary: 1285000 }).newRegime.totalTaxPayable, 10400);
// ₹13L taxable -> plain slabs (₹75,000) beat relief (₹1,00,000)
assert.equal(t({ grossSalary: 1375000 }).newRegime.totalTaxPayable, 78000);
// STCG tax is not wiped out by the 87A rebate: ₹5L salary + ₹1L STCG -> ₹20,000 + cess
assert.equal(t({ grossSalary: 575000, stcg: 100000 }).newRegime.totalTaxPayable, 20800);
// Old regime: ₹5L taxable -> zero tax
assert.equal(t({ grossSalary: 550000 }).oldRegime.totalTaxPayable, 0);
// Negative 80G is ignored
assert.equal(t({ grossSalary: 1000000, deduction80G: -50000 }).oldRegime.totalDeductions, 50000);
// Employer NPS: old regime capped at 10% of basic, new at 14%
const nps = t({ grossSalary: 1000000, basicSalary: 500000, deduction80CCD2: 100000 });
assert.equal(nps.oldRegime.totalDeductions, 50000 + 50000);
assert.equal(nps.newRegime.totalDeductions, 75000 + 70000);

console.log('taxCalculator: all checks passed');
