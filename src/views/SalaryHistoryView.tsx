import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Check, Download, FileSpreadsheet, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { CompanyProfile, CurrencyCode, Employee, SalaryRecord } from '../types';
import { CURRENCY_CONFIG, formatCurrency } from '../utils/payroll';
import { computePayrollVariance } from '../utils/enterprise';
import { exportToCsv, exportToExcel } from '../utils/exports';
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
} from '../components/ui';

export function SalaryHistoryView({
  company,
  employees,
  records,
  onApprove,
  onDelete,
  onSaveRecord,
}: {
  company: CompanyProfile;
  employees: Employee[];
  records: SalaryRecord[];
  onApprove: (id: string) => void;
  onDelete: (id: string) => void;
  onSaveRecord: (rec: SalaryRecord, isNew: boolean) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending' | 'processing'>('all');
  const [sortBy, setSortBy] = useState<'month_desc' | 'month_asc' | 'net_desc'>('month_desc');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ rec: SalaryRecord; isNew: boolean } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = records.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q && !`${r.employeeName} ${r.month} ${r.note || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'month_asc') return a.month.localeCompare(b.month);
      if (sortBy === 'net_desc') return b.netPayable - a.netPayable;
      return b.month.localeCompare(a.month);
    });
  }, [records, search, statusFilter, sortBy]);

  const totalGross = filtered.reduce((sum, r) => sum + r.grossSalary, 0);
  const totalNet = filtered.reduce((sum, r) => sum + r.netPayable, 0);
  const totalBonus = filtered.reduce((sum, r) => sum + r.bonus, 0);
  const avgNet = filtered.length > 0 ? totalNet / filtered.length : 0;
  const variance = useMemo(() => computePayrollVariance(records), [records]);

  const fmtDelta = (delta: number | null) => {
    if (delta === null) return undefined;
    const sign = delta > 0 ? '+' : '';
    return `${sign}${delta}% vs ${variance.previousMonth}`;
  };

  const sortedAsc = [...records].sort((a, b) => a.month.localeCompare(b.month));
  const chartData = sortedAsc.slice(-8).map((r) => ({
    label: `${r.month} (${r.employeeName.split(' ')[0]})`,
    gross: r.grossSalary,
    net: r.netPayable,
  }));

  const openNewModal = () => {
    const primary = employees[0];
    setEditing({
      isNew: true,
      rec: {
        id: generateSafeId('sal'),
        companyId: company.id,
        employeeId: primary?.id || 'emp_self',
        employeeName: primary?.fullName || 'Primary Earner',
        month: '2026-12',
        paymentDate: '2026-12-28',
        currency: company.currency,
        basic: 0,
        hra: 0,
        da: 0,
        specialAllowance: 0,
        conveyance: 0,
        medical: 0,
        bonus: 0,
        overtimePay: 0,
        grossSalary: 0,
        pfEmployee: 0,
        esiEmployee: 0,
        professionalTax: 0,
        tds: 0,
        loanEmi: 0,
        otherDeductions: 0,
        totalDeductions: 0,
        netPayable: 0,
        workingDays: 22,
        paidLeaves: 0,
        unpaidLeaves: 0,
        overtimeHours: 0,
        status: 'pending',
        note: '',
      },
    });
  };

  const updateEditNum = (field: keyof SalaryRecord, raw: string) => {
    if (!editing) return;
    const val = Math.max(0, Number(raw) || 0);
    const next = { ...editing.rec, [field]: val };
    const gross =
      next.basic +
      next.hra +
      next.da +
      next.specialAllowance +
      next.conveyance +
      next.medical +
      next.bonus +
      next.overtimePay;
    const deductions =
      next.pfEmployee +
      next.esiEmployee +
      next.professionalTax +
      next.tds +
      next.loanEmi +
      next.otherDeductions;
    next.grossSalary = Math.round(gross);
    next.totalDeductions = Math.round(deductions);
    next.netPayable = Math.max(0, Math.round(gross - deductions));
    setEditing({ ...editing, rec: next });
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    onSaveRecord(
      {
        ...editing.rec,
        employeeName: sanitizeText(editing.rec.employeeName, 120) || 'Employee',
        note: sanitizeText(editing.rec.note || '', 240),
      },
      editing.isNew
    );
    setEditing(null);
  };

  const handleExportCsv = () => {
    exportToCsv(
      ['Month', 'Employee', 'Pay Date', 'Currency', 'Basic', 'HRA', 'Bonus', 'Gross', 'PF', 'PT', 'TDS', 'Total Deductions', 'Net Pay', 'Status', 'Note'],
      filtered.map((r) => [
        r.month, r.employeeName, r.paymentDate, r.currency, r.basic, r.hra, r.bonus,
        r.grossSalary, r.pfEmployee, r.professionalTax, r.tds, r.totalDeductions,
        r.netPayable, r.status, r.note || '',
      ]),
      `${company.name.replace(/\s+/g, '_')}_Salary_History.csv`
    );
  };

  const handleExportExcel = () => {
    exportToExcel(
      [
        {
          name: 'Salary History',
          rows: filtered.map((r) => ({
            Month: r.month,
            Employee: r.employeeName,
            PaymentDate: r.paymentDate,
            Currency: r.currency,
            Basic: r.basic,
            HRA: r.hra,
            Bonus: r.bonus,
            GrossSalary: r.grossSalary,
            PF: r.pfEmployee,
            ESI: r.esiEmployee,
            ProfessionalTax: r.professionalTax,
            TDS: r.tds,
            LoanEMI: r.loanEmi,
            TotalDeductions: r.totalDeductions,
            NetPayable: r.netPayable,
            Status: r.status,
            Note: r.note || '',
          })),
        },
      ],
      `${company.name.replace(/\s+/g, '_')}_Salary_History.xlsx`
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Salary History"
        description="Add, edit, approve, compare, or delete monthly salary statements, bonuses, and increments."
        actions={
          <>
            <Button variant="secondary" onClick={handleExportCsv}>
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </Button>
            <Button variant="secondary" onClick={handleExportExcel}>
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Excel</span>
            </Button>
            <Button variant="primary" onClick={openNewModal}>
              <Plus className="w-4 h-4" />
              <span>Add Record</span>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatMetric index={0} label="Total Gross Recorded" value={formatCurrency(totalGross, company.currency)} meta={fmtDelta(variance.grossDeltaPercent)} />
        <StatMetric index={1} label="Total Net Disbursed" value={formatCurrency(totalNet, company.currency)} meta={fmtDelta(variance.netDeltaPercent)} tone="positive" />
        <StatMetric index={2} label="Average Net / Record" value={formatCurrency(avgNet, company.currency)} meta={variance.previousMonth ? `Ded. Δ ${fmtDelta(variance.deductionDeltaPercent)}` : undefined} />
        <StatMetric index={3} label="Total Bonuses Paid" value={formatCurrency(totalBonus, company.currency)} />
      </div>

      {chartData.length > 0 && (
        <Panel className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Salary & Increment Comparison
          </h2>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => formatCurrency(Number(v), company.currency, { compact: true })}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <Tooltip formatter={(value: unknown) => formatCurrency(Number(value), company.currency)} />
                <Bar dataKey="gross" name="Gross" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="net" name="Net Pay" fill="#0F766E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      )}

      <Panel className="overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search salary history"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee, month, or note..."
              className={`${inputClassName} pl-9`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900">
              {(['all', 'paid', 'pending', 'processing'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <select
              aria-label="Sort salary history"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 min-h-[34px]"
            >
              <option value="month_desc">Newest First</option>
              <option value="month_asc">Oldest First</option>
              <option value="net_desc">Highest Net Pay</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            illustration="payroll"
            title="No salary records found"
            description="Add a new record manually or save one from the Salary Calculator."
            actionLabel="Add Record"
            onAction={openNewModal}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 px-5">Month</th>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3 text-right">Gross</th>
                  <th className="py-2.5 px-3 text-right">Bonus</th>
                  <th className="py-2.5 px-3 text-right">Deductions</th>
                  <th className="py-2.5 px-3 text-right">Net Payable</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-5 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {rec.month}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {rec.employeeName}
                      </div>
                      {rec.note && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                          {rec.note}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                      {formatCurrency(rec.grossSalary, rec.currency)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-teal-700 dark:text-teal-400">
                      {rec.bonus > 0 ? `+${formatCurrency(rec.bonus, rec.currency)}` : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      −{formatCurrency(rec.totalDeductions, rec.currency)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(rec.netPayable, rec.currency)}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        aria-label={`Change status for ${rec.employeeName} ${rec.month}`}
                        value={rec.status}
                        onChange={(e) =>
                          onSaveRecord(
                            { ...rec, status: e.target.value as SalaryRecord['status'] },
                            false
                          )
                        }
                        className="text-xs font-medium bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 rounded px-1.5 py-0.5 cursor-pointer text-slate-700 dark:text-slate-200"
                      >
                        <option value="paid">Paid</option>
                        <option value="pending">Pending</option>
                        <option value="processing">Processing</option>
                      </select>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {rec.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => onApprove(rec.id)}
                            aria-label={`Approve salary record for ${rec.employeeName} ${rec.month}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditing({ rec: { ...rec }, isNew: false })}
                          aria-label={`Edit salary record for ${rec.employeeName} ${rec.month}`}
                          className="p-1 text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rec.id)}
                          aria-label={`Delete salary record for ${rec.employeeName} ${rec.month}`}
                          className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Edit / Add Salary Record Modal */}
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.isNew ? 'Add Salary Record' : 'Edit Salary Record'}
        description="Gross salary, total deductions, and net payable recalculate automatically as you type."
        maxWidth="max-w-2xl"
      >
        {editing && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Employee Name" htmlFor="sr-name">
                <input
                  id="sr-name"
                  type="text"
                  required
                  value={editing.rec.employeeName}
                  onChange={(e) =>
                    setEditing({ ...editing, rec: { ...editing.rec, employeeName: e.target.value } })
                  }
                  className={inputClassName}
                />
              </Field>
              <Field label="Month" htmlFor="sr-month">
                <input
                  id="sr-month"
                  type="month"
                  required
                  value={editing.rec.month}
                  onChange={(e) =>
                    setEditing({ ...editing, rec: { ...editing.rec, month: e.target.value } })
                  }
                  className={inputClassName}
                />
              </Field>
              <Field label="Currency" htmlFor="sr-curr">
                <select
                  id="sr-curr"
                  value={editing.rec.currency}
                  onChange={(e) =>
                    setEditing({ ...editing, rec: { ...editing.rec, currency: e.target.value as CurrencyCode } })
                  }
                  className={inputClassName}
                >
                  {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Field label="Basic" htmlFor="sr-basic"><input id="sr-basic" type="number" min={0} value={editing.rec.basic} onChange={(e) => updateEditNum('basic', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
              <Field label="HRA" htmlFor="sr-hra"><input id="sr-hra" type="number" min={0} value={editing.rec.hra} onChange={(e) => updateEditNum('hra', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
              <Field label="DA" htmlFor="sr-da"><input id="sr-da" type="number" min={0} value={editing.rec.da} onChange={(e) => updateEditNum('da', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
              <Field label="Special" htmlFor="sr-spec"><input id="sr-spec" type="number" min={0} value={editing.rec.specialAllowance} onChange={(e) => updateEditNum('specialAllowance', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
              <Field label="Conveyance" htmlFor="sr-conv"><input id="sr-conv" type="number" min={0} value={editing.rec.conveyance} onChange={(e) => updateEditNum('conveyance', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
              <Field label="Medical" htmlFor="sr-med"><input id="sr-med" type="number" min={0} value={editing.rec.medical} onChange={(e) => updateEditNum('medical', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
              <Field label="Bonus" htmlFor="sr-bonus"><input id="sr-bonus" type="number" min={0} value={editing.rec.bonus} onChange={(e) => updateEditNum('bonus', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
              <Field label="Overtime Pay" htmlFor="sr-ot"><input id="sr-ot" type="number" min={0} value={editing.rec.overtimePay} onChange={(e) => updateEditNum('overtimePay', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Field label="PF (Employee)" htmlFor="sr-pf"><input id="sr-pf" type="number" min={0} value={editing.rec.pfEmployee} onChange={(e) => updateEditNum('pfEmployee', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
              <Field label="ESI" htmlFor="sr-esi"><input id="sr-esi" type="number" min={0} value={editing.rec.esiEmployee} onChange={(e) => updateEditNum('esiEmployee', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
              <Field label="Prof. Tax" htmlFor="sr-pt"><input id="sr-pt" type="number" min={0} value={editing.rec.professionalTax} onChange={(e) => updateEditNum('professionalTax', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
              <Field label="TDS / Tax" htmlFor="sr-tds"><input id="sr-tds" type="number" min={0} value={editing.rec.tds} onChange={(e) => updateEditNum('tds', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
              <Field label="Loan EMI" htmlFor="sr-emi"><input id="sr-emi" type="number" min={0} value={editing.rec.loanEmi} onChange={(e) => updateEditNum('loanEmi', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
              <Field label="Other Ded." htmlFor="sr-oth"><input id="sr-oth" type="number" min={0} value={editing.rec.otherDeductions} onChange={(e) => updateEditNum('otherDeductions', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Field label="Status" htmlFor="sr-status">
                <select
                  id="sr-status"
                  value={editing.rec.status}
                  onChange={(e) =>
                    setEditing({ ...editing, rec: { ...editing.rec, status: e.target.value as SalaryRecord['status'] } })
                  }
                  className={inputClassName}
                >
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                  <option value="processing">Processing</option>
                </select>
              </Field>
              <Field label="Payment Date" htmlFor="sr-date">
                <input
                  id="sr-date"
                  type="date"
                  value={editing.rec.paymentDate}
                  onChange={(e) =>
                    setEditing({ ...editing, rec: { ...editing.rec, paymentDate: e.target.value } })
                  }
                  className={inputClassName}
                />
              </Field>
              <Field label="Note" htmlFor="sr-note">
                <input
                  id="sr-note"
                  type="text"
                  value={editing.rec.note || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, rec: { ...editing.rec, note: e.target.value } })
                  }
                  placeholder="Optional remark"
                  className={inputClassName}
                />
              </Field>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div>
                <span className="text-slate-500">Gross:</span>{' '}
                <span className="font-mono font-semibold tabular-nums">{formatCurrency(editing.rec.grossSalary, editing.rec.currency)}</span>
              </div>
              <div>
                <span className="text-slate-500">Deductions:</span>{' '}
                <span className="font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-400">−{formatCurrency(editing.rec.totalDeductions, editing.rec.currency)}</span>
              </div>
              <div>
                <span className="text-slate-500">Net Payable:</span>{' '}
                <span className="font-mono text-sm font-semibold tabular-nums text-teal-700 dark:text-teal-400">{formatCurrency(editing.rec.netPayable, editing.rec.currency)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" variant="primary">
                {editing.isNew ? 'Save Record' : 'Update Record'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title="Delete salary record?"
        message="This will permanently remove the selected monthly record from your salary history and recalculate summary totals."
        confirmLabel="Delete Record"
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) onDelete(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
      />
    </div>
  );
}
