import type {
  AttendanceEntry,
  CompanyAsset,
  ComplianceItem,
  Department,
  Employee,
  LoanRecord,
  ReimbursementClaim,
} from '../types';
import { calculateSalary, getLoanSummary } from './payroll';

export interface PayrollDraftRow {
  employee: Employee;
  workingDays: number;
  paidLeaves: number;
  unpaidLeaves: number;
  overtimeHours: number;
  grossSalary: number;
  attendanceDeduction: number;
  pfEmployee: number;
  esiEmployee: number;
  professionalTax: number;
  tds: number;
  loanEmi: number;
  otherDeductions: number;
  totalDeductions: number;
  approvedReimbursements: number;
  bonusAdjustment: number;
  netPayable: number;
  reimbursementIds: string[];
  linkedLoanIds: string[];
}

export function computePayrollRunRows(params: {
  employees: Employee[];
  attendance: AttendanceEntry[];
  loans: LoanRecord[];
  reimbursements: ReimbursementClaim[];
  month: string;
  bonusOverrides?: Record<string, number>;
}): PayrollDraftRow[] {
  const { employees, attendance, loans, reimbursements, month, bonusOverrides = {} } = params;

  return employees
    .filter((emp) => emp.status === 'active' || emp.status === 'probation')
    .map((emp) => {
      const att = attendance.find((a) => a.employeeId === emp.id && a.month === month);
      const workingDays = att?.totalWorkingDays ?? emp.structure.workingDaysPerMonth ?? 22;
      const paidLeaves = att?.paidLeaves ?? emp.structure.paidLeaves ?? 0;
      const unpaidLeaves = att?.unpaidLeaves ?? emp.structure.unpaidLeaves ?? 0;
      const overtimeHours = att?.overtimeHours ?? emp.structure.overtimeHours ?? 0;

      const activeEmpLoans = loans.filter(
        (l) => l.employeeId === emp.id && l.status === 'active' && l.paidInstallments < l.tenureMonths
      );
      const loanEmi = Math.round(
        activeEmpLoans.reduce((sum, l) => sum + getLoanSummary(l).emi, 0)
      );

      const empClaims = reimbursements.filter(
        (c) => c.employeeId === emp.id && c.status === 'approved'
      );
      const approvedReimbursements = Math.round(
        empClaims.reduce((sum, c) => sum + (Number(c.amount) || 0), 0)
      );

      const bonusAdjustment = Math.max(0, Math.round(Number(bonusOverrides[emp.id]) || 0));

      const calc = calculateSalary({
        ...emp.structure,
        workingDaysPerMonth: workingDays,
        paidLeaves,
        unpaidLeaves,
        overtimeHours,
        bonus: (emp.structure.bonus || 0) + bonusAdjustment,
        loanEmiDeduction: loanEmi > 0 ? loanEmi : emp.structure.loanEmiDeduction || 0,
      });

      return {
        employee: emp,
        workingDays,
        paidLeaves,
        unpaidLeaves,
        overtimeHours,
        grossSalary: calc.grossSalary,
        attendanceDeduction: calc.attendanceDeduction,
        pfEmployee: calc.pfEmployee,
        esiEmployee: calc.esiEmployee,
        professionalTax: calc.professionalTax,
        tds: calc.monthlyTds,
        loanEmi: calc.loanEmiDeduction,
        otherDeductions: calc.otherDeductions,
        totalDeductions: calc.totalDeductions,
        approvedReimbursements,
        bonusAdjustment,
        netPayable: calc.netPayable + approvedReimbursements,
        reimbursementIds: empClaims.map((c) => c.id),
        linkedLoanIds: activeEmpLoans.map((l) => l.id),
      };
    });
}

export interface DepartmentRollup {
  department: Department;
  headName: string;
  headcount: number;
  monthlyPayroll: number;
  annualizedPayroll: number;
  approvedClaims: number;
  totalCommittedAnnual: number;
  utilizationPercent: number;
  status: 'healthy' | 'watch' | 'over_budget' | 'unbudgeted';
}

