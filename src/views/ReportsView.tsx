import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  PieChart,
  Pie,
  Cell,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import {
  AttendanceEntry,
  CompanyAsset,
  CompanyProfile,
  Employee,
  ReimbursementClaim,
  SalaryRecord,
} from '../types';
import { REPORTS_GRAPHIC_URL } from '../data/seed';
import { formatCurrency } from '../utils/payroll';
import { downloadPayrollReportPdf, exportToCsv, exportToExcel } from '../utils/exports';
import { Button, EmptyIllustration, HeroBanner, Panel, ProgressRing, StatMetric } from '../components/ui';

const PIE_COLORS = ['#0F766E', '#334155', '#D97706', '#0284C7', '#64748B', '#059669'];

export function ReportsView({
  company,
  employees,
  salaryHistory,
  attendance,
  reimbursements = [],
  assets = [],
}: {
  company: CompanyProfile;
  employees: Employee[];
  salaryHistory: SalaryRecord[];
  attendance: AttendanceEntry[];
  reimbursements?: ReimbursementClaim[];
  assets?: CompanyAsset[];
}) {
  const [period, setPeriod] = useState<'monthly' | 'quarterly' | 'annual'>('monthly');

  const aggregated = useMemo(() => {
    const map = new Map<string, { label: string; gross: number; deductions: number; net: number; bonus: number }>();
    for (const r of salaryHistory) {
      const [year, mStr] = r.month.split('-');
      const m = Number(mStr) || 1;
      const key =
        period === 'annual'
          ? year
          : period === 'quarterly'
            ? `${year} Q${Math.ceil(m / 3)}`
            : r.month;
      const cur = map.get(key) || { label: key, gross: 0, deductions: 0, net: 0, bonus: 0 };
      cur.gross += r.grossSalary;
      cur.deductions += r.totalDeductions;
      cur.net += r.netPayable;
      cur.bonus += r.bonus;
      map.set(key, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => a.label.localeCompare(b.label))
      .map((row) => ({
        ...row,
        marginPct: row.gross > 0 ? Math.round((row.net / row.gross) * 100) : 0,
      }));
  }, [salaryHistory, period]);

  const totalGross = salaryHistory.reduce((s, r) => s + r.grossSalary, 0);
  const totalDed = salaryHistory.reduce((s, r) => s + r.totalDeductions, 0);
  const totalNet = salaryHistory.reduce((s, r) => s + r.netPayable, 0);
  const totalPf = salaryHistory.reduce((s, r) => s + r.pfEmployee, 0);
  const totalEsi = salaryHistory.reduce((s, r) => s + r.esiEmployee, 0);
  const totalPt = salaryHistory.reduce((s, r) => s + r.professionalTax, 0);
  const totalTds = salaryHistory.reduce((s, r) => s + r.tds, 0);
  const totalLoanEmi = salaryHistory.reduce((s, r) => s + r.loanEmi, 0);
  const netRetentionPct = totalGross > 0 ? Math.round((totalNet / totalGross) * 100) : 0;

  const deductionsBreakdown = useMemo(
    () =>
      [
        { name: 'EPF', amount: Math.round(totalPf) },
        { name: 'ESI', amount: Math.round(totalEsi) },
        { name: 'Prof. Tax', amount: Math.round(totalPt) },
        { name: 'TDS', amount: Math.round(totalTds) },
        { name: 'Loan EMI', amount: Math.round(totalLoanEmi) },
      ].filter((d) => d.amount > 0),
    [totalPf, totalEsi, totalPt, totalTds, totalLoanEmi]
  );

  const deptMixData = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of salaryHistory) {
      const emp = employees.find((e) => e.id === r.employeeId);
      const dept = emp?.department || 'General';
      map.set(dept, (map.get(dept) || 0) + r.netPayable);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [salaryHistory, employees]);

  const handleExportCsv = () => {
    exportToCsv(
      ['Period', 'Gross Salary', 'Deductions', 'Net Pay', 'Bonuses', 'Retention %'],
      aggregated.map((a) => [a.label, a.gross, a.deductions, a.net, a.bonus, a.marginPct]),
      `${company.name.replace(/\s+/g, '_')}_${period}_Payroll_Report.csv`
    );
  };

  const handleExportExcel = () => {
    exportToExcel(
      [
        {
          name: 'Payroll Summary',
          rows: aggregated.map((a) => ({
            Period: a.label,
            Gross: a.gross,
            Deductions: a.deductions,
            NetPay: a.net,
            Bonuses: a.bonus,
            RetentionPct: a.marginPct,
          })),
        },
        {
          name: 'Employee Records',
          rows: salaryHistory.map((r) => ({
            Month: r.month,
            Employee: r.employeeName,
            Currency: r.currency,
            Gross: r.grossSalary,
            PF: r.pfEmployee,
            ESI: r.esiEmployee,
            PT: r.professionalTax,
            TDS: r.tds,
            LoanEMI: r.loanEmi,
            NetPayable: r.netPayable,
            Status: r.status,
          })),
        },
        {
          name: 'Attendance',
          rows: attendance.map((a) => ({
            Month: a.month,
            Employee: a.employeeName,
            WorkingDays: a.totalWorkingDays,
            Present: a.presentDays,
            PaidLeaves: a.paidLeaves,
            UnpaidLeaves: a.unpaidLeaves,
            OvertimeHours: a.overtimeHours,
          })),
        },
        {
          name: 'Reimbursements',
          rows: reimbursements.map((c) => ({
            Date: c.date,
            Employee: c.employeeName,
            Department: c.department,
            Category: c.category,
            Title: c.title,
            Amount: c.amount,
            Currency: c.currency,
            Status: c.status,
          })),
        },
        {
          name: 'Assets',
          rows: assets.map((a) => ({
            AssetTag: a.assetTag,
            Name: a.name,
            Category: a.category,
            Department: a.department,
            PurchaseDate: a.purchaseDate,
            Value: a.purchaseValue,
            WarrantyExpiry: a.warrantyExpiry,
            Status: a.status,
          })),
        },
      ],
      `${company.name.replace(/\s+/g, '_')}_Company_Workbook.xlsx`
    );
  };

  const handleExportPdf = () => {
    downloadPayrollReportPdf(
      company,
      salaryHistory,
      attendance,
      `${period.charAt(0).toUpperCase() + period.slice(1)} Payroll Report`
    );
  };

  return (
    <div className="space-y-6">
      <HeroBanner
        imageSrc={REPORTS_GRAPHIC_URL}
        imageAlt="Abstract geometric analytics prism graphic"
        kicker="Payroll Intelligence"
        title="Reports & Analytics"
        description="Analyze monthly, quarterly, and annual disbursement trends, statutory deductions, and net retention with one-click PDF, Excel, and CSV exports."
        meta={
          <>
            <span>{salaryHistory.length} salary records</span>
            <span>{employees.length} employee profiles</span>
            <span>{netRetentionPct}% net take-home ratio</span>
          </>
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={handleExportCsv}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportExcel}>
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
            </Button>
            <Button variant="primary" size="sm" onClick={handleExportPdf}>
              <FileText className="w-3.5 h-3.5" /> PDF Report
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatMetric label="Total Payroll Gross" value={formatCurrency(totalGross, company.currency)} />
        <StatMetric label="Statutory & Loan Ded." value={formatCurrency(totalDed, company.currency)} tone="warning" />
        <StatMetric label="Total PF Collected" value={formatCurrency(totalPf, company.currency)} />
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-5 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
          <div className="min-w-0 flex-1">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 leading-snug block">
              Net Take-Home Ratio
            </span>
            <div className="mt-1.5 sm:mt-2 text-lg sm:text-2xl font-semibold tracking-tight tabular-nums font-mono text-teal-700 dark:text-teal-400 leading-tight">
              {netRetentionPct}%
            </div>
            <span className="mt-1 block text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
              TDS: {formatCurrency(totalTds, company.currency)}
            </span>
          </div>
          <div className="hidden min-[380px]:block">
            <ProgressRing percent={netRetentionPct} size={48} stroke={5} color="#0F766E" />
          </div>
        </div>
      </div>

      <Panel className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Payroll Comparison & Retention Margin ({period})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Gross vs. Net disbursement bars overlaid with take-home retention percentage line.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900">
            {(['monthly', 'quarterly', 'annual'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  period === p
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        {aggregated.length > 0 ? (
          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={aggregated} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  yAxisId="left"
                  tickFormatter={(v) => formatCurrency(Number(v), company.currency, { compact: true })}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#D97706' }}
                  axisLine={false}
                  tickLine={false}
                  width={42}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) =>
                    name === 'Retention %'
                      ? `${Number(value)}%`
                      : formatCurrency(Number(value), company.currency)
                  }
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar yAxisId="left" dataKey="gross" name="Gross Salary" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar yAxisId="left" dataKey="net" name="Net Disbursed" fill="#475569" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="marginPct"
                  name="Retention %"
                  stroke="#D97706"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#D97706' }}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="py-10 flex flex-col items-center justify-center text-center gap-2">
            <EmptyIllustration kind="finance" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No payroll data to chart yet</p>
            <p className="text-xs text-slate-400">Record monthly salaries to generate comparison charts and retention reports.</p>
          </div>
        )}
      </Panel>

      {(deductionsBreakdown.length > 0 || deptMixData.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Panel className="p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              Deductions Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Total employee contributions across PF, ESI, PT, TDS, and loan EMIs.
            </p>
            {deductionsBreakdown.length > 0 ? (
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deductionsBreakdown} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tickFormatter={(v) => formatCurrency(Number(v), company.currency, { compact: true })} tick={{ fontSize: 11, fill: '#64748B' }} width={64} />
                    <Tooltip
                      cursor={{ fill: 'rgba(148,163,184,0.12)' }}
                      formatter={(val: unknown) => formatCurrency(Number(val) || 0, company.currency)}
                    />
                    <Bar dataKey="amount" name="Amount" fill="#D97706" radius={[4, 4, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-8 text-center">No statutory deductions recorded yet.</p>
            )}
          </Panel>

          <Panel className="p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              Department Payout Mix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Share of cumulative net payroll disbursed per department.
            </p>
            {deptMixData.length > 0 ? (
              <div className="min-h-[260px] sm:h-[220px] grid grid-cols-1 sm:grid-cols-12 items-center gap-4 sm:gap-2">
                <div className="sm:col-span-7 h-[180px] sm:h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={deptMixData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2} stroke="none">
                        {deptMixData.map((d, i) => (
                          <Cell key={d.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: unknown) => formatCurrency(Number(val) || 0, company.currency)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="sm:col-span-5 space-y-1.5 text-xs">
                  {deptMixData.slice(0, 6).map((d, i) => (
                    <div key={d.name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 truncate text-slate-600 dark:text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                        <span className="truncate">{d.name}</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200 shrink-0">
                        {formatCurrency(d.value, company.currency, { compact: true })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-8 text-center">No department payouts recorded yet.</p>
            )}
          </Panel>
        </div>
      )}

      {/* Employee-wise Summary */}
      <Panel className="overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Employee-Wise Payroll Summary ({employees.length} profiles)
          </h2>
          <span className="text-[11px] text-slate-400 sm:hidden">Swipe table →</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 px-5">Employee</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3 text-right">Records</th>
                <th className="py-2.5 px-3 text-right">Total Gross</th>
                <th className="py-2.5 px-3 text-right">Total Deductions</th>
                <th className="py-2.5 px-5 text-right">Total Net Paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {employees.map((emp) => {
                const empRecords = salaryHistory.filter((r) => r.employeeId === emp.id);
                const g = empRecords.reduce((s, r) => s + r.grossSalary, 0);
                const d = empRecords.reduce((s, r) => s + r.totalDeductions, 0);
                const n = empRecords.reduce((s, r) => s + r.netPayable, 0);
                return (
                  <tr key={emp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-5 font-sans font-medium text-slate-900 dark:text-slate-100">{emp.fullName}</td>
                    <td className="py-3 px-3 font-sans text-slate-500">{emp.department}</td>
                    <td className="py-3 px-3 text-right">{empRecords.length}</td>
                    <td className="py-3 px-3 text-right">{formatCurrency(g, emp.currency)}</td>
                    <td className="py-3 px-3 text-right text-slate-500">{formatCurrency(d, emp.currency)}</td>
                    <td className="py-3 px-5 text-right font-semibold text-teal-700 dark:text-teal-400">
                      {formatCurrency(n, emp.currency)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
