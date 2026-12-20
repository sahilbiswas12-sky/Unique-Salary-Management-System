import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { AttendanceEntry, CompanyProfile, Employee, SalaryRecord } from '../types';
import { REPORTS_GRAPHIC_URL } from '../data/seed';
import { formatCurrency } from '../utils/payroll';
import { downloadPayrollReportPdf, exportToCsv, exportToExcel } from '../utils/exports';
import { Button, HeroBanner, Panel, ProgressRing, StatMetric } from '../components/ui';

export function ReportsView({
  company,
  employees,
  salaryHistory,
  attendance,
}: {
  company: CompanyProfile;
  employees: Employee[];
  salaryHistory: SalaryRecord[];
  attendance: AttendanceEntry[];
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
  const totalTds = salaryHistory.reduce((s, r) => s + r.tds, 0);
  const netRetentionPct = totalGross > 0 ? Math.round((totalNet / totalGross) * 100) : 0;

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
      ],
      `${company.name.replace(/\s+/g, '_')}_Payroll_Workbook.xlsx`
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
            <span>·</span>
            <span>{employees.length} employee profiles</span>
            <span>·</span>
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatMetric label="Total Payroll Gross" value={formatCurrency(totalGross, company.currency)} />
        <StatMetric label="Total Statutory & Loan Ded." value={formatCurrency(totalDed, company.currency)} tone="warning" />
        <StatMetric label="Total PF Collected" value={formatCurrency(totalPf, company.currency)} />
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Net Take-Home Ratio</span>
            <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums font-mono text-teal-700 dark:text-teal-400">
              {netRetentionPct}%
            </div>
            <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400 truncate">
              TDS: {formatCurrency(totalTds, company.currency)}
            </span>
          </div>
          <ProgressRing percent={netRetentionPct} size={56} stroke={6} color="#0F766E" />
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
          <div className="h-[220px] flex flex-col items-center justify-center text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No payroll data to chart yet</p>
            <p className="mt-1 text-xs text-slate-400">Record monthly salaries to generate comparison charts and retention reports.</p>
          </div>
        )}
      </Panel>

      {/* Employee-wise Summary */}
      <Panel className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Employee-Wise Payroll Summary ({employees.length} profiles)
          </h2>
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