export function computeDepartmentRollups(params: {
  departments: Department[];
  employees: Employee[];
  reimbursements: ReimbursementClaim[];
}): DepartmentRollup[] {
  const { departments, employees, reimbursements } = params;
  return departments.map((dept) => {
    const deptNameNorm = dept.name.trim().toLowerCase();
    const members = employees.filter(
      (e) => e.status !== 'inactive' && e.department.trim().toLowerCase() === deptNameNorm
    );
    const monthlyPayroll = members.reduce(
      (sum, e) => sum + calculateSalary(e.structure).grossSalary,
      0
    );
    const annualizedPayroll = monthlyPayroll * 12;
    const approvedClaims = reimbursements
      .filter(
        (c) =>
          (c.status === 'approved' || c.status === 'reimbursed') &&
          c.department.trim().toLowerCase() === deptNameNorm
      )
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

    const totalCommittedAnnual = annualizedPayroll + approvedClaims;
    const budget = Number(dept.annualBudget) || 0;
    const utilizationPercent = budget > 0 ? Math.round((totalCommittedAnnual / budget) * 1000) / 10 : 0;

    let status: DepartmentRollup['status'] = 'healthy';
    if (budget <= 0) status = 'unbudgeted';
    else if (totalCommittedAnnual > budget) status = 'over_budget';
    else if (utilizationPercent >= 80) status = 'watch';

    const head = employees.find((e) => e.id === dept.headEmployeeId);

    return {
      department: dept,
      headName: head ? head.fullName : 'Unassigned',
      headcount: members.length,
      monthlyPayroll,
      annualizedPayroll,
      approvedClaims,
      totalCommittedAnnual,
      utilizationPercent,
      status,
    };
  });
}

export function getWarrantyState(
  expiryDate: string,
  referenceIsoDate: string = new Date().toISOString().slice(0, 10)
): 'active' | 'expiring_soon' | 'expired' | 'none' {
  if (!expiryDate) return 'none';
  const expMs = Date.parse(`${expiryDate}T00:00:00Z`);
  const refMs = Date.parse(`${referenceIsoDate}T00:00:00Z`);
  if (!Number.isFinite(expMs) || !Number.isFinite(refMs)) return 'none';
  const diffDays = Math.ceil((expMs - refMs) / 86400000);
  if (diffDays < 0) return 'expired';
  if (diffDays <= 45) return 'expiring_soon';
  return 'active';
}

export function getAssetSummary(assets: CompanyAsset[], referenceDate?: string) {
  const activeAssets = assets.filter((a) => a.status !== 'retired');
  const totalBookValue = activeAssets.reduce((s, a) => s + (Number(a.purchaseValue) || 0), 0);
  const assignedCount = assets.filter((a) => a.status === 'assigned').length;
  const availableCount = assets.filter((a) => a.status === 'available').length;
  const maintenanceCount = assets.filter((a) => a.status === 'maintenance').length;
  const warrantyAttention = activeAssets.filter((a) => {
    const state = getWarrantyState(a.warrantyExpiry, referenceDate);
    return state === 'expiring_soon' || state === 'expired';
  }).length;

  return {
    totalCount: assets.length,
    totalBookValue,
    assignedCount,
    availableCount,
    maintenanceCount,
    warrantyAttention,
  };
}

export function getComplianceSummary(
  items: ComplianceItem[],
  referenceIsoDate: string = new Date().toISOString().slice(0, 10)
) {
  let filedCount = 0;
  let upcomingCount = 0;
  let inProgressCount = 0;
  let overdueCount = 0;
  let totalPendingAmount = 0;

  for (const item of items) {
    if (item.status === 'filed') {
      filedCount += 1;
      continue;
    }
    const isPastDue = Boolean(item.dueDate) && item.dueDate < referenceIsoDate;
    if (item.status === 'overdue' || isPastDue) overdueCount += 1;
    else if (item.status === 'in_progress') inProgressCount += 1;
    else upcomingCount += 1;
    totalPendingAmount += Number(item.amount) || 0;
  }

  return {
    total: items.length,
    filedCount,
    upcomingCount,
    inProgressCount,
    overdueCount,
    totalPendingAmount,
  };
}

