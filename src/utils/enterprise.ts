import type {
  AttendanceEntry,
  CompanyAsset,
  CompanyProfile,
  ComplianceItem,
  Department,
  Employee,
  LoanRecord,
  PayrollRun,
  SalaryRecord,
  SalaryStructure,
} from '../types';
import { calculateSalary, getLoanSummary } from './payroll';

export type CtcPresetId = 'balanced' | 'tax_friendly' | 'startup_lean' | 'contractor';

export interface CtcPresetMeta {
  id: CtcPresetId;
  label: string;
  description: string;
}

export const CTC_PRESETS: CtcPresetMeta[] = [
  { id: 'balanced', label: 'Balanced 40%', description: '40% Basic · 20% HRA · 35% Special · Allowances' },
  { id: 'tax_friendly', label: 'Tax-Friendly 50%', description: '50% Basic · 25% HRA · 20% Special · Allowances' },
  { id: 'startup_lean', label: 'Startup Lean', description: '45% Basic · 18% HRA · 32% Special · Perf. Incentive' },
  { id: 'contractor', label: 'Flat Retainer', description: '100% Basic/Fee · No statutory PF/ESI flags' },
];

export function applySalaryCtcPreset(
  current: SalaryStructure,
  annualCtc: number,
  preset: CtcPresetId
): SalaryStructure {
  const safeAnnual = Math.max(0, Math.round(Number(annualCtc) || 0));
  const monthly = Math.round(safeAnnual / 12);

  if (monthly === 0) {
    return {
      ...current,
      basic: 0,
      hra: 0,
      da: 0,
      specialAllowance: 0,
      conveyance: 0,
      medical: 0,
      performanceIncentive: 0,
    };
  }

  if (preset === 'contractor') {
    return {
      ...current,
      basic: monthly,
      hra: 0,
      da: 0,
      specialAllowance: 0,
      conveyance: 0,
      medical: 0,
      performanceIncentive: 0,
      esiEnabled: false,
      pfCapAt15000: false,
    };
  }

  const conveyance = Math.min(1600, Math.round(monthly * 0.03));
  const medical = Math.min(1250, Math.round(monthly * 0.02));

  if (preset === 'tax_friendly') {
    const basic = Math.round(monthly * 0.5);
    const hra = Math.round(basic * 0.5);
    const specialAllowance = Math.max(0, monthly - basic - hra - conveyance - medical);
    return { ...current, basic, hra, da: 0, specialAllowance, conveyance, medical, performanceIncentive: 0 };
  }

  if (preset === 'startup_lean') {
    const basic = Math.round(monthly * 0.45);
    const hra = Math.round(monthly * 0.18);
    const performanceIncentive = Math.round(monthly * 0.08);
    const specialAllowance = Math.max(0, monthly - basic - hra - conveyance - medical - performanceIncentive);
    return { ...current, basic, hra, da: 0, specialAllowance, conveyance, medical, performanceIncentive };
  }

  // balanced
  const basic = Math.round(monthly * 0.4);
  const hra = Math.round(basic * 0.5);
  const specialAllowance = Math.max(0, monthly - basic - hra - conveyance - medical);
  return { ...current, basic, hra, da: 0, specialAllowance, conveyance, medical, performanceIncentive: 0 };
}

export interface SetupChecklistItem {
  id: string;
  label: string;
  detail: string;
  done: boolean;
  view: string;
}

