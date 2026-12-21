import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { ArrowRight, Check, CheckCircle2, Circle, Pencil, X } from 'lucide-react';
import {
  AttendanceEntry,
  CompanyAnnouncement,
  CompanyProfile,
  ComplianceItem,
  CurrencyCode,
  Department,
  Employee,
  ExpenseEntry,
  LoanRecord,
  PayrollRun,
  SalaryCalculationResult,
  SalaryRecord,
  SavingsGoal,
} from '../types';
import { DASHBOARD_HERO_URL } from '../data/seed';
import { formatCurrency, getLoanSummary } from '../utils/payroll';
import { computeCompanySetupChecklist } from '../utils/enterprise';
import { Button, EmptyIllustration, HeroBanner, Panel, ProgressRing, StatMetric, StatusText } from '../components/ui';

export function DashboardView({
  company,
  employees,
  salaryHistory,
  expenses,
  loans,
  savingsGoals,
  calc,
  onboardingDismissed,
  onDismissOnboarding,
  onNavigate,
  onApprovePayroll,
  companyOps,
  departments = [],
  attendance = [],
  payrollRuns = [],
  complianceItems = [],
  announcements = [],
}: {
  company: CompanyProfile;
  employees: Employee[];
  salaryHistory: SalaryRecord[];
  expenses: ExpenseEntry[];
  loans: LoanRecord[];
  savingsGoals: SavingsGoal[];
  calc: SalaryCalculationResult;
  onboardingDismissed: boolean;
  onDismissOnboarding: () => void;
  onNavigate: (view: string) => void;
  onApprovePayroll: (id: string) => void;
  departments?: Department[];
  attendance?: AttendanceEntry[];
  payrollRuns?: PayrollRun[];
  complianceItems?: ComplianceItem[];
  announcements?: CompanyAnnouncement[];
  companyOps?: {
    departmentsCount: number;
    payrollRunsCount: number;
    pendingClaimsCount: number;
    assetsCount: number;
    compliancePendingCount: number;
    documentsCount: number;
    announcementsCount: number;
  };
}) {
  const currency: CurrencyCode = company.currency;
  const setupChecklist = useMemo(
    () =>
      computeCompanySetupChecklist({
        company,
        departments,
        employees,
        attendance,
        payrollRuns,
        complianceItems,
      }),
    [company, departments, employees, attendance, payrollRuns, complianceItems]
  );
  const openCompliance = useMemo(
    () =>
      complianceItems
        .filter((c) => c.status !== 'filed')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 4),
    [complianceItems]
  );
  const topAnnouncements = useMemo(
    () =>
      [...announcements]
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return b.date.localeCompare(a.date);
        })
        .slice(0, 3),
    [announcements]
  );

  const monthlyExpenses = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );

  const totalBonus = useMemo(
    () => salaryHistory.reduce((sum, r) => sum + r.bonus, 0),
    [salaryHistory]
  );

  const pendingList = useMemo(
    () => salaryHistory.filter((r) => r.status === 'pending' || r.status === 'processing'),
    [salaryHistory]
  );

  const pendingPayments = useMemo(
    () => pendingList.reduce((sum, r) => sum + r.netPayable, 0),
    [pendingList]
  );

  const totalLoanOutstanding = useMemo(
    () => loans.reduce((sum, l) => sum + getLoanSummary(l).outstandingBalance, 0),
    [loans]
  );

  const totalSavingsCurrent = useMemo(
    () => savingsGoals.reduce((sum, g) => sum + g.currentAmount, 0),
    [savingsGoals]
  );

  const totalSavingsTarget = useMemo(
    () => savingsGoals.reduce((sum, g) => sum + g.targetAmount, 0),
    [savingsGoals]
  );

  const netSavingsMonthly = calc.netPayable - monthlyExpenses;
  const savingsRate =
    calc.netPayable > 0 ? Math.round((netSavingsMonthly / calc.netPayable) * 100) : 0;

  const trendData = useMemo(() => {
    const byMonth = new Map<string, { month: string; gross: number; net: number; deductions: number }>();
    for (const r of [...salaryHistory].reverse()) {
      const existing = byMonth.get(r.month) || { month: r.month, gross: 0, net: 0, deductions: 0 };
      existing.gross += r.grossSalary;
      existing.net += r.netPayable;
      existing.deductions += r.totalDeductions;
      byMonth.set(r.month, existing);
    }
    return Array.from(byMonth.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-7);
  }, [salaryHistory]);

  const netSpark = useMemo(() => trendData.map((d) => d.net), [trendData]);
  const dedSpark = useMemo(() => trendData.map((d) => d.deductions), [trendData]);
  const grossSpark = useMemo(() => trendData.map((d) => d.gross), [trendData]);

  const deductionMix = useMemo(
    () =>
      [
        { name: 'PF (EPF)', value: calc.pfEmployee, color: '#0F766E' },
        { name: 'Income Tax', value: calc.monthlyTds, color: '#334155' },
        { name: 'Loan EMI', value: calc.loanEmiDeduction, color: '#D97706' },
        { name: 'Prof. Tax', value: calc.professionalTax, color: '#64748B' },
        { name: 'ESI', value: calc.esiEmployee, color: '#0891B2' },
      ].filter((d) => d.value > 0),
    [calc]
  );

  const takeHomePercent =
    calc.grossSalary > 0 ? Math.round((calc.netPayable / calc.grossSalary) * 100) : 0;

  const savingsProgress =
    totalSavingsTarget > 0 ? Math.round((totalSavingsCurrent / totalSavingsTarget) * 100) : 0;

  const insights = useMemo(() => {
    const list: { title: string; detail: string; action: string; view: string }[] = [];
    if (calc.grossSalary === 0 && monthlyExpenses === 0) {
      list.push({
        title: 'Ready to enter your salary',
        detail: 'Start in the Salary Calculator to compute gross pay, deductions, and projected annual CTC.',
        action: 'Enter salary',
        view: 'calculator',
      });
      list.push({
        title: 'Set up your company profile',
        detail: 'Add your legal entity name, tax ID, address, and logo for branded PDF payslips.',
        action: 'Edit company',
        view: 'settings',
      });
    } else if (savingsRate >= 25) {
      list.push({
        title: `Healthy savings rate (${savingsRate}%)`,
        detail: `You retain ${formatCurrency(netSavingsMonthly, currency)} monthly after logged expenses.`,
        action: 'Edit expenses',
        view: 'expenses',
      });
    } else if (netSavingsMonthly < 0) {
      list.push({
        title: 'Monthly expenses exceed take-home',
        detail: `Spending is ${formatCurrency(Math.abs(netSavingsMonthly), currency)} above projected net pay.`,
        action: 'Review budget',
        view: 'expenses',
      });
    } else {
      list.push({
        title: `Moderate savings buffer (${savingsRate}%)`,
        detail: `Targeting 25%+ savings adds ${formatCurrency(Math.max(0, calc.netPayable * 0.25 - netSavingsMonthly), currency)}/mo toward goals.`,
        action: 'Adjust goals',
        view: 'expenses',
      });
    }

    if (calc.grossSalary > 0) {
      if (calc.effectiveTaxRate === 0) {
        list.push({
          title: 'Zero estimated income tax',
          detail: 'Your annual taxable income qualifies for full Section 87A rebate under this regime.',
          action: 'Check tax',
          view: 'tax',
        });
      } else {
        list.push({
          title: `Effective tax rate: ${calc.effectiveTaxRate}%`,
          detail: `Annual estimated TDS is ${formatCurrency(calc.annualIncomeTax, currency)}. Compare Old vs. New regime.`,
          action: 'Compare regimes',
          view: 'tax',
        });
      }
    }

    if (totalLoanOutstanding > 0) {
      list.push({
        title: `Active loan balance: ${formatCurrency(totalLoanOutstanding, currency)}`,
        detail: `Track reducing-balance interest and record installments anytime.`,
        action: 'Manage loans',
        view: 'loans',
      });
    }
    return list;
  }, [savingsRate, netSavingsMonthly, currency, calc, totalLoanOutstanding, monthlyExpenses]);

  return (
    <div className="space-y-6">
      {/* Executive Visual Hero Banner */}
      <HeroBanner
        imageSrc={DASHBOARD_HERO_URL}
        imageAlt="Abstract architectural glass wave finance graphic"
        kicker={[company.legalName || company.name, company.city].filter(Boolean).join(' · ')}
        title="Financial Overview"
        description="Everything in this workspace is editable—click any module card, record row, or calculator field to enter and manage your numbers in real time."
        meta={
          <>
            <span>Payroll cycle day {company.payrollDay}</span>
            <span>{employees.length} active profiles</span>
            <span>{currency} ledger</span>
          </>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onNavigate('settings')}
              className="!bg-white/10 !border-white/25 !text-white hover:!bg-white/20"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Company</span>
            </Button>
            <Button variant="primary" size="sm" onClick={() => onNavigate('calculator')}>
              Edit Salary
            </Button>
          </>
        }
      />

      {/* Interactive Workspace Setup Roadmap */}
      {!onboardingDismissed && (
        <Panel className="p-5 wb-stagger" >
          <div className="flex items-start sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <ProgressRing percent={setupChecklist.percent} size={50} stroke={4.5} color="#0F766E" />
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Company Setup Roadmap
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {setupChecklist.completed} of {setupChecklist.total} core modules configured
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissOnboarding}
              aria-label="Dismiss setup roadmap"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {setupChecklist.items.map((step) => (
              <button
                key={step.id}
                type="button"
                onClick={() => onNavigate(step.view)}
                className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-left hover:border-teal-600/50 dark:hover:border-teal-500/50 transition-colors cursor-pointer"
              >
                {step.done ? (
                  <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className={`text-xs font-semibold truncate ${step.done ? 'text-slate-500 dark:text-slate-400 line-through' : 'text-slate-900 dark:text-slate-100'}`}>
                    {step.label}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{step.detail}</div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
              </button>
            ))}
          </div>
        </Panel>
      )}

      {/* KPI Row with Micro Sparklines — Clickable to jump & edit */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <StatMetric
          index={0}
          label="Monthly Net Take-Home"
          value={formatCurrency(calc.netPayable, currency)}
          meta={`Gross ${formatCurrency(calc.grossSalary, currency)} · Payable ${calc.payableDays}d`}
          tone="positive"
          sparkline={netSpark}
          onClick={() => onNavigate('calculator')}
        />
        <StatMetric
          index={1}
          label="Annual Projected CTC"
          value={formatCurrency(calc.annualCtc, currency)}
          meta={`Annual net ${formatCurrency(calc.annualNet, currency)}`}
          sparkline={grossSpark}
          onClick={() => onNavigate('calculator')}
        />
        <StatMetric
          index={2}
          label="Monthly Deductions"
          value={formatCurrency(calc.totalDeductions, currency)}
          meta={`PF ${formatCurrency(calc.pfEmployee, currency)} · TDS ${formatCurrency(calc.monthlyTds, currency)}`}
          tone="warning"
          sparkline={dedSpark}
          onClick={() => onNavigate('tax')}
        />
        <StatMetric
          index={3}
          label="Expenses vs. Savings"
          value={formatCurrency(monthlyExpenses, currency)}
          meta={`Net savings ${formatCurrency(netSavingsMonthly, currency)} (${savingsRate}%)`}
          onClick={() => onNavigate('expenses')}
        />
        <StatMetric
          index={4}
          label="Pending Payroll"
          value={formatCurrency(pendingPayments, currency)}
          meta={`${pendingList.length} batch item${pendingList.length === 1 ? '' : 's'} · ${employees.length} staff`}
          tone={pendingList.length > 0 ? 'warning' : 'neutral'}
          onClick={() => onNavigate('history')}
        />
        <div
          onClick={() => onNavigate('expenses')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('expenses')}
          style={{ '--wb-i': 5 } as React.CSSProperties}
          className="wb-stagger wb-card-hover bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-5 flex items-center justify-between gap-2 sm:gap-4 cursor-pointer hover:border-teal-600/50 dark:hover:border-teal-500/50 hover:shadow-sm min-w-0"
        >
          <div className="min-w-0 flex-1">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 leading-snug block">
              Bonuses & Savings
            </span>
            <div className="mt-1.5 sm:mt-2 text-lg sm:text-2xl font-semibold tracking-tight tabular-nums font-mono text-slate-900 dark:text-slate-50 leading-tight break-words">
              {formatCurrency(totalBonus, currency)}
            </div>
            <span className="mt-1.5 sm:mt-2 block text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 leading-snug line-clamp-2 sm:truncate">
              Saved {formatCurrency(totalSavingsCurrent, currency)} of {formatCurrency(totalSavingsTarget, currency)}
            </span>
          </div>
          <div className="hidden min-[380px]:block">
            <ProgressRing percent={savingsProgress} size={48} stroke={4.5} />
          </div>
        </div>
      </div>

      {/* Charts Grid: Trend AreaChart + Deductions Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-8 p-4 sm:p-5">
          <div className="flex items-start sm:items-center justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Payroll & Income Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Total gross vs. net payroll recorded by month
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Edit history <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {trendData.length > 0 ? (
            <div className="h-[265px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="grossFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0F766E" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#0F766E" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="netFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#475569" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#475569" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatCurrency(Number(v), currency, { compact: true })}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={68}
                  />
                  <Tooltip
                    formatter={(value: unknown) => formatCurrency(Number(value), currency)}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="gross"
                    name="Gross Salary"
                    stroke="#0F766E"
                    strokeWidth={2.25}
                    fill="url(#grossFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="net"
                    name="Net Take-Home"
                    stroke="#475569"
                    strokeWidth={2}
                    fill="url(#netFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[240px] flex flex-col items-center justify-center text-center px-4">
              <EmptyIllustration kind="finance" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No payroll records yet</p>
              <p className="mt-1 text-xs text-slate-400 max-w-sm">
                Save a monthly record from the Salary Calculator or Payroll Run Center to plot gross and net income trends.
              </p>
            </div>
          )}
        </Panel>

        <Panel className="lg:col-span-4 p-5 flex flex-col">
          <div className="mb-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Deductions Allocation
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Take-home ratio: {takeHomePercent}% of gross
            </p>
          </div>
          {deductionMix.length > 0 ? (
            <>
              <div className="relative h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={deductionMix}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={2.5}
                      stroke="none"
                    >
                      {deductionMix.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: unknown) => formatCurrency(Number(value), currency)}
                      contentStyle={{ borderRadius: '10px', fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                    {takeHomePercent}%
                  </span>
                  <span className="text-[10px] text-slate-400">retained</span>
                </div>
              </div>
              <div className="mt-2 space-y-1.5 text-xs">
                {deductionMix.map((d) => (
                  <div key={d.name} className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: d.color }}
                      />
                      {d.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(d.value, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-10 text-center">
              No deductions active in your current salary structure.
            </p>
          )}
        </Panel>
      </div>

      {/* Bottom Split: Recent Payroll + Actionable Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-7 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recent & Pending Payroll
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              Manage all
            </button>
          </div>
          {salaryHistory.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2.5 px-5">Employee</th>
                    <th className="py-2.5 px-3">Month</th>
                    <th className="py-2.5 px-3 text-right">Net Payable</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {salaryHistory.slice(0, 5).map((rec) => (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {rec.employeeName}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {rec.month}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatCurrency(rec.netPayable, rec.currency)}
                      </td>
                      <td className="py-3 px-3">
                        <StatusText status={rec.status} />
                      </td>
                      <td className="py-3 px-5 text-right">
                        {rec.status !== 'paid' ? (
                          <button
                            type="button"
                            onClick={() => onApprovePayroll(rec.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onNavigate('history')}
                            className="text-xs text-slate-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-400 cursor-pointer"
                          >
                            Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 px-6 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No payroll entries recorded</p>
              <p className="mt-1 text-xs text-slate-400">
                Add salary records to approve payouts and track monthly disbursements.
              </p>
            </div>
          )}
        </Panel>

        <Panel className="lg:col-span-5 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Financial Insights
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              Ask Assistant
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
            {insights.map((item) => (
              <div key={item.title} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(item.view)}
                  className="text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 mt-0.5 cursor-pointer"
                >
                  {item.action}
                </button>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Need executive statements?
            </span>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="font-medium text-slate-900 dark:text-slate-100 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
            >
              View Reports →
            </button>
          </div>
        </Panel>
      </div>

      {companyOps && (
        <Panel className="p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Company Operations
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live modules for running your organization end to end.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payroll_run')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              Open Payroll Run →
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Departments', value: companyOps.departmentsCount, meta: 'Cost centers', view: 'departments' },
              { label: 'Payroll Runs', value: companyOps.payrollRunsCount, meta: 'Posted batches', view: 'payroll_run' },
              { label: 'Pending Claims', value: companyOps.pendingClaimsCount, meta: 'Awaiting review', view: 'reimbursements' },
              { label: 'Assets', value: companyOps.assetsCount, meta: 'Tracked items', view: 'assets' },
              { label: 'Compliance', value: companyOps.compliancePendingCount, meta: 'Open filings', view: 'hub' },
              { label: 'Documents', value: companyOps.documentsCount, meta: `${companyOps.announcementsCount} updates`, view: 'documents' },
            ].map((tile, idx) => (
              <button
                key={tile.label}
                type="button"
                onClick={() => onNavigate(tile.view)}
                style={{ '--wb-i': idx } as React.CSSProperties}
                className="wb-stagger wb-card-hover text-left rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 hover:border-teal-600/50 dark:hover:border-teal-500/50 cursor-pointer"
              >
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  {tile.label}
                </div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                  {tile.value}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400 truncate">{tile.meta}</div>
              </button>
            ))}
          </div>
        </Panel>
      )}

      {/* Governance & Announcements Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel className="p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Upcoming Compliance Deadlines
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('hub')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Manage filings
            </button>
          </div>
          {openCompliance.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-5">
              No pending statutory filings. Load the standard Indian calendar in Compliance & Hub anytime.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {openCompliance.map((c) => {
                const isOverdue = c.dueDate < new Date().toISOString().slice(0, 10);
                return (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 dark:text-slate-100 truncate">{c.title}</div>
                      <div className="text-[11px] text-slate-400">{c.authority} · {c.owner}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`font-mono tabular-nums ${isOverdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-600 dark:text-slate-300'}`}>
                        {c.dueDate}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {isOverdue ? 'Overdue' : 'Scheduled'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Company Announcements
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('hub')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Open board
            </button>
          </div>
          {topAnnouncements.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-5">
              No internal announcements posted yet. Broadcast payroll notices and policy updates from the Company Hub.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {topAnnouncements.map((a) => (
                <div key={a.id} className="py-2.5 space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-900 dark:text-slate-100 truncate">{a.title}</span>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">{a.date}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{a.body}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
