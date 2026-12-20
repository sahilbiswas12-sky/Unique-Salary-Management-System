import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDepartmentRollups,
  computePayrollRunRows,
  formatHrLetterContent,
  getAssetSummary,
  getComplianceSummary,
  getWarrantyState,
} from './company';
import type {
  CompanyAsset,
  ComplianceItem,
  Department,
  Employee,
  LoanRecord,
  ReimbursementClaim,
  SalaryStructure,
} from '../types';

const sampleStructure: SalaryStructure = {
  basic: 50000,
  hra: 25000,
  da: 0,
  specialAllowance: 15000,
  conveyance: 5000,
  medical: 5000,
  performanceIncentive: 0,
  overtimeAmount: 0,
  bonus: 0,
  otherEarnings: 0,
  frequency: 'monthly',
  hoursPerDay: 8,
  workingDaysPerMonth: 20,
  paidLeaves: 0,
  unpaidLeaves: 0,
  overtimeHours: 0,
  overtimeHourlyRate: 500,
  esiEnabled: true,
  pfCapAt15000: true,
  ptState: 'Maharashtra',
  taxRegime: 'new',
  financialYear: '2025-26',
  otherDeductions: 0,
  loanEmiDeduction: 0,
  section80C: 0,
  section80D: 0,
  nps80CCD1B: 0,
  homeLoanInterest24B: 0,
  annualRentPaid: 0,
  isMetroCity: true,
};

const empActive: Employee = {
  id: 'emp_1',
  companyId: 'co_1',
  employeeCode: 'EMP-001',
  fullName: 'Riya Sharma',
  email: 'riya@example.com',
  phone: '9999999999',
  department: 'Engineering',
  designation: 'Senior Engineer',
  role: 'employee',
  status: 'active',
  joiningDate: '2024-01-15',
  paymentFrequency: 'monthly',
  currency: 'INR',
  bankName: 'HDFC',
  bankAccountLast4: '1234',
  panMasked: 'XXXXX1234X',
  uanMasked: 'XXXXXXXX5678',
  structure: sampleStructure,
};

const empInactive: Employee = {
  ...empActive,
  id: 'emp_2',
  employeeCode: 'EMP-002',
  fullName: 'Former Staff',
  status: 'inactive',
};

test('computePayrollRunRows includes attendance, active loan EMI, approved claims, and bonus override', () => {
  const loans: LoanRecord[] = [
    {
      id: 'loan_1',
      companyId: 'co_1',
      employeeId: 'emp_1',
      employeeName: 'Riya Sharma',
      title: 'Laptop Advance',
      type: 'salary_advance',
      principalAmount: 12000,
      annualInterestRate: 0,
      tenureMonths: 12,
      startDate: '2026-01-01',
      paidInstallments: 2,
      currency: 'INR',
      status: 'active',
    },
  ];
  const claims: ReimbursementClaim[] = [
    {
      id: 'clm_1',
      companyId: 'co_1',
      employeeId: 'emp_1',
      employeeName: 'Riya Sharma',
      department: 'Engineering',
      title: 'Client travel',
      category: 'Travel',
      amount: 4500,
      date: '2026-12-02',
      currency: 'INR',
      billable: true,
      status: 'approved',
    },
    {
      id: 'clm_2',
      companyId: 'co_1',
      employeeId: 'emp_1',
      employeeName: 'Riya Sharma',
      department: 'Engineering',
      title: 'Pending meal',
      category: 'Meals & Hosting',
      amount: 1000,
      date: '2026-12-03',
      currency: 'INR',
      billable: false,
      status: 'submitted',
    },
  ];

  const rows = computePayrollRunRows({
    employees: [empActive, empInactive],
    attendance: [
      {
        id: 'att_1',
        companyId: 'co_1',
        employeeId: 'emp_1',
        employeeName: 'Riya Sharma',
        month: '2026-12',
        totalWorkingDays: 20,
        weeklyOffs: 8,
        holidays: 2,
        presentDays: 18,
        paidLeaves: 0,
        unpaidLeaves: 2,
        lateArrivals: 0,
        overtimeHours: 2,
      },
    ],
    loans,
    reimbursements: claims,
    month: '2026-12',
    bonusOverrides: { emp_1: 5000 },
  });

  assert.equal(rows.length, 1);
  const r = rows[0];
  assert.equal(r.attendanceDeduction, 10000); // 2 unpaid days of 20 on 100k base gross
  assert.equal(r.loanEmi, 1000); // 12,000 / 12
  assert.equal(r.approvedReimbursements, 4500);
  assert.equal(r.reimbursementIds.length, 1);
  assert.equal(r.bonusAdjustment, 5000);
  assert.ok(r.netPayable > 0);
});