export function computeCompanySetupChecklist(params: {
  company: CompanyProfile;
  departments: Department[];
  employees: Employee[];
  attendance: AttendanceEntry[];
  payrollRuns: PayrollRun[];
  complianceItems: ComplianceItem[];
}): { items: SetupChecklistItem[]; completed: number; total: number; percent: number } {
  const { company, departments, employees, attendance, payrollRuns, complianceItems } = params;
  const hasCompanyMeta = Boolean(company.legalName?.trim() && company.legalName !== 'My Company' && (company.taxId?.trim() || company.city?.trim()));
  const items: SetupChecklistItem[] = [
    {
      id: 'company',
      label: 'Company profile',
      detail: 'Legal name, city & tax ID',
      done: hasCompanyMeta,
      view: 'settings',
    },
    {
      id: 'departments',
      label: 'Departments',
      detail: 'Cost centers & budgets',
      done: departments.length > 0,
      view: 'departments',
    },
    {
      id: 'employees',
      label: 'Team roster',
      detail: 'Active employee profiles',
      done: employees.length > 0,
      view: 'employees',
    },
    {
      id: 'attendance',
      label: 'Attendance sheet',
      detail: 'Working days & leaves',
      done: attendance.length > 0,
      view: 'attendance',
    },
    {
      id: 'payroll_run',
      label: 'First payroll run',
      detail: 'Batch payout & records',
      done: payrollRuns.length > 0,
      view: 'payroll_run',
    },
    {
      id: 'compliance',
      label: 'Compliance schedule',
      detail: 'EPF, ESI & TDS due dates',
      done: complianceItems.length > 0,
      view: 'hub',
    },
  ];
  const completed = items.filter((i) => i.done).length;
  const total = items.length;
  return {
    items,
    completed,
    total,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
  };
}

export interface OrgChartDepartmentNode {
  id: string;
  name: string;
  code: string;
  costCenter: string;
  head: Employee | null;
  members: Employee[];
  monthlyPayroll: number;
  annualBudget: number;
}

export function computeOrgChartGroups(
  departments: Department[],
  employees: Employee[]
): { groups: OrgChartDepartmentNode[]; unassigned: Employee[] } {
  const matchedIds = new Set<string>();
  const groups: OrgChartDepartmentNode[] = departments.map((dept) => {
    const deptNorm = dept.name.trim().toLowerCase();
    const members = employees.filter((e) => e.department.trim().toLowerCase() === deptNorm);
    members.forEach((m) => matchedIds.add(m.id));
    const head = employees.find((e) => e.id === dept.headEmployeeId) || members[0] || null;
    if (head) matchedIds.add(head.id);
    const monthlyPayroll = members.reduce(
      (sum, e) => sum + calculateSalary(e.structure).grossSalary,
      0
    );
    return {
      id: dept.id,
      name: dept.name,
      code: dept.code,
      costCenter: dept.costCenter,
      head,
      members: members.filter((m) => m.id !== head?.id),
      monthlyPayroll,
      annualBudget: dept.annualBudget,
    };
  });

  const unassigned = employees.filter((e) => !matchedIds.has(e.id));
  return { groups, unassigned };
}

export interface LoanPrepaymentComparison {
  standardMonths: number;
  acceleratedMonths: number;
  monthsSaved: number;
  standardInterest: number;
  acceleratedInterest: number;
  interestSaved: number;
  curve: { month: number; standard: number; accelerated: number }[];
}

export function computeLoanPrepaymentImpact(
  loan: LoanRecord,
  extraMonthly: number,
  lumpSum: number
): LoanPrepaymentComparison {
  const summary = getLoanSummary(loan);
  const startBalance = Math.max(0, summary.outstandingBalance);
  const remainingMonths = Math.max(0, summary.remainingInstallments);
  const monthlyRate = Math.max(0, loan.annualInterestRate) / 1200;
  const baseEmi = summary.emi;
  const safeExtra = Math.max(0, Number(extraMonthly) || 0);
  const safeLump = Math.max(0, Number(lumpSum) || 0);

  if (startBalance <= 0 || remainingMonths <= 0 || baseEmi <= 0) {
    return {
      standardMonths: 0,
      acceleratedMonths: 0,
      monthsSaved: 0,
      standardInterest: 0,
      acceleratedInterest: 0,
      interestSaved: 0,
      curve: [],
    };
  }

  let stdBal = startBalance;
  let stdInt = 0;
  let accBal = Math.max(0, startBalance - safeLump);
  let accInt = 0;
  let stdMonths = 0;
  let accMonths = 0;
  const curve: { month: number; standard: number; accelerated: number }[] = [
    { month: 0, standard: Math.round(stdBal), accelerated: Math.round(accBal) },
  ];

  const maxIter = Math.min(360, remainingMonths + 24);
  for (let m = 1; m <= maxIter; m += 1) {
    if (stdBal > 0.5) {
      const interest = stdBal * monthlyRate;
      const principalPaid = Math.min(stdBal, Math.max(0, baseEmi - interest));
      stdInt += interest;
      stdBal = Math.max(0, stdBal - principalPaid);
      stdMonths = m;
    }
    if (accBal > 0.5) {
      const interest = accBal * monthlyRate;
      const payment = baseEmi + safeExtra;
      const principalPaid = Math.min(accBal, Math.max(0, payment - interest));
      accInt += interest;
      accBal = Math.max(0, accBal - principalPaid);
      accMonths = m;
    }
    if (m % Math.max(1, Math.ceil(remainingMonths / 18)) === 0 || (stdBal <= 0.5 && accBal <= 0.5)) {
      curve.push({ month: m, standard: Math.round(stdBal), accelerated: Math.round(accBal) });
    }
    if (stdBal <= 0.5 && accBal <= 0.5) break;
  }

  return {
    standardMonths: stdMonths,
    acceleratedMonths: accMonths,
    monthsSaved: Math.max(0, stdMonths - accMonths),
    standardInterest: Math.round(stdInt),
    acceleratedInterest: Math.round(accInt),
    interestSaved: Math.max(0, Math.round(stdInt - accInt)),
    curve,
  };
}

