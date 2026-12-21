import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, FileText, Play, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AttendanceEntry,
  CompanyProfile,
  Employee,
  LoanRecord,
  PayrollRun,
  ReimbursementClaim,
} from '../types';
import { computePayrollRunRows } from '../utils/company';
import { downloadPayrollBatchPdf, exportToCsv } from '../utils/exports';
import { formatCurrency } from '../utils/payroll';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  HeroBanner,
  Panel,
  StatMetric,
  StatusText,
} from '../components/ui';
import { PAYROLL_BATCH_GRAPHIC_URL } from '../data/seed';

export function PayrollRunView({
  company,
  employees,
  attendance,
  loans,
  reimbursements,
  payrollRuns,
  onRunPayrollBatch,
  onDeletePayrollRun,
  onNavigate,
}: {
  company: CompanyProfile;
  employees: Employee[];
  attendance: AttendanceEntry[];
  loans: LoanRecord[];
  reimbursements: ReimbursementClaim[];
  payrollRuns: PayrollRun[];
  onRunPayrollBatch: (payload: {
    month: string;
    paymentDate: string;
    notes: string;
    rows: ReturnType<typeof computePayrollRunRows>;
  }) => void;
  onDeletePayrollRun: (id: string) => void;
  onNavigate: (view: string) => void;
}) {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [notes, setNotes] = useState('');
  const [bonusOverrides, setBonusOverrides] = useState<Record<string, number>>({});
  const [excludedIds, setExcludedIds] = useState<Record<string, boolean>>({});
  const [confirmPost, setConfirmPost] = useState(false);

  const departments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      if (e.department) set.add(e.department);
    });
    return Array.from(set).sort();
  }, [employees]);

  const draftRows = useMemo(
    () =>
      computePayrollRunRows({
        employees:
          departmentFilter === 'all'
            ? employees
            : employees.filter((e) => e.department === departmentFilter),
        attendance,
        loans,
        reimbursements,
        month,
        bonusOverrides,
      }),
    [employees, attendance, loans, reimbursements, month, bonusOverrides, departmentFilter]
  );

  const selectedRows = useMemo(
    () => draftRows.filter((r) => !excludedIds[r.employee.id]),
    [draftRows, excludedIds]
  );

  const totals = useMemo(() => {
    return selectedRows.reduce(
      (acc, r) => ({
        gross: acc.gross + r.grossSalary,
        deductions: acc.deductions + r.totalDeductions,
        reimbursements: acc.reimbursements + r.approvedReimbursements,
        net: acc.net + r.netPayable,
      }),
      { gross: 0, deductions: 0, reimbursements: 0, net: 0 }
    );
  }, [selectedRows]);

  const deptAllocationData = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of selectedRows) {
      const dept = r.employee.department || 'Unassigned';
      map.set(dept, (map.get(dept) || 0) + r.netPayable);
    }
    return Array.from(map.entries())
      .map(([department, payout]) => ({ department, payout: Math.round(payout) }))
      .sort((a, b) => b.payout - a.payout);
  }, [selectedRows]);

  const toggleInclude = (id: string) => {
    setExcludedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const selectAllRows = () => setExcludedIds({});
  const clearAllRows = () => {
    const next: Record<string, boolean> = {};
    draftRows.forEach((r) => {
      next[r.employee.id] = true;
    });
    setExcludedIds(next);
  };

  const handleExportBankCsv = () => {
    exportToCsv(
      ['Emp Code', 'Employee Name', 'Department', 'Bank Name', 'Account (Masked)', 'Gross Salary', 'Deductions', 'Reimbursements', 'Net Payout', 'Currency', 'Pay Date'],
      selectedRows.map((r) => [
        r.employee.employeeCode,
        r.employee.fullName,
        r.employee.department,
        r.employee.bankName,
        `XXXX${r.employee.bankAccountLast4}`,
        r.grossSalary,
        r.totalDeductions,
        r.approvedReimbursements,
        r.netPayable,
        company.currency,
        paymentDate,
      ]),
      `${company.name.replace(/\s+/g, '_')}_Bank_Payout_${month}.csv`
    );
  };

  const handleConfirmRun = () => {
    if (selectedRows.length === 0) return;
    onRunPayrollBatch({
      month,
      paymentDate,
      notes,
      rows: selectedRows,
    });
    setConfirmPost(false);
    setBonusOverrides({});
    setNotes('');
  };

  return (
    <div className="space-y-6">
      <HeroBanner
        imageSrc={PAYROLL_BATCH_GRAPHIC_URL}
        imageAlt="Automated payroll batch processing graphic"
        kicker={`${company.name} · Batch Processing`}
        title="Payroll Run Center"
        description="Process monthly payroll across every active employee with automatic attendance proration, active loan EMI deductions, and approved expense claims."
        actions={
          <>
            {selectedRows.length > 0 && (
              <Button variant="secondary" size="sm" onClick={handleExportBankCsv}>
                <Download className="w-3.5 h-3.5" /> Bank Payout CSV
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              disabled={selectedRows.length === 0}
              onClick={() => setConfirmPost(true)}
            >
              <Play className="w-3.5 h-3.5" /> Post Payroll Run
            </Button>
          </>
        }
      />

      <Panel className="p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="pr-month" className="block text-[11px] font-medium text-slate-500 mb-1">
              Pay Period (Month)
            </label>
            <input
              id="pr-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 font-mono"
            />
          </div>
          <div>
            <label htmlFor="pr-date" className="block text-[11px] font-medium text-slate-500 mb-1">
              Disbursement Date
            </label>
            <input
              id="pr-date"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 font-mono"
            />
          </div>
          <div>
            <label htmlFor="pr-dept" className="block text-[11px] font-medium text-slate-500 mb-1">
              Department Scope
            </label>
            <select
              id="pr-dept"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="all">All Active Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pr-notes" className="block text-[11px] font-medium text-slate-500 mb-1">
              Batch Reference Note
            </label>
            <input
              id="pr-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Regular monthly cycle"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatMetric
          index={0}
          label="Employees Selected"
          value={`${selectedRows.length} / ${draftRows.length}`}
          meta="Active & probation staff"
        />
        <StatMetric
          index={1}
          label="Total Gross Earnings"
          value={formatCurrency(totals.gross, company.currency)}
          meta="After attendance & overtime"
        />
        <StatMetric
          index={2}
          label="Deductions & EMI"
          value={formatCurrency(totals.deductions, company.currency)}
          meta="PF, ESI, PT, TDS & loan EMI"
          tone="warning"
        />
        <StatMetric
          index={3}
          label="Net Payout (incl. Claims)"
          value={formatCurrency(totals.net, company.currency)}
          meta={`${formatCurrency(totals.reimbursements, company.currency)} in approved claims`}
          tone="positive"
        />
      </div>

      {deptAllocationData.length > 0 && (
        <Panel className="p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Payout Allocation by Department
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live net disbursement split across selected employees for {month}.
            </p>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptAllocationData} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.12)' }}
                  formatter={(val) => formatCurrency(Number(val) || 0, company.currency)}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: 8,
                    color: '#F8FAFC',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="payout" name="Net Payout" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      )}

      <Panel>
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Live Payroll Preview — {month}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Review calculations or apply one-time bonus adjustments before posting.
            </p>
          </div>
          {draftRows.length > 0 && (
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={selectAllRows}>
                Select All
              </Button>
              <Button size="sm" variant="ghost" onClick={clearAllRows}>
                Clear All
              </Button>
            </div>
          )}
        </div>

        {draftRows.length === 0 ? (
          <EmptyState
            illustration="payroll"
            title="No active employees ready for payroll"
            description="Add active or probation employees in the Employees directory first to compute a live monthly payroll batch."
            actionLabel="Go to Employees"
            onAction={() => onNavigate('employees')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 w-10">Incl.</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Days / OT</th>
                  <th className="py-3 px-4 text-right">Bonus Adj.</th>
                  <th className="py-3 px-4 text-right">Gross</th>
                  <th className="py-3 px-4 text-right">PF / TDS / EMI</th>
                  <th className="py-3 px-4 text-right">Claims</th>
                  <th className="py-3 px-4 text-right">Net Payable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {draftRows.map((r) => {
                  const included = !excludedIds[r.employee.id];
                  return (
                    <tr
                      key={r.employee.id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${!included ? 'opacity-50' : ''}`}
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={included}
                          onChange={() => toggleInclude(r.employee.id)}
                          aria-label={`Include ${r.employee.fullName} in payroll`}
                          className="rounded border-slate-300 text-teal-700 focus:ring-teal-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {r.employee.fullName}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {r.employee.employeeCode} · {r.employee.department}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {r.workingDays - r.unpaidLeaves}/{r.workingDays}d
                        {r.overtimeHours > 0 ? ` · ${r.overtimeHours}h OT` : ''}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <input
                          type="number"
                          min={0}
                          aria-label={`Bonus adjustment for ${r.employee.fullName}`}
                          value={bonusOverrides[r.employee.id] ?? 0}
                          onChange={(e) =>
                            setBonusOverrides((prev) => ({
                              ...prev,
                              [r.employee.id]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-24 text-right rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono text-slate-900 dark:text-slate-100"
                        />
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatCurrency(r.grossSalary, company.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400 whitespace-nowrap">
                        {formatCurrency(r.totalDeductions, company.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatCurrency(r.approvedReimbursements, company.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400 whitespace-nowrap">
                        {formatCurrency(r.netPayable, company.currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel>
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Completed Batch Runs
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Audit trail of posted company payroll runs with instant PDF payout sheets.
          </p>
        </div>

        {payrollRuns.length === 0 ? (
          <EmptyState
            illustration="payroll"
            title="No payroll runs posted yet"
            description="When you post a monthly batch above, a locked summary appears here and individual salary records are saved to Salary History."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4">Pay Date</th>
                  <th className="py-3 px-4 text-right">Employees</th>
                  <th className="py-3 px-4 text-right">Gross</th>
                  <th className="py-3 px-4 text-right">Deductions</th>
                  <th className="py-3 px-4 text-right">Net Disbursed</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {payrollRuns.map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {run.month}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500">{run.paymentDate}</td>
                    <td className="py-3 px-4 text-right font-mono">{run.employeeCount}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatCurrency(run.totalGross, run.currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                      {formatCurrency(run.totalDeductions, run.currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                      {formatCurrency(run.totalNet, run.currency)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status="paid" />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => downloadPayrollBatchPdf(company, run)}
                        >
                          <FileText className="w-3.5 h-3.5" /> PDF
                        </Button>
                        <button
                          type="button"
                          onClick={() => onDeletePayrollRun(run.id)}
                          aria-label={`Delete payroll run ${run.month}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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

      <ConfirmDialog
        open={confirmPost}
        danger={false}
        title={`Post Payroll Run for ${month}`}
        message={`This will generate ${selectedRows.length} salary record(s) totaling ${formatCurrency(totals.net, company.currency)} net payable, mark linked approved claims as reimbursed, and advance active loan installment counts.`}
        confirmLabel="Confirm & Post Payroll"
        onCancel={() => setConfirmPost(false)}
        onConfirm={handleConfirmRun}
      />

      {payrollRuns.length > 0 && (
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Posted runs are synced to Salary History and logged in the workspace audit trail.</span>
        </div>
      )}
    </div>
  );
}
