import React from 'react';
import { Check, ShieldCheck, TrendingUp, Info } from 'lucide-react';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';
import { useTaxStore } from '../store/useTaxStore';
import { calculateTax, formatINR, buildTaxData } from '../utils/taxCalculator';
import { TaxData } from '../types';

interface CustomTooltipProps {
  active?: boolean;
  payload?: any[];
}

const CustomTooltip = ({ active, payload }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-slate-900 text-white p-3.5 rounded-lg border border-slate-800 text-xs font-sans space-y-2 max-w-[220px]">
        <p className="font-semibold border-b border-slate-800 pb-1.5 text-slate-200 text-xs">{data.name}</p>
        <div className="space-y-1.5 text-left">
          <div className="flex justify-between gap-6">
            <span className="text-slate-400 font-semibold">Slab Tax:</span>
            <span className="font-mono font-semibold text-slate-100">{formatINR(data['Slab Tax'])}</span>
          </div>
          {data['Capital Gains Tax'] > 0 && (
            <div className="flex justify-between gap-6">
              <span className="text-slate-400 font-semibold">Capital Gains:</span>
              <span className="font-mono font-semibold text-amber-400">{formatINR(data['Capital Gains Tax'])}</span>
            </div>
          )}
          <div className="flex justify-between gap-6">
            <span className="text-slate-400 font-semibold">Cess (4%):</span>
            <span className="font-mono font-semibold text-slate-100">{formatINR(data['Education Cess (4%)'])}</span>
          </div>
          <div className="flex justify-between gap-6 border-t border-slate-800 pt-1.5 mt-1 font-semibold text-emerald-400">
            <span>Total Tax:</span>
            <span className="font-mono">{formatINR(data.total)}</span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

export default function RegimeComparison() {
  const incomeProfile = useTaxStore((state) => state.incomeProfile);
  const confirmedDeductions = useTaxStore((state) => state.confirmedDeductions);

  // Map Zustand store profile directly to the TaxData structure expected by calculateTax helper
  const taxData: TaxData = buildTaxData(incomeProfile, confirmedDeductions);

  // Perform tax calculations
  const calculation = calculateTax(taxData);
  const { oldRegime, newRegime, recommendedRegime, savings } = calculation;

  const maxTax = Math.max(oldRegime.totalTaxPayable, newRegime.totalTaxPayable, 1000);
  const oldPct = (oldRegime.totalTaxPayable / maxTax) * 100;
  const newPct = (newRegime.totalTaxPayable / maxTax) * 100;

  // Total Chapter VI-A deductions (excluding Standard Deduction of 50k)
  const totalDeductionsClaimed = Math.max(0, oldRegime.totalDeductions - 50000);

  // Capital gains tax components for display
  const stcgTax = Math.round((incomeProfile.stcg || 0) * 0.20);
  const ltcgTaxable = Math.max(0, (incomeProfile.ltcg || 0) - 125000);
  const ltcgTax = Math.round(ltcgTaxable * 0.125);
  const totalCGTax = stcgTax + ltcgTax;

  // Mathematically split tax after rebate into components for correct stacked comparison
  const oldSlabTaxAfterRebate = Math.max(0, oldRegime.baseTax - totalCGTax - oldRegime.rebate87A);
  const oldCGTaxAfterRebate = Math.max(0, totalCGTax - Math.max(0, oldRegime.rebate87A - Math.max(0, oldRegime.baseTax - totalCGTax)));
  
  const newSlabTaxAfterRebate = Math.max(0, newRegime.baseTax - totalCGTax - newRegime.rebate87A);
  const newCGTaxAfterRebate = Math.max(0, totalCGTax - Math.max(0, newRegime.rebate87A - Math.max(0, newRegime.baseTax - totalCGTax)));

  const chartData = [
    {
      name: 'Old Regime',
      'Slab Tax': oldSlabTaxAfterRebate,
      'Capital Gains Tax': oldCGTaxAfterRebate,
      'Education Cess (4%)': oldRegime.cess,
      total: oldRegime.totalTaxPayable,
    },
    {
      name: 'New Regime',
      'Slab Tax': newSlabTaxAfterRebate,
      'Capital Gains Tax': newCGTaxAfterRebate,
      'Education Cess (4%)': newRegime.cess,
      total: newRegime.totalTaxPayable,
    }
  ];

  return (
    <div id="regime-comparison-card" className="text-ink-900">
      <div>
        <div className="flex items-start justify-between gap-3 mb-6">
          <div>
            <p className="text-ink-500">Tax payable</p>
          </div>
          {savings > 0 ? (
            <motion.div 
              key={savings}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-note font-medium whitespace-nowrap pt-1"
            >
              <span>Save {formatINR(savings)}</span>
            </motion.div>
          ) : (
            <div className="text-ink-500 pt-1">
              Same either way
            </div>
          )}
        </div>

        <div className="space-y-4 mb-6">
          {/* Old Regime bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                Old Tax Regime
                {recommendedRegime === 'OLD' && (
                  <span className="text-xs px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded border border-emerald-100 flex items-center gap-0.5 font-semibold">
                    <Check className="h-2.5 w-2.5" /> Best Choice
                  </span>
                )}
              </span>
              <motion.span 
                key={oldRegime.totalTaxPayable}
                initial={{ scale: 0.95 }}
                animate={{ scale: 1 }}
                className={`font-mono font-semibold ${recommendedRegime === 'OLD' ? 'text-emerald-600' : 'text-slate-500'}`}
              >
                {formatINR(oldRegime.totalTaxPayable)}
              </motion.span>
            </div>
            <div className="h-3.5 overflow-hidden">
              <motion.div
                className={`h-full rounded-md ${
 recommendedRegime === 'OLD' ? 'bg-emerald-500' : 'bg-slate-300'
 }`}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(6, oldPct)}%` }}
                transition={{ type: 'spring', damping: 20, stiffness: 85 }}
              />
            </div>
          </div>

          {/* New Regime bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                New Tax Regime (Simplified)
                {recommendedRegime === 'NEW' && (
                  <span className="text-xs px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded border border-emerald-100 flex items-center gap-0.5 font-semibold">
                    <Check className="h-2.5 w-2.5" /> Best Choice
                  </span>
                )}
              </span>
              <motion.span 
                key={newRegime.totalTaxPayable}
                initial={{ scale: 0.95 }}
                animate={{ scale: 1 }}
                className={`font-mono font-semibold ${recommendedRegime === 'NEW' ? 'text-emerald-600' : 'text-slate-500'}`}
              >
                {formatINR(newRegime.totalTaxPayable)}
              </motion.span>
            </div>
            <div className="h-3.5 overflow-hidden">
              <motion.div
                className={`h-full rounded-md ${
 recommendedRegime === 'NEW' ? 'bg-emerald-500' : 'bg-slate-300'
 }`}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(6, newPct)}%` }}
                transition={{ type: 'spring', damping: 20, stiffness: 85 }}
              />
            </div>
          </div>
        </div>

        {/* Recharts Graphical Side-by-Side Tax Breakdown */}
        <div className="mb-6">
          <h4 className="text-xs font-semibold text-slate-700 mb-4 flex items-center gap-1.5">
            Tax by component (₹)
          </h4>
          <div className="h-56 w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e1da" vertical={false} />
                <XAxis 
                  dataKey="name" 
                  tick={{ fill: '#45423c', fontWeight: 600, fontSize: '11px' }}
                  axisLine={{ stroke: '#cfcbc2' }}
                  tickLine={false}
                />
                <YAxis 
                  tickFormatter={(val) => val >= 100000 ? `₹${(val/100000).toFixed(1)}L` : val >= 1000 ? `₹${val/1000}k` : `₹${val}`}
                  tick={{ fill: '#6b665e', fontFamily: 'monospace', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f1efea', opacity: 0.4 }} />
                <Legend 
                  verticalAlign="top" 
                  height={32}
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: '10px', fontWeight: 600, color: '#45423c' }}
                />
                <Bar dataKey="Slab Tax" stackId="tax" fill="#1f664f" radius={[0, 0, 0, 0]} barSize={42}>
                  {chartData.map((row) => (
                    <Cell key={row.name} fill={row.name.startsWith(recommendedRegime === 'NEW' ? 'New' : 'Old') ? '#1f664f' : '#8f8a80'} />
                  ))}
                </Bar>
                {totalCGTax > 0 && (
                  <Bar dataKey="Capital Gains Tax" stackId="tax" fill="#b7791f" barSize={42} />
                )}
                <Bar dataKey="Education Cess (4%)" stackId="tax" fill="#a29d92" radius={[4, 4, 0, 0]} barSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Detailed side-by-side comparison table */}
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden mb-5">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="p-3 font-semibold">Tax Parameter</th>
                <th className="p-3 text-right font-semibold">Old Regime</th>
                <th className="p-3 text-right font-semibold">New Regime</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
              <tr>
                <td className="p-3 text-slate-500">Gross Total Salary + Interest</td>
                <td className="p-3 text-right font-mono">{formatINR(oldRegime.grossTotalIncome - (incomeProfile.stcg || 0) - (incomeProfile.ltcg || 0))}</td>
                <td className="p-3 text-right font-mono">{formatINR(newRegime.grossTotalIncome - (incomeProfile.stcg || 0) - (incomeProfile.ltcg || 0))}</td>
              </tr>
              
              {/* Optional Capital Gains section */}
              {((incomeProfile.stcg || 0) > 0 || (incomeProfile.ltcg || 0) > 0) && (
                <tr className="bg-amber-50/20 text-slate-800">
                  <td className="p-3 text-slate-600 font-semibold flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-amber-650" />
                    <span>Capital Gains Total (STCG + LTCG)</span>
                  </td>
                  <td className="p-3 text-right font-mono">{formatINR((incomeProfile.stcg || 0) + (incomeProfile.ltcg || 0))}</td>
                  <td className="p-3 text-right font-mono">{formatINR((incomeProfile.stcg || 0) + (incomeProfile.ltcg || 0))}</td>
                </tr>
              )}

              <tr>
                <td className="p-3 text-slate-500 font-semibold text-rose-500">Standard Deduction</td>
                <td className="p-3 text-right font-mono text-rose-500">-{formatINR(50000)}</td>
                <td className="p-3 text-right font-mono text-rose-500">-{formatINR(75000)}</td>
              </tr>
              
              <tr>
                <td className="p-3 text-slate-500">Claimed Deductions (80C, 80D, HRA etc.)</td>
                <td className="p-3 text-right font-mono text-slate-500">-{formatINR(totalDeductionsClaimed)}</td>
                <td className="p-3 text-right font-mono text-slate-400">
                  {confirmedDeductions['80CCD(2)'] ? `-${formatINR(confirmedDeductions['80CCD(2)'])}` : 'Not Allowed'}
                </td>
              </tr>

              <tr className="bg-slate-50/50">
                <td className="p-3 font-semibold text-slate-800">Net Taxable Income</td>
                <td className="p-3 text-right font-mono font-semibold text-slate-800">{formatINR(oldRegime.taxableIncome)}</td>
                <td className="p-3 text-right font-mono font-semibold text-slate-800">{formatINR(newRegime.taxableIncome)}</td>
              </tr>

              <tr>
                <td className="p-3 text-slate-500">Base Slab Tax (Normal slabs)</td>
                <td className="p-3 text-right font-mono">{formatINR(oldRegime.baseTax)}</td>
                <td className="p-3 text-right font-mono">{formatINR(newRegime.baseTax)}</td>
              </tr>

              {totalCGTax > 0 && (
                <tr className="bg-amber-50/10">
                  <td className="p-3 text-amber-800 font-semibold text-xs pl-5">
                    → Capital Gains Tax (Flat 20% & 12.5%)
                  </td>
                  <td className="p-3 text-right font-mono text-amber-700">+{formatINR(totalCGTax)}</td>
                  <td className="p-3 text-right font-mono text-amber-700">+{formatINR(totalCGTax)}</td>
                </tr>
              )}

              <tr>
                <td className="p-3 text-slate-500">87A rebate / marginal relief</td>
                <td className="p-3 text-right font-mono text-rose-500">-{formatINR(oldRegime.rebate87A)}</td>
                <td className="p-3 text-right font-mono text-rose-500">-{formatINR(newRegime.rebate87A)}</td>
              </tr>

              <tr>
                <td className="p-3 text-slate-500 font-medium">Health & Education Cess (4%)</td>
                <td className="p-3 text-right font-mono">{formatINR(oldRegime.cess)}</td>
                <td className="p-3 text-right font-mono">{formatINR(newRegime.cess)}</td>
              </tr>

              <tr className="bg-slate-50 font-semibold border-t border-slate-200">
                <td className="p-3 font-semibold text-slate-800">Total Tax Payable</td>
                <td className={`p-3 text-right font-mono font-semibold text-sm ${recommendedRegime === 'OLD' ? 'text-emerald-600' : 'text-slate-755'}`}>
                  {formatINR(oldRegime.totalTaxPayable)}
                </td>
                <td className={`p-3 text-right font-mono font-semibold text-sm ${recommendedRegime === 'NEW' ? 'text-emerald-600' : 'text-slate-755'}`}>
                  {formatINR(newRegime.totalTaxPayable)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Recommendation Banner */}
      <div className="pl-4 border-l-2 border-brand-300 border-l-brand-600 text-brand-900 flex items-start gap-3">
        <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5 text-brand-600" />
        <div className="space-y-1">
          <h4 className="text-sm font-semibold">
            File under the {recommendedRegime === 'NEW' ? 'new' : 'old'} tax regime
          </h4>
          <p className="text-xs leading-relaxed">
            {savings > 0 ? (
              <span>
                By selecting the <strong>{recommendedRegime === 'NEW' ? 'New' : 'Old'} Regime</strong>, you save exactly <strong>{formatINR(savings)}</strong> in tax. 
                {recommendedRegime === 'NEW' 
                  ? ' The New Regime offers a flat ₹75,000 standard deduction and lower slab rates.' 
                  : ' Your 80C, 80D, rent, and advanced deductions make the Old Regime significantly more cost-effective.'}
              </span>
            ) : (
              <span>
                Both regimes result in the exact same tax liability. The <strong>New Regime</strong> is recommended due to minimal documentation requirements.
              </span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