export interface PayrollVarianceSummary {
  latestMonth: string | null;
  previousMonth: string | null;
  latestGross: number;
  previousGross: number;
  grossDeltaPercent: number | null;
  latestNet: number;
  previousNet: number;
  netDeltaPercent: number | null;
  latestDeductions: number;
  previousDeductions: number;
  deductionDeltaPercent: number | null;
}

export function computePayrollVariance(records: SalaryRecord[]): PayrollVarianceSummary {
  const byMonth = new Map<string, { gross: number; net: number; deductions: number }>();
  for (const r of records) {
    const cur = byMonth.get(r.month) || { gross: 0, net: 0, deductions: 0 };
    cur.gross += r.grossSalary;
    cur.net += r.netPayable;
    cur.deductions += r.totalDeductions;
    byMonth.set(r.month, cur);
  }
  const months = Array.from(byMonth.keys()).sort();
  if (months.length === 0) {
    return {
      latestMonth: null,
      previousMonth: null,
      latestGross: 0,
      previousGross: 0,
      grossDeltaPercent: null,
      latestNet: 0,
      previousNet: 0,
      netDeltaPercent: null,
      latestDeductions: 0,
      previousDeductions: 0,
      deductionDeltaPercent: null,
    };
  }
  const latestMonth = months[months.length - 1];
  const previousMonth = months.length >= 2 ? months[months.length - 2] : null;
  const latest = byMonth.get(latestMonth)!;
  const prev = previousMonth ? byMonth.get(previousMonth)! : { gross: 0, net: 0, deductions: 0 };

  const pct = (cur: number, base: number) =>
    previousMonth && base > 0 ? Math.round(((cur - base) / base) * 1000) / 10 : null;

  return {
    latestMonth,
    previousMonth,
    latestGross: Math.round(latest.gross),
    previousGross: Math.round(prev.gross),
    grossDeltaPercent: pct(latest.gross, prev.gross),
    latestNet: Math.round(latest.net),
    previousNet: Math.round(prev.net),
    netDeltaPercent: pct(latest.net, prev.net),
    latestDeductions: Math.round(latest.deductions),
    previousDeductions: Math.round(prev.deductions),
    deductionDeltaPercent: pct(latest.deductions, prev.deductions),
  };
}

export function computeAssetCategoryBreakdown(assets: CompanyAsset[]): {
  name: string;
  value: number;
  count: number;
}[] {
  const map = new Map<string, { value: number; count: number }>();
  for (const a of assets) {
    if (a.status === 'retired') continue;
    const cur = map.get(a.category) || { value: 0, count: 0 };
    cur.value += Number(a.purchaseValue) || 0;
    cur.count += 1;
    map.set(a.category, cur);
  }
  return Array.from(map.entries())
    .map(([name, d]) => ({ name, value: Math.round(d.value), count: d.count }))
    .sort((a, b) => b.value - a.value);
}

export interface TaxOptimizerInsight {
  id: string;
  title: string;
  headroom: number;
  potentialTaxSaving: number;
}

