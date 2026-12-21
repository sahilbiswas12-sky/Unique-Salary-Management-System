import React, { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import {
  CompanyProfile,
  CurrencyCode,
  FinancialYear,
  IndianState,
  PaymentFrequency,
  SalaryCalculationResult,
  SalaryStructure,
  TaxRegime,
} from '../types';
import { CURRENCY_CONFIG, convertMonthlyToFrequency, formatCurrency } from '../utils/payroll';
import { applySalaryCtcPreset, CTC_PRESETS, CtcPresetId } from '../utils/enterprise';
import { Button, Field, inputClassName, PageHeader, Panel } from '../components/ui';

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

export function SalaryCalculatorView({
  company,
  draft,
  calc,
  onChangeDraft,
  onSaveToHistory,
  onGoToPayslip,
}: {
  company: CompanyProfile;
  draft: SalaryStructure;
  calc: SalaryCalculationResult;
  onChangeDraft: (next: SalaryStructure) => void;
  onSaveToHistory: (month: string, note: string, currency: CurrencyCode) => void;
  onGoToPayslip: () => void;
}) {
  const [currency, setCurrency] = useState<CurrencyCode>(company.currency);
  const [month, setMonth] = useState('2026-12');
  const [note, setNote] = useState('');
  const [targetCtc, setTargetCtc] = useState('');

  useEffect(() => {
    setCurrency(company.currency);
  }, [company.currency]);

  const updateNum = (field: keyof SalaryStructure, raw: string) => {
    const val = raw === '' ? 0 : Math.max(0, Number(raw));
    onChangeDraft({ ...draft, [field]: Number.isFinite(val) ? val : 0 });
  };

  const applyPreset = (preset: CtcPresetId) => {
    const annual = Number(targetCtc) || 0;
    if (annual <= 0) return;
    onChangeDraft(applySalaryCtcPreset(draft, annual, preset));
  };

  const displayGrossRatio = calc.grossSalary > 0 ? Math.min(100, (calc.netPayable / calc.grossSalary) * 100) : 0;
  const deductionRatio =
    calc.grossSalary > 0 ? Math.max(0, Math.min(100, (calc.totalDeductions / calc.grossSalary) * 100)) : 0;

  const breakdownChartData = useMemo(
    () =>
      [
        { name: 'Net Take-Home', value: calc.netPayable, color: '#0F766E' },
        { name: 'PF (EPF)', value: calc.pfEmployee, color: '#334155' },
        { name: 'Income Tax (TDS)', value: calc.monthlyTds, color: '#D97706' },
        { name: 'PT & ESI', value: calc.professionalTax + calc.esiEmployee, color: '#0284C7' },
        { name: 'Loan & Other', value: calc.loanEmiDeduction + calc.otherDeductions, color: '#64748B' },
      ].filter((d) => d.value > 0),
    [calc]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Salary Calculator"
        description="Configure earnings, allowances, attendance, statutory deductions, and Indian income tax rules to compute real-time take-home pay."
        actions={
          <>
            <select
              aria-label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 min-h-[40px]"
            >
              {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {code} ({CURRENCY_CONFIG[code].symbol.trim()})
                </option>
              ))}
            </select>
            <Button variant="secondary" onClick={onGoToPayslip}>
              Preview Payslip
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Inputs Column */}
        <div className="xl:col-span-7 space-y-5">
          {/* Cadence & Payroll Settings */}
          <Panel className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Payment Structure & Tax Rules
              </h2>
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900">
                {(['monthly', 'weekly', 'daily', 'hourly'] as PaymentFrequency[]).map((freq) => (
                  <button
                    key={freq}
                    type="button"
                    onClick={() => onChangeDraft({ ...draft, frequency: freq })}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                      draft.frequency === freq
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {freq}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Financial Year" htmlFor="calc-fy">
                <select
                  id="calc-fy"
                  value={draft.financialYear}
                  onChange={(e) =>
                    onChangeDraft({ ...draft, financialYear: e.target.value as FinancialYear })
                  }
                  className={inputClassName}
                >
                  <option value="2024-25">FY 2024–25</option>
                  <option value="2025-26">FY 2025–26</option>
                  <option value="2026-27">FY 2026–27</option>
                </select>
              </Field>

              <Field label="Tax Regime" htmlFor="calc-regime">
                <select
                  id="calc-regime"
                  value={draft.taxRegime}
                  onChange={(e) =>
                    onChangeDraft({ ...draft, taxRegime: e.target.value as TaxRegime })
                  }
                  className={inputClassName}
                >
                  <option value="new">New Regime</option>
                  <option value="old">Old Regime</option>
                </select>
              </Field>

              <Field label="PT State" htmlFor="calc-state">
                <select
                  id="calc-state"
                  value={draft.ptState}
                  onChange={(e) =>
                    onChangeDraft({ ...draft, ptState: e.target.value as IndianState })
                  }
                  className={inputClassName}
                >
                  {STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </Panel>

          {/* Annual CTC Auto-Splitter & Presets */}
          <Panel className="p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Annual CTC Structure Builder
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter any target Annual CTC and apply a standard company split in one click.
                </p>
              </div>
              <div className="w-full sm:w-48">
                <Field label={`Target Annual CTC (${currency})`} htmlFor="calc-ctc-target">
                  <input
                    id="calc-ctc-target"
                    type="number"
                    min={0}
                    placeholder="e.g. 1200000"
                    value={targetCtc}
                    onChange={(e) => setTargetCtc(e.target.value)}
                    className={`${inputClassName} font-mono tabular-nums`}
                  />
                </Field>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {CTC_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={!targetCtc || Number(targetCtc) <= 0}
                  onClick={() => applyPreset(p.id)}
                  className="text-left rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 px-3.5 py-2.5 hover:border-teal-600/60 dark:hover:border-teal-500/60 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {p.label}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                    {p.description}
                  </div>
                </button>
              ))}
            </div>
          </Panel>

          {/* Earnings Components */}
          <Panel className="p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Earnings Components ({draft.frequency})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Basic Salary" htmlFor="earn-basic">
                <input
                  id="earn-basic"
                  type="number"
                  min={0}
                  value={draft.basic}
                  onChange={(e) => updateNum('basic', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="House Rent Allowance (HRA)" htmlFor="earn-hra">
                <input
                  id="earn-hra"
                  type="number"
                  min={0}
                  value={draft.hra}
                  onChange={(e) => updateNum('hra', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Dearness Allowance (DA)" htmlFor="earn-da">
                <input
                  id="earn-da"
                  type="number"
                  min={0}
                  value={draft.da}
                  onChange={(e) => updateNum('da', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Special Allowance" htmlFor="earn-special">
                <input
                  id="earn-special"
                  type="number"
                  min={0}
                  value={draft.specialAllowance}
                  onChange={(e) => updateNum('specialAllowance', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Conveyance Allowance" htmlFor="earn-conv">
                <input
                  id="earn-conv"
                  type="number"
                  min={0}
                  value={draft.conveyance}
                  onChange={(e) => updateNum('conveyance', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Medical Allowance" htmlFor="earn-med">
                <input
                  id="earn-med"
                  type="number"
                  min={0}
                  value={draft.medical}
                  onChange={(e) => updateNum('medical', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Performance Incentives" htmlFor="earn-inc">
                <input
                  id="earn-inc"
                  type="number"
                  min={0}
                  value={draft.performanceIncentive}
                  onChange={(e) => updateNum('performanceIncentive', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Bonus / Variable Pay" htmlFor="earn-bonus">
                <input
                  id="earn-bonus"
                  type="number"
                  min={0}
                  value={draft.bonus}
                  onChange={(e) => updateNum('bonus', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Other Earnings" htmlFor="earn-other">
                <input
                  id="earn-other"
                  type="number"
                  min={0}
                  value={draft.otherEarnings}
                  onChange={(e) => updateNum('otherEarnings', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="OT Hours" htmlFor="earn-ot-hrs">
                  <input
                    id="earn-ot-hrs"
                    type="number"
                    min={0}
                    value={draft.overtimeHours}
                    onChange={(e) => updateNum('overtimeHours', e.target.value)}
                    className={`${inputClassName} font-mono tabular-nums`}
                  />
                </Field>
                <Field label="OT Rate / hr" htmlFor="earn-ot-rate">
                  <input
                    id="earn-ot-rate"
                    type="number"
                    min={0}
                    value={draft.overtimeHourlyRate}
                    onChange={(e) => updateNum('overtimeHourlyRate', e.target.value)}
                    className={`${inputClassName} font-mono tabular-nums`}
                  />
                </Field>
              </div>
            </div>
          </Panel>

          {/* Attendance & Deductions Controls */}
          <Panel className="p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Attendance & Deduction Parameters
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Working Days / Month" htmlFor="att-days">
                <input
                  id="att-days"
                  type="number"
                  min={1}
                  max={31}
                  value={draft.workingDaysPerMonth}
                  onChange={(e) => updateNum('workingDaysPerMonth', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Paid Leaves" htmlFor="att-paid">
                <input
                  id="att-paid"
                  type="number"
                  min={0}
                  max={31}
                  value={draft.paidLeaves}
                  onChange={(e) => updateNum('paidLeaves', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Unpaid Leaves (LOP)" htmlFor="att-unpaid">
                <input
                  id="att-unpaid"
                  type="number"
                  min={0}
                  max={31}
                  value={draft.unpaidLeaves}
                  onChange={(e) => updateNum('unpaidLeaves', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Loan / Advance EMI" htmlFor="ded-emi">
                <input
                  id="ded-emi"
                  type="number"
                  min={0}
                  value={draft.loanEmiDeduction}
                  onChange={(e) => updateNum('loanEmiDeduction', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Other Deductions" htmlFor="ded-other">
                <input
                  id="ded-other"
                  type="number"
                  min={0}
                  value={draft.otherDeductions}
                  onChange={(e) => updateNum('otherDeductions', e.target.value)}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.pfCapAt15000}
                  onChange={(e) => onChangeDraft({ ...draft, pfCapAt15000: e.target.checked })}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>Cap PF wage at statutory ₹15,000 ceiling (₹1,800/mo)</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.esiEnabled}
                  onChange={(e) => onChangeDraft({ ...draft, esiEnabled: e.target.checked })}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>Apply ESI if monthly gross ≤ ₹21,000</span>
              </label>
            </div>
          </Panel>
        </div>

        {/* Right Live Summary Column */}
        <div className="xl:col-span-5 xl:sticky xl:top-6 space-y-5">
          <Panel className="p-6 space-y-5">
            <div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Estimated Monthly Net Take-Home
              </span>
              <div className="mt-1 font-mono text-3xl font-semibold tracking-tight text-teal-700 dark:text-teal-400 tabular-nums">
                {formatCurrency(calc.netPayable, currency)}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums font-mono">
                Annual net: {formatCurrency(calc.annualNet, currency)} · CTC:{' '}
                {formatCurrency(calc.annualCtc, currency)}
              </p>
            </div>

            {/* Proportion Bar */}
            <div>
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                <div
                  className="bg-teal-600 dark:bg-teal-500 wb-bar-grow transition-all duration-300"
                  style={{ width: `${displayGrossRatio}%` }}
                />
                <div
                  className="bg-slate-400 dark:bg-slate-600 wb-bar-grow transition-all duration-300"
                  style={{ width: `${deductionRatio}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span>Take-home {displayGrossRatio.toFixed(1)}%</span>
                <span>Deductions {deductionRatio.toFixed(1)}%</span>
              </div>
            </div>

            {breakdownChartData.length > 0 && (
              <div className="flex items-center gap-4 pt-1">
                <div className="h-[110px] w-[110px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={breakdownChartData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={32}
                        outerRadius={50}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {breakdownChartData.map((d) => (
                          <Cell key={d.name} fill={d.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => formatCurrency(Number(val) || 0, currency)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-1 text-[11px]">
                  {breakdownChartData.map((d) => (
                    <div key={d.name} className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
                        <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: d.color }} />
                        {d.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-800 dark:text-slate-100">
                        {formatCurrency(d.value, currency, { compact: true })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Breakdown Ledger */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">Gross Earnings (before LOP)</span>
                <span className="font-mono tabular-nums font-medium">
                  {formatCurrency(calc.grossBeforeProration, currency)}
                </span>
              </div>
              {calc.overtimePay > 0 && (
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Included Overtime Pay</span>
                  <span className="font-mono tabular-nums text-teal-700 dark:text-teal-400">
                    +{formatCurrency(calc.overtimePay, currency)}
                  </span>
                </div>
              )}
              {calc.attendanceDeduction > 0 && (
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    Unpaid Leave Adjustment ({draft.unpaidLeaves}d)
                  </span>
                  <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400">
                    −{formatCurrency(calc.attendanceDeduction, currency)}
                  </span>
                </div>
              )}
              <div className="py-2.5 flex justify-between font-medium">
                <span className="text-slate-900 dark:text-slate-100">Adjusted Gross Salary</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(calc.grossSalary, currency)}
                </span>
              </div>
              <div className="py-2 flex justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Provident Fund (Employee 12%)</span>
                <span className="font-mono tabular-nums">
                  −{formatCurrency(calc.pfEmployee, currency)}
                </span>
              </div>
              <div className="py-2 flex justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">ESI Contribution</span>
                <span className="font-mono tabular-nums">
                  −{formatCurrency(calc.esiEmployee, currency)}
                </span>
              </div>
              <div className="py-2 flex justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Professional Tax ({draft.ptState})</span>
                <span className="font-mono tabular-nums">
                  −{formatCurrency(calc.professionalTax, currency)}
                </span>
              </div>
              <div className="py-2 flex justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Monthly TDS ({draft.taxRegime.toUpperCase()} · {draft.financialYear})
                </span>
                <span className="font-mono tabular-nums">
                  −{formatCurrency(calc.monthlyTds, currency)}
                </span>
              </div>
              <div className="py-2 flex justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Loan / Advance EMI</span>
                <span className="font-mono tabular-nums">
                  −{formatCurrency(calc.loanEmiDeduction, currency)}
                </span>
              </div>
              {calc.otherDeductions > 0 && (
                <div className="py-2 flex justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Other Deductions</span>
                  <span className="font-mono tabular-nums">
                    −{formatCurrency(calc.otherDeductions, currency)}
                  </span>
                </div>
              )}
              <div className="py-2.5 flex justify-between font-medium">
                <span className="text-slate-900 dark:text-slate-100">Total Deductions</span>
                <span className="font-mono tabular-nums text-rose-700 dark:text-rose-400">
                  −{formatCurrency(calc.totalDeductions, currency)}
                </span>
              </div>
            </div>

            {/* Equivalent Payout Rates */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
              <div>
                <div className="text-[11px] text-slate-400">Weekly Net</div>
                <div className="font-mono text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200 mt-0.5">
                  {formatCurrency(
                    convertMonthlyToFrequency(calc.netPayable, 'weekly', draft.workingDaysPerMonth),
                    currency
                  )}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Daily Net</div>
                <div className="font-mono text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200 mt-0.5">
                  {formatCurrency(
                    convertMonthlyToFrequency(calc.netPayable, 'daily', draft.workingDaysPerMonth),
                    currency
                  )}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Hourly Net</div>
                <div className="font-mono text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200 mt-0.5">
                  {formatCurrency(
                    convertMonthlyToFrequency(calc.netPayable, 'hourly', draft.workingDaysPerMonth, 8),
                    currency
                  )}
                </div>
              </div>
            </div>

            {/* Save to History */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Record Month" htmlFor="save-month">
                  <input
                    id="save-month"
                    type="month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className={inputClassName}
                  />
                </Field>
                <Field label="Note (Optional)" htmlFor="save-note">
                  <input
                    id="save-note"
                    type="text"
                    placeholder="e.g. Appraisal adjustment"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className={inputClassName}
                  />
                </Field>
              </div>
              <Button
                variant="primary"
                className="w-full"
                onClick={() => {
                  onSaveToHistory(month, note.trim(), currency);
                  setNote('');
                }}
              >
                Save to Salary History
              </Button>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
