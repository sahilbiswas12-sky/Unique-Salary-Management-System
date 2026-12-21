import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Plus, CheckCircle2, Download, Pencil, Trash2 } from 'lucide-react';
import { CompanyProfile, Employee, LoanRecord } from '../types';
import { formatCurrency, getLoanSummary } from '../utils/payroll';
import { computeLoanPrepaymentImpact } from '../utils/enterprise';
import { exportToCsv } from '../utils/exports';
import { generateSafeId, sanitizeText } from '../utils/validation';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  inputClassName,
  Modal,
  PageHeader,
  Panel,
  StatMetric,
  StatusText,
} from '../components/ui';

export function LoansView({
  company,
  employees,
  loans,
  onSaveLoan,
  onDeleteLoan,
  onRecordEmiPayment,
}: {
  company: CompanyProfile;
  employees: Employee[];
  loans: LoanRecord[];
  onSaveLoan: (loan: LoanRecord, isNew: boolean) => void;
  onDeleteLoan: (loanId: string) => void;
  onRecordEmiPayment: (loanId: string) => void;
}) {
  const [selectedLoanId, setSelectedLoanId] = useState(loans[0]?.id || '');
  const [editing, setEditing] = useState<{ loan: LoanRecord; isNew: boolean } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [extraMonthly, setExtraMonthly] = useState(0);
  const [lumpSum, setLumpSum] = useState(0);

  const summaries = useMemo(
    () => loans.map((l) => ({ loan: l, summary: getLoanSummary(l) })),
    [loans]
  );

  const activeTotalOutstanding = summaries.reduce((s, x) => s + x.summary.outstandingBalance, 0);
  const monthlyEmiLoad = summaries
    .filter((x) => x.loan.status === 'active')
    .reduce((s, x) => s + x.summary.emi, 0);
  const totalInterestLoad = summaries.reduce((s, x) => s + x.summary.totalInterest, 0);

  const activeSelected = summaries.find((x) => x.loan.id === selectedLoanId) || summaries[0];

  const prepayment = useMemo(
    () =>
      activeSelected
        ? computeLoanPrepaymentImpact(activeSelected.loan, extraMonthly, lumpSum)
        : null,
    [activeSelected, extraMonthly, lumpSum]
  );

  const handleExportSchedule = () => {
    if (!activeSelected) return;
    exportToCsv(
      ['Installment', 'Due Date', 'EMI', 'Principal', 'Interest', 'Closing Balance', 'Status'],
      activeSelected.summary.schedule.map((row) => [
        row.installment,
        row.dueDate,
        row.emi,
        row.principalComponent,
        row.interestComponent,
        row.closingBalance,
        row.status,
      ]),
      `${activeSelected.loan.title.replace(/\s+/g, '_')}_Schedule.csv`
    );
  };

  const openNew = () => {
    const emp = employees[0];
    setEditing({
      isNew: true,
      loan: {
        id: generateSafeId('loan'),
        companyId: company.id,
        employeeId: emp?.id || 'emp_self',
        employeeName: emp?.fullName || 'Employee',
        title: '',
        type: 'personal_loan',
        principalAmount: 0,
        annualInterestRate: 0,
        tenureMonths: 12,
        startDate: new Date().toISOString().slice(0, 10),
        paidInstallments: 0,
        currency: company.currency,
        status: 'active',
      },
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.loan.title.trim()) return;
    const emp = employees.find((x) => x.id === editing.loan.employeeId);
    const tenure = Math.max(1, Math.min(360, editing.loan.tenureMonths));
    const paid = Math.min(tenure, Math.max(0, editing.loan.paidInstallments));
    const saved: LoanRecord = {
      ...editing.loan,
      title: sanitizeText(editing.loan.title, 120),
      employeeName: emp?.fullName || editing.loan.employeeName,
      principalAmount: Math.max(1000, editing.loan.principalAmount),
      annualInterestRate: Math.max(0, Math.min(50, editing.loan.annualInterestRate)),
      tenureMonths: tenure,
      paidInstallments: paid,
      status: paid >= tenure ? 'closed' : editing.loan.status,
    };
    onSaveLoan(saved, editing.isNew);
    setSelectedLoanId(saved.id);
    setEditing(null);
  };

  const pieData = activeSelected
    ? [
        { name: 'Principal', value: activeSelected.loan.principalAmount, color: '#0F766E' },
        { name: 'Total Interest', value: Math.max(0, activeSelected.summary.totalInterest), color: '#D97706' },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Loans & Advance Salary"
        description="Add, edit, or delete personal loans and salary advances with live reducing-balance EMI amortization charts."
        actions={
          <Button variant="primary" onClick={openNew}>
            <Plus className="w-4 h-4" />
            <span>Add Loan / Advance</span>
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatMetric index={0} label="Total Outstanding Balance" value={formatCurrency(activeTotalOutstanding, company.currency)} tone="warning" />
        <StatMetric index={1} label="Monthly EMI Commitment" value={formatCurrency(monthlyEmiLoad, company.currency)} />
        <StatMetric index={2} label="Projected Total Interest" value={formatCurrency(totalInterestLoad, company.currency)} />
      </div>

      {loans.length === 0 ? (
        <Panel>
          <EmptyState
            illustration="finance"
            title="No loans or advances recorded"
            description="Add a personal loan or company salary advance to calculate EMIs, simulate early prepayments, and track repayment schedules."
            actionLabel="Add Loan / Advance"
            onAction={openNew}
          />
        </Panel>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-3">
            {summaries.map(({ loan, summary }) => {
              const pct = Math.min(100, Math.round((loan.paidInstallments / Math.max(1, loan.tenureMonths)) * 100));
              const isSelected = activeSelected?.loan.id === loan.id;
              return (
                <div
                  key={loan.id}
                  onClick={() => setSelectedLoanId(loan.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setSelectedLoanId(loan.id)}
                  className={`p-5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white dark:bg-[#111827] border-teal-600 dark:border-teal-500'
                      : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {loan.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {loan.employeeName} · {loan.annualInterestRate}% p.a. · {loan.tenureMonths}m
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusText status={loan.status} />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditing({ loan: { ...loan }, isNew: false });
                        }}
                        aria-label={`Edit loan ${loan.title}`}
                        className="p-1 text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteId(loan.id);
                        }}
                        aria-label={`Delete loan ${loan.title}`}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between">
                    <div>
                      <div className="text-[11px] text-slate-400">Outstanding</div>
                      <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatCurrency(summary.outstandingBalance, loan.currency)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-400">Monthly EMI</div>
                      <div className="font-mono text-sm font-medium tabular-nums text-teal-700 dark:text-teal-400">
                        {formatCurrency(summary.emi, loan.currency)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-teal-600 dark:bg-teal-500 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{loan.paidInstallments} / {loan.tenureMonths} paid</span>
                      <span>{summary.remainingInstallments} left</span>
                    </div>
                  </div>

                  {loan.status === 'active' && (
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRecordEmiPayment(loan.id);
                        }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Record Next EMI Payment</span>
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <Panel className="lg:col-span-7 overflow-hidden">
            {activeSelected && (
              <>
                <div className="p-5 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-7">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Principal vs. Interest — {activeSelected.loan.title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Total payable {formatCurrency(activeSelected.summary.totalPayable, activeSelected.loan.currency)} over {activeSelected.loan.tenureMonths} installments.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                      {pieData.map((d) => (
                        <div key={d.name} className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: d.color }} />
                          <span className="text-slate-600 dark:text-slate-300">{d.name}:</span>
                          <span className="font-mono tabular-nums font-medium">{formatCurrency(d.value, activeSelected.loan.currency)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <Button size="sm" variant="secondary" onClick={handleExportSchedule}>
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Schedule CSV</span>
                      </Button>
                    </div>
                  </div>
                  <div className="sm:col-span-5 h-[130px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={34} outerRadius={54} paddingAngle={2} stroke="none">
                          {pieData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                        </Pie>
                        <Tooltip formatter={(value: unknown) => formatCurrency(Number(value), activeSelected.loan.currency)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {prepayment && prepayment.curve.length > 0 && (
                  <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4 bg-slate-50/40 dark:bg-slate-900/30">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Early Prepayment & Lump-Sum Simulator
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Model extra monthly payments or a one-time principal reduction.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                        <div>
                          <span className="text-slate-400">Months saved:</span>{' '}
                          <span className="font-mono font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                            {prepayment.monthsSaved}m
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400">Interest saved:</span>{' '}
                          <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {formatCurrency(prepayment.interestSaved, activeSelected.loan.currency)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field label={`Extra Monthly Payment (${activeSelected.loan.currency})`} htmlFor="loan-extra">
                        <input
                          id="loan-extra"
                          type="number"
                          min={0}
                          value={extraMonthly}
                          onChange={(e) => setExtraMonthly(Math.max(0, Number(e.target.value) || 0))}
                          className={`${inputClassName} font-mono tabular-nums`}
                        />
                      </Field>
                      <Field label={`One-Time Lump Sum (${activeSelected.loan.currency})`} htmlFor="loan-lump">
                        <input
                          id="loan-lump"
                          type="number"
                          min={0}
                          value={lumpSum}
                          onChange={(e) => setLumpSum(Math.max(0, Number(e.target.value) || 0))}
                          className={`${inputClassName} font-mono tabular-nums`}
                        />
                      </Field>
                    </div>

                    <div className="h-[190px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={prepayment.curve} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                          <XAxis dataKey="month" tickFormatter={(m) => `M${m}`} tick={{ fontSize: 11, fill: '#64748B' }} />
                          <YAxis tickFormatter={(v) => formatCurrency(Number(v), activeSelected.loan.currency, { compact: true })} tick={{ fontSize: 11, fill: '#64748B' }} width={64} />
                          <Tooltip
                            formatter={(val: unknown) => formatCurrency(Number(val) || 0, activeSelected.loan.currency)}
                            labelFormatter={(m) => `Month ${m}`}
                            contentStyle={{
                              backgroundColor: '#0F172A',
                              borderColor: '#334155',
                              borderRadius: 8,
                              color: '#F8FAFC',
                              fontSize: 12,
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <Area type="monotone" dataKey="standard" name="Standard Balance" stroke="#94A3B8" fill="#94A3B8" fillOpacity={0.14} strokeWidth={2} />
                          <Area type="monotone" dataKey="accelerated" name="With Prepayment" stroke="#0F766E" fill="#0F766E" fillOpacity={0.22} strokeWidth={2} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto max-h-[420px]">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 px-4">#</th>
                        <th className="py-2.5 px-3">Due Date</th>
                        <th className="py-2.5 px-3 text-right">EMI</th>
                        <th className="py-2.5 px-3 text-right">Principal</th>
                        <th className="py-2.5 px-3 text-right">Interest</th>
                        <th className="py-2.5 px-3 text-right">Balance</th>
                        <th className="py-2.5 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {activeSelected.summary.schedule.map((row) => (
                        <tr key={row.installment} className={row.status === 'paid' ? 'opacity-65' : ''}>
                          <td className="py-2.5 px-4">{row.installment}</td>
                          <td className="py-2.5 px-3">{row.dueDate}</td>
                          <td className="py-2.5 px-3 text-right">{formatCurrency(row.emi, activeSelected.loan.currency)}</td>
                          <td className="py-2.5 px-3 text-right">{formatCurrency(row.principalComponent, activeSelected.loan.currency)}</td>
                          <td className="py-2.5 px-3 text-right text-slate-500">{formatCurrency(row.interestComponent, activeSelected.loan.currency)}</td>
                          <td className="py-2.5 px-3 text-right font-medium">{formatCurrency(row.closingBalance, activeSelected.loan.currency)}</td>
                          <td className="py-2.5 px-4 font-sans"><StatusText status={row.status === 'paid' ? 'paid' : 'pending'} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Panel>
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing?.isNew ? 'Record New Loan or Advance' : 'Edit Loan / Advance'}>
        {editing && (
          <form onSubmit={handleSave} className="space-y-4">
            <Field label="Loan / Advance Title" htmlFor="loan-title">
              <input id="loan-title" type="text" required value={editing.loan.title} onChange={(e) => setEditing({ ...editing, loan: { ...editing.loan, title: e.target.value } })} className={inputClassName} />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Employee" htmlFor="loan-emp">
                <select id="loan-emp" value={editing.loan.employeeId} onChange={(e) => setEditing({ ...editing, loan: { ...editing.loan, employeeId: e.target.value } })} className={inputClassName}>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
                </select>
              </Field>
              <Field label="Loan Type" htmlFor="loan-type">
                <select id="loan-type" value={editing.loan.type} onChange={(e) => setEditing({ ...editing, loan: { ...editing.loan, type: e.target.value as LoanRecord['type'] } })} className={inputClassName}>
                  <option value="personal_loan">Personal Loan</option>
                  <option value="salary_advance">Company Salary Advance</option>
                  <option value="housing_loan">Housing Loan</option>
                  <option value="vehicle_loan">Vehicle Loan</option>
                </select>
              </Field>
              <Field label="Principal Amount" htmlFor="loan-principal">
                <input id="loan-principal" type="number" min={1000} value={editing.loan.principalAmount} onChange={(e) => setEditing({ ...editing, loan: { ...editing.loan, principalAmount: Number(e.target.value) || 0 } })} className={`${inputClassName} font-mono tabular-nums`} />
              </Field>
              <Field label="Annual Interest Rate (%)" htmlFor="loan-rate">
                <input id="loan-rate" type="number" step="0.1" min={0} max={50} value={editing.loan.annualInterestRate} onChange={(e) => setEditing({ ...editing, loan: { ...editing.loan, annualInterestRate: Number(e.target.value) || 0 } })} className={`${inputClassName} font-mono tabular-nums`} />
              </Field>
              <Field label="Tenure (Months)" htmlFor="loan-tenure">
                <input id="loan-tenure" type="number" min={1} max={360} value={editing.loan.tenureMonths} onChange={(e) => setEditing({ ...editing, loan: { ...editing.loan, tenureMonths: Number(e.target.value) || 12 } })} className={`${inputClassName} font-mono tabular-nums`} />
              </Field>
              <Field label="Paid Installments" htmlFor="loan-paid">
                <input id="loan-paid" type="number" min={0} max={editing.loan.tenureMonths} value={editing.loan.paidInstallments} onChange={(e) => setEditing({ ...editing, loan: { ...editing.loan, paidInstallments: Number(e.target.value) || 0 } })} className={`${inputClassName} font-mono tabular-nums`} />
              </Field>
              <Field label="Start Date" htmlFor="loan-start">
                <input id="loan-start" type="date" value={editing.loan.startDate} onChange={(e) => setEditing({ ...editing, loan: { ...editing.loan, startDate: e.target.value } })} className={inputClassName} />
              </Field>
              <Field label="Status" htmlFor="loan-status">
                <select id="loan-status" value={editing.loan.status} onChange={(e) => setEditing({ ...editing, loan: { ...editing.loan, status: e.target.value as LoanRecord['status'] } })} className={inputClassName}>
                  <option value="active">Active</option>
                  <option value="closed">Closed</option>
                </select>
              </Field>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" variant="primary">{editing.isNew ? 'Create Schedule' : 'Update Loan'}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={deleteId !== null}
        title="Delete loan schedule?"
        message="This will remove the loan and its amortization schedule from your workspace."
        confirmLabel="Delete Loan"
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) onDeleteLoan(deleteId);
          setDeleteId(null);
        }}
      />
    </div>
  );
}