export function formatHrLetterContent(params: {
  letterType: 'offer' | 'appointment' | 'increment' | 'experience' | 'confirmation';
  companyName: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  designation: string;
  joiningDate: string;
  effectiveDate: string;
  annualCtcText: string;
  monthlyGrossText: string;
  lastWorkingDate?: string;
  signatoryName: string;
  signatoryTitle: string;
}): { subject: string; paragraphs: string[] } {
  const {
    letterType,
    companyName,
    employeeName,
    employeeCode,
    department,
    designation,
    joiningDate,
    effectiveDate,
    annualCtcText,
    monthlyGrossText,
    lastWorkingDate,
    signatoryName,
    signatoryTitle,
  } = params;

  switch (letterType) {
    case 'offer':
      return {
        subject: `Offer of Employment — ${designation}`,
        paragraphs: [
          `Dear ${employeeName},`,
          `We are pleased to extend an offer of employment with ${companyName} for the position of ${designation} in the ${department} department. Your expected date of joining is ${joiningDate || effectiveDate}.`,
          `Your total annual cost to company (CTC) will be ${annualCtcText}, corresponding to an estimated monthly gross salary of ${monthlyGrossText} prior to applicable statutory deductions and income tax (TDS).`,
          `This offer is contingent upon completion of standard onboarding verification and acceptance of company policies. Please sign and return a copy of this letter to confirm your acceptance.`,
          `Warm regards,\n${signatoryName}\n${signatoryTitle}, ${companyName}`,
        ],
      };
    case 'appointment':
      return {
        subject: `Letter of Appointment — Employee ID ${employeeCode}`,
        paragraphs: [
          `Dear ${employeeName},`,
          `Further to your acceptance of our offer, ${companyName} formally appoints you as ${designation} (${department}) effective ${joiningDate || effectiveDate}, under Employee ID ${employeeCode}.`,
          `Your compensation package is set at ${annualCtcText} per annum (${monthlyGrossText} gross monthly), governed by the company payroll schedule, statutory Provident Fund, ESI, and Professional Tax rules where applicable.`,
          `You will be subject to the policies outlined in the employee handbook, including confidentiality, information security, and code of conduct guidelines.`,
          `Sincerely,\n${signatoryName}\n${signatoryTitle}, ${companyName}`,
        ],
      };
    case 'increment':
      return {
        subject: `Compensation Revision Letter — Effective ${effectiveDate}`,
        paragraphs: [
          `Dear ${employeeName} (${employeeCode}),`,
          `In recognition of your contributions as ${designation} in the ${department} department, ${companyName} is pleased to revise your compensation effective ${effectiveDate}.`,
          `Your updated annual CTC is ${annualCtcText}, reflecting a monthly gross salary of ${monthlyGrossText}. All other terms and conditions of your employment remain unchanged.`,
          `Thank you for your continued commitment to our team and mission.`,
          `Best regards,\n${signatoryName}\n${signatoryTitle}, ${companyName}`,
        ],
      };
    case 'experience':
      return {
        subject: `Experience & Relieving Certificate — ${employeeName}`,
        paragraphs: [
          `To Whom It May Concern,`,
          `This is to certify that ${employeeName} (Employee ID: ${employeeCode}) was employed with ${companyName} from ${joiningDate || 'N/A'} to ${lastWorkingDate || effectiveDate}.`,
          `At the time of relieving, ${employeeName} held the position of ${designation} in the ${department} department. During this tenure, their conduct and professional contributions were satisfactory.`,
          `All company assets and exit clearances have been recorded in accordance with company policy. We wish them continued success in all future endeavors.`,
          `Sincerely,\n${signatoryName}\n${signatoryTitle}, ${companyName}`,
        ],
      };
    case 'confirmation':
      return {
        subject: `Confirmation of Employment — Effective ${effectiveDate}`,
        paragraphs: [
          `Dear ${employeeName} (${employeeCode}),`,
          `We are pleased to confirm your permanent employment with ${companyName} as ${designation} in the ${department} department, effective ${effectiveDate}, following the successful completion of your probation period.`,
          `Your annual CTC remains ${annualCtcText} (${monthlyGrossText} monthly gross), along with all benefits applicable to confirmed full-time employees.`,
          `Congratulations on this milestone, and we look forward to your continued growth with us.`,
          `Warm regards,\n${signatoryName}\n${signatoryTitle}, ${companyName}`,
        ],
      };
  }
}
