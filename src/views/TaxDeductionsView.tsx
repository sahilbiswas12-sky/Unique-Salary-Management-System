import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Sparkles } from 'lucide-react';
import {
  FinancialYear,
  IndianState,
  SalaryStructure,
} from '../types';
import { calculateSalary, formatCurrency } from '../utils/payroll';
import { computeTaxOptimizerInsights } from '../utils/enterprise';
import { Field, inputClassName, PageHeader, Panel, StatMetric } from '../components/ui';

const STATES: IndianState[] = [
  'Maharashtra',
  'Karnataka',
  'Telangana',
  'Tamil Nadu',
  'West Bengal',
  'Gujarat',
  'Delhi',
  'Uttar Pradesh',
];

export function TaxDeductionsView({
  draft,
  onChangeDraft,
}: {
  draft: SalaryStructure;
  onChangeDraft: (next: SalaryStructure) => void;
}) {
  const newCalc = calculateSalary({ ...draft, taxRegime: 'new' });
  const oldCalc = calculateSalary({ ...draft, taxRegime: 'old' });
  const savingsDelta = oldCalc.annualIncomeTax - newCalc.annualIncomeTax;
  const recommendedRegime = savingsDelta > 0 ? 'New Regime' : savingsDelta < 0 ? 'Old Regime' : 'Equal Tax';
  const activeCalc = draft.taxRegime === 'new' ? newCalc : oldCalc;

  const insights = useMemo(() => computeTaxOptimizerInsights(draft), [draft]);
  const regimeChartData = useMemo(
    () => [
      {
        regime: 'New Regime',
        BaseTax: Math.max(0, Math.round(newCalc.annualIncomeTax - newCalc.annualCess)),
        Cess: Math.round(newCalc.annualCess),
        Total: Math.round(newCalc.annualIncomeTax),
      },
      {
        regime: 'Old Regime',
        BaseTax: Math.max(0, Math.round(oldCalc.annualIncomeTax - oldCalc.annualCess)),
        Cess: Math.round(oldCalc.annualCess),
        Total: Math.round(oldCalc.annualIncomeTax),
      },
    ],
    [newCalc, oldCalc]
  );

  const updateNum = (field: keyof SalaryStructure, val: string) => {
    const n = val === '' ? 0 : Math.max(0, Number(val));
    onChangeDraft({ ...draft, [field]: Number.isFinite(n) ? n : 0 });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tax & Deduction Calculator"
        description="Compare Indian Income Tax under New vs. Old regimes with configurable FY slabs, HRA exemption, PF, ESI, and state-wise Professional Tax."
        actions={
          <div className="flex items-center gap-2">
            <select
              aria-label="Financial Year"
              value={draft.financialYear}
              onChange={(e) => onChangeDraft({ ...draft, financialYear: e.target.value as FinancialYear })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 min-h-[40px]"
            >
              <option value="2024-25">FY 2024–25</option>
              <option value="2025-26">FY 2025–26</option>
              <option value="2026-27">FY 2026–27</option>
            </select>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatMetric
          index={0}
          label="New Regime Annual Tax"
          value={formatCurrency(newCalc.annualIncomeTax, 'INR')}
          meta={`Monthly TDS ${formatCurrency(newCalc.monthlyTds, 'INR')}`}
          tone={savingsDelta >= 0 ? 'positive' : 'neutral'}
        />
        <StatMetric
          index={1}
          label="Old Regime Annual Tax"
          value={formatCurrency(oldCalc.annualIncomeTax, 'INR')}
          meta={`Monthly TDS ${formatCurrency(oldCalc.monthlyTds, 'INR')}`}
          tone={savingsDelta < 0 ? 'positive' : 'neutral'}
        />
        <StatMetric
          index={2}
          label="Lower-Tax Option"
          value={recommendedRegime}
          meta={`Saves ${formatCurrency(Math.abs(savingsDelta), 'INR')} / year`}
          tone="positive"
        />
        <StatMetric
          index={3}
          label="Active Effective Rate"
          value={`${activeCalc.effectiveTaxRate}%`}
          meta={`Taxable ${formatCurrency(activeCalc.annualTaxableIncome, 'INR')}`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-7 p-5">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              New vs. Old Regime Comparison
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Annual base income tax, 4% health & education cess, and total projected liability.
            </p>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regimeChartData} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="regime" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tickFormatter={(v) => formatCurrency(Number(v), 'INR', { compact: true })} tick={{ fontSize: 11, fill: '#64748B' }} width={64} />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.12)' }}
                  formatter={(val: unknown) => formatCurrency(Number(val) || 0, 'INR')}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: 8,
                    color: '#F8FAFC',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="BaseTax" name="Base Tax" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={56} />
                <Bar dataKey="Cess" name="4% Cess" fill="#D97706" radius={[4, 4, 0, 0]} maxBarSize={56} />
                <Bar dataKey="Total" name="Total Annual Tax" fill="#334155" radius={[4, 4, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="lg:col-span-5 p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>Old-Regime Tax Optimization</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Unclaimed statutory deduction headroom based on your active salary structure.
            </p>
          </div>
          {insights.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-500 dark:text-slate-400">
              Enter a monthly salary in the Salary Calculator to unlock personalized 80C, 80D, and NPS tax-saving estimates.
            </div>
          ) : (
            <div className="space-y-2.5">
              {insights.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {formatCurrency(item.headroom, 'INR')} remaining cap
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] text-slate-400">Est. tax saved</div>
                    <div className="font-mono text-xs font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                      {formatCurrency(item.potentialTaxSaving, 'INR')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Deduction Inputs */}
        <Panel className="xl:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Exemptions & Statutory Rules
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900">
              {(['new', 'old'] as const).map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => onChangeDraft({ ...draft, taxRegime: reg })}
                  className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                    draft.taxRegime === reg
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  {reg}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Section 80C (max ₹1.5L)" htmlFor="tax-80c">
              <input id="tax-80c" type="number" min={0} max={150000} value={draft.section80C} onChange={(e) => updateNum('section80C', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} />
            </Field>
            <Field label="Section 80D Health Ins." htmlFor="tax-80d">
              <input id="tax-80d" type="number" min={0} max={100000} value={draft.section80D} onChange={(e) => updateNum('section80D', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} />
            </Field>
            <Field label="NPS 80CCD(1B) (max ₹50k)" htmlFor="tax-nps">
              <input id="tax-nps" type="number" min={0} max={50000} value={draft.nps80CCD1B} onChange={(e) => updateNum('nps80CCD1B', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} />
            </Field>
            <Field label="Home Loan Int. 24(b)" htmlFor="tax-24b">
              <input id="tax-24b" type="number" min={0} max={200000} value={draft.homeLoanInterest24B} onChange={(e) => updateNum('homeLoanInterest24B', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} />
            </Field>
            <Field label="Annual Rent Paid (HRA)" htmlFor="tax-rent">
              <input id="tax-rent" type="number" min={0} value={draft.annualRentPaid} onChange={(e) => updateNum('annualRentPaid', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} />
            </Field>
            <Field label="Professional Tax State" htmlFor="tax-state">
              <select
                id="tax-state"
                value={draft.ptState}
                onChange={(e) => onChangeDraft({ ...draft, ptState: e.target.value as IndianState })}
                className={inputClassName}
              >
                {STATES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Field>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.isMetroCity}
              onChange={(e) => onChangeDraft({ ...draft, isMetroCity: e.target.checked })}
              className="rounded border-slate-300 text-teal-700"
            />
            <span>Metro city (50% Basic+DA cap for Old Regime HRA exemption)</span>
          </label>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex justify-between">
              <span>Computed HRA Exemption (Old Regime)</span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {formatCurrency(oldCalc.hraExemptionAnnual, 'INR')} / yr
              </span>
            </div>
            <div className="flex justify-between">
              <span>Standard Deduction ({draft.taxRegime.toUpperCase()})</span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {formatCurrency(activeCalc.standardDeductionAnnual, 'INR')} / yr
              </span>
            </div>
            <div className="flex justify-between">
              <span>Section 87A Rebate / Marginal Relief</span>
              <span className="font-mono tabular-nums font-medium text-teal-700 dark:text-teal-400">
                −{formatCurrency(activeCalc.annualRebate87A, 'INR')}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Health & Education Cess (4%)</span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {formatCurrency(activeCalc.annualCess, 'INR')}
              </span>
            </div>
          </div>
        </Panel>

        {/* Slab Breakdown Table */}
        <div className="xl:col-span-7 space-y-5">
          <Panel className="overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Slab-by-Slab Tax Calculation ({draft.taxRegime.toUpperCase()} Regime · FY {draft.financialYear})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Annual taxable income: {formatCurrency(activeCalc.annualTaxableIncome, 'INR')}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2.5 px-5">Income Slab</th>
                    <th className="py-2.5 px-3 text-right">Rate</th>
                    <th className="py-2.5 px-3 text-right">Income in Slab</th>
                    <th className="py-2.5 px-5 text-right">Tax</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {activeCalc.slabBreakdown.map((slab) => (
                    <tr key={slab.range}>
                      <td className="py-2.5 px-5 font-sans text-slate-700 dark:text-slate-300">{slab.range}</td>
                      <td className="py-2.5 px-3 text-right text-slate-500">{slab.ratePercent}%</td>
                      <td className="py-2.5 px-3 text-right">{formatCurrency(slab.taxableAmount, 'INR')}</td>
                      <td className="py-2.5 px-5 text-right font-medium">{formatCurrency(slab.taxAmount, 'INR')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* Plain-English Guide to Statutory Deductions */}
          <Panel className="p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              How Your Deductions Work
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <div>
                <strong className="text-slate-900 dark:text-slate-100">Provident Fund (EPF):</strong> 12% of Basic + DA contributed by employee, matched by employer (optionally capped at the ₹15,000 wage ceiling).
              </div>
              <div>
                <strong className="text-slate-900 dark:text-slate-100">ESI:</strong> Mandatory health insurance deduction for gross monthly wages ≤ ₹21,000 (0.75% employee, 3.25% employer).
              </div>
              <div>
                <strong className="text-slate-900 dark:text-slate-100">Professional Tax (PT):</strong> State-level employment tax levied up to ₹2,500/year; deductible under the Old Tax Regime.
              </div>
              <div>
                <strong className="text-slate-900 dark:text-slate-100">TDS:</strong> Monthly withholding estimated by dividing projected annual income tax (including 4% cess) by 12.
              </div>
            </div>
            <p className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
              Disclaimer: Calculations shown here are indicative educational estimates based on standard Indian statutory rules and do not replace formal tax advice or official ITR filings.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