test('computeDepartmentRollups calculates headcount, committed spend, and budget status', () => {
  const departments: Department[] = [
    {
      id: 'd_1',
      companyId: 'co_1',
      name: 'Engineering',
      code: 'ENG',
      costCenter: 'CC-100',
      headEmployeeId: 'emp_1',
      annualBudget: 1500000,
    },
    {
      id: 'd_2',
      companyId: 'co_1',
      name: 'Finance',
      code: 'FIN',
      costCenter: 'CC-200',
      headEmployeeId: '',
      annualBudget: 0,
    },
  ];
  const rollups = computeDepartmentRollups({
    departments,
    employees: [empActive, empInactive],
    reimbursements: [
      {
        id: 'clm_1',
        companyId: 'co_1',
        employeeId: 'emp_1',
        employeeName: 'Riya Sharma',
        department: 'Engineering',
        title: 'Cloud cert',
        category: 'Training',
        amount: 20000,
        date: '2026-11-01',
        currency: 'INR',
        billable: false,
        status: 'reimbursed',
      },
    ],
  });

  assert.equal(rollups[0].headcount, 1);
  assert.equal(rollups[0].headName, 'Riya Sharma');
  assert.equal(rollups[0].annualizedPayroll, 1200000);
  assert.equal(rollups[0].totalCommittedAnnual, 1220000);
  assert.equal(rollups[0].status, 'watch'); // 81.3% utilized
  assert.equal(rollups[1].status, 'unbudgeted');
});

test('warranty state and asset summary flag expiring and expired warranties accurately', () => {
  assert.equal(getWarrantyState('2026-12-01', '2026-12-20'), 'expired');
  assert.equal(getWarrantyState('2027-01-10', '2026-12-20'), 'expiring_soon');
  assert.equal(getWarrantyState('2027-06-01', '2026-12-20'), 'active');

  const assets: CompanyAsset[] = [
    {
      id: 'a1',
      companyId: 'co_1',
      assetTag: 'LAP-01',
      name: 'MacBook Pro',
      category: 'Laptop',
      serialNumber: 'SN1',
      purchaseDate: '2024-01-01',
      purchaseValue: 180000,
      warrantyExpiry: '2027-01-15',
      currency: 'INR',
      assignedEmployeeId: 'emp_1',
      department: 'Engineering',
      status: 'assigned',
    },
    {
      id: 'a2',
      companyId: 'co_1',
      assetTag: 'MON-01',
      name: '4K Monitor',
      category: 'Monitor',
      serialNumber: 'SN2',
      purchaseDate: '2021-01-01',
      purchaseValue: 35000,
      warrantyExpiry: '2024-01-01',
      currency: 'INR',
      assignedEmployeeId: '',
      department: 'Engineering',
      status: 'retired',
    },
  ];
  const summary = getAssetSummary(assets, '2026-12-20');
  assert.equal(summary.totalCount, 2);
  assert.equal(summary.totalBookValue, 180000); // excludes retired
  assert.equal(summary.warrantyAttention, 1);
});

test('compliance summary classifies past-due pending filings as overdue', () => {
  const items: ComplianceItem[] = [
    {
      id: 'c1',
      companyId: 'co_1',
      title: 'PF ECR Filing',
      authority: 'PF (EPFO)',
      period: 'Nov 2026',
      dueDate: '2026-12-15',
      owner: 'HR',
      amount: 45000,
      currency: 'INR',
      status: 'upcoming',
    },
    {
      id: 'c2',
      companyId: 'co_1',
      title: 'TDS Q2 Return',
      authority: 'Income Tax (TDS)',
      period: 'Q2 FY26',
      dueDate: '2026-10-31',
      owner: 'Finance',
      amount: 120000,
      currency: 'INR',
      status: 'filed',
    },
  ];
  const sum = getComplianceSummary(items, '2026-12-20');
  assert.equal(sum.overdueCount, 1);
  assert.equal(sum.filedCount, 1);
  assert.equal(sum.totalPendingAmount, 45000);
});

test('formatHrLetterContent generates tailored copy for offer and experience letters', () => {
  const offer = formatHrLetterContent({
    letterType: 'offer',
    companyName: 'Wagebook Corp',
    employeeName: 'Riya Sharma',
    employeeCode: 'EMP-001',
    department: 'Engineering',
    designation: 'Senior Engineer',
    joiningDate: '2027-01-04',
    effectiveDate: '2026-12-20',
    annualCtcText: '₹12,00,000',
    monthlyGrossText: '₹1,00,000',
    signatoryName: 'HR Director',
    signatoryTitle: 'VP People',
  });
  assert.match(offer.subject, /Offer of Employment/);
  assert.ok(offer.paragraphs.some((p) => p.includes('₹12,00,000')));

  const exp = formatHrLetterContent({
    letterType: 'experience',
    companyName: 'Wagebook Corp',
    employeeName: 'Riya Sharma',
    employeeCode: 'EMP-001',
    department: 'Engineering',
    designation: 'Senior Engineer',
    joiningDate: '2024-01-15',
    effectiveDate: '2026-12-20',
    lastWorkingDate: '2026-12-31',
    annualCtcText: '₹12,00,000',
    monthlyGrossText: '₹1,00,000',
    signatoryName: 'HR Director',
    signatoryTitle: 'VP People',
  });
  assert.match(exp.subject, /Experience & Relieving/);
  assert.ok(exp.paragraphs.some((p) => p.includes('2026-12-31')));
});