export function computeTaxOptimizerInsights(draft: SalaryStructure): TaxOptimizerInsight[] {
  const insights: TaxOptimizerInsight[] = [];
  const oldBaseline = calculateSalary({ ...draft, taxRegime: 'old' });
  if (oldBaseline.annualGross <= 0) return insights;

  const rem80C = Math.max(0, 150000 - (draft.section80C || 0));
  if (rem80C > 0) {
    const improved = calculateSalary({ ...draft, taxRegime: 'old', section80C: 150000 });
    insights.push({
      id: '80c',
      title: 'Section 80C headroom',
      headroom: rem80C,
      potentialTaxSaving: Math.max(0, Math.round(oldBaseline.annualIncomeTax - improved.annualIncomeTax)),
    });
  }

  const rem80D = Math.max(0, 50000 - (draft.section80D || 0));
  if (rem80D > 0) {
    const improved = calculateSalary({ ...draft, taxRegime: 'old', section80D: 50000 });
    insights.push({
      id: '80d',
      title: 'Section 80D health insurance',
      headroom: rem80D,
      potentialTaxSaving: Math.max(0, Math.round(oldBaseline.annualIncomeTax - improved.annualIncomeTax)),
    });
  }

  const remNps = Math.max(0, 50000 - (draft.nps80CCD1B || 0));
  if (remNps > 0) {
    const improved = calculateSalary({ ...draft, taxRegime: 'old', nps80CCD1B: 50000 });
    insights.push({
      id: 'nps',
      title: 'NPS Tier-I 80CCD(1B)',
      headroom: remNps,
      potentialTaxSaving: Math.max(0, Math.round(oldBaseline.annualIncomeTax - improved.annualIncomeTax)),
    });
  }

  return insights;
}

export function buildStandardIndianComplianceTemplates(
  companyId: string,
  currency: CompanyProfile['currency'],
  owner: string,
  referenceDate: string = new Date().toISOString().slice(0, 10)
): Omit<ComplianceItem, 'id'>[] {
  const yearMonth = referenceDate.slice(0, 7);
  const [y, m] = yearMonth.split('-').map(Number);
  const pad = (n: number) => String(n).padStart(2, '0');
  const nextMonthYear = m === 12 ? y + 1 : y;
  const nextMonth = m === 12 ? 1 : m + 1;
  const nextYm = `${nextMonthYear}-${pad(nextMonth)}`;
  const quarter = Math.ceil(m / 3);

  return [
    {
      companyId,
      title: `TDS Deposit (Challan 281)`,
      authority: 'Income Tax (TDS)',
      period: yearMonth,
      dueDate: `${nextYm}-07`,
      owner,
      amount: 0,
      currency,
      status: 'upcoming',
    },
    {
      companyId,
      title: `EPF Monthly ECR Filing`,
      authority: 'PF (EPFO)',
      period: yearMonth,
      dueDate: `${nextYm}-15`,
      owner,
      amount: 0,
      currency,
      status: 'upcoming',
    },
    {
      companyId,
      title: `ESI Monthly Contribution`,
      authority: 'ESI (ESIC)',
      period: yearMonth,
      dueDate: `${nextYm}-15`,
      owner,
      amount: 0,
      currency,
      status: 'upcoming',
    },
    {
      companyId,
      title: `Professional Tax Return`,
      authority: 'Professional Tax',
      period: yearMonth,
      dueDate: `${nextYm}-20`,
      owner,
      amount: 0,
      currency,
      status: 'upcoming',
    },
    {
      companyId,
      title: `GSTR-3B Monthly Summary`,
      authority: 'GST',
      period: yearMonth,
      dueDate: `${nextYm}-20`,
      owner,
      amount: 0,
      currency,
      status: 'upcoming',
    },
    {
      companyId,
      title: `TDS Quarterly Return (Form 24Q)`,
      authority: 'Income Tax (TDS)',
      period: `Q${quarter} ${y}`,
      dueDate: `${nextMonthYear}-${pad(nextMonth)}-31`.replace(/-02-31$/, '-02-28').replace(/-04-31$/, '-04-30').replace(/-06-31$/, '-06-30').replace(/-09-31$/, '-09-30').replace(/-11-31$/, '-11-30'),
      owner,
      amount: 0,
      currency,
      status: 'upcoming',
    },
  ];
}
