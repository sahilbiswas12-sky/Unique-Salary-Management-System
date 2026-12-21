import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySalaryCtcPreset,
  buildStandardIndianComplianceTemplates,
  computeAssetCategoryBreakdown,
  computeCompanySetupChecklist,
  computeLoanPrepaymentImpact,
  computeOrgChartGroups,
  computePayrollVariance,
  computeTaxOptimizerInsights,
} from './enterprise';
import { DEFAULT_STRUCTURE } from '../data/seed';
import type { CompanyAsset, CompanyProfile, Department, Employee, LoanRecord, SalaryRecord } from '../types';

const mockCompany: CompanyProfile = {
  id: 'co_1',
  name: 'Northstar Labs',
  legalName: 'Northstar Labs Pvt Ltd',
  registrationId: 'REG1',
  taxId: 'TAX1',
  address: 'MG Road',
  city: 'Bengaluru',
  country: 'India',
  email: 'hr@northstar.test',
  phone: '9999999999',
  currency: 'INR',
  payrollDay: 28,
  defaultWorkingDays: 22,
  pfEnabled: true,
  pfCapAtStatutory: false,
  esiEnabled: true,
  defaultState: 'Karnataka',
  customComponents: [],
};

test('applySalaryCtcPreset splits annual CTC accurately across balanced preset', () => {
  const next = applySalaryCtcPreset(DEFAULT_STRUCTURE, 1200000, 'balanced');
  const sum = next.basic + next.hra + next.da + next.specialAllowance + next.conveyance + next.medical + next.performanceIncentive;
  assert.equal(sum, 100000);
  assert.equal(next.basic, 40000);
  assert.equal(next.hra, 20000);
});

test('applySalaryCtcPreset handles contractor flat retainer and zero CTC', () => {
  const flat = applySalaryCtcPreset(DEFAULT_STRUCTURE, 600000, 'contractor');
  assert.equal(flat.basic, 50000);
  assert.equal(flat.hra, 0);
  assert.equal(flat.esiEnabled, false);

  const zero = applySalaryCtcPreset(DEFAULT_STRUCTURE, 0, 'balanced');
  assert.equal(zero.basic, 0);
  assert.equal(zero.specialAllowance, 0);
});

test('computeCompanySetupChecklist computes real completion ratios', () => {
  const res = computeCompanySetupChecklist({
    company: mockCompany,
    departments: [],
    employees: [],
    attendance: [],
    payrollRuns: [],
    complianceItems: [],
  });
  assert.equal(res.completed, 1);
  assert.equal(res.total, 6);
  assert.equal(res.percent, 17);
});

test('computeOrgChartGroups groups head, members, and unassigned employees', () => {
  const departments: Department[] = [
    { id: 'd1', companyId: 'co_1', name: 'Engineering', code: 'ENG', costCenter: 'CC-1', headEmployeeId: 'e1', annualBudget: 2400000 },
  ];
  const employees: Employee[] = [
    {
      id: 'e1', companyId: 'co_1', employeeCode: 'NL-1', fullName: 'Asha Rao', email: 'a@t.com', phone: '',
      department: 'Engineering', designation: 'VP Eng', role: 'admin', status: 'active', joiningDate: '2024-01-01',
      paymentFrequency: 'monthly', currency: 'INR', bankName: 'HDFC', bankAccountLast4: '1234', panMasked: '', uanMasked: '',
      structure: { ...DEFAULT_STRUCTURE, basic: 80000 },
    },
    {
      id: 'e2', companyId: 'co_1', employeeCode: 'NL-2', fullName: 'Rohan Das', email: 'r@t.com', phone: '',
      department: 'Engineering', designation: 'SDE', role: 'employee', status: 'active', joiningDate: '2024-02-01',
      paymentFrequency: 'monthly', currency: 'INR', bankName: 'HDFC', bankAccountLast4: '5678', panMasked: '', uanMasked: '',
      structure: { ...DEFAULT_STRUCTURE, basic: 40000 },
    },
    {
      id: 'e3', companyId: 'co_1', employeeCode: 'NL-3', fullName: 'Meera Sen', email: 'm@t.com', phone: '',
      department: 'Design', designation: 'Lead', role: 'employee', status: 'active', joiningDate: '2024-03-01',
      paymentFrequency: 'monthly', currency: 'INR', bankName: 'ICICI', bankAccountLast4: '9012', panMasked: '', uanMasked: '',
      structure: { ...DEFAULT_STRUCTURE, basic: 50000 },
    },
  ];
  const { groups, unassigned } = computeOrgChartGroups(departments, employees);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].head?.id, 'e1');
  assert.equal(groups[0].members.length, 1);
  assert.equal(groups[0].monthlyPayroll, 120000);
  assert.equal(unassigned.length, 1);
  assert.equal(unassigned[0].id, 'e3');
});

test('computeLoanPrepaymentImpact saves months and interest with extra payment', () => {
  const loan: LoanRecord = {
    id: 'l1', companyId: 'co_1', employeeId: 'e1', employeeName: 'Asha',
    title: 'Car Loan', type: 'vehicle_loan', principalAmount: 500000, annualInterestRate: 10,
    tenureMonths: 36, startDate: '2026-01-01', paidInstallments: 0, currency: 'INR', status: 'active',
  };
  const impact = computeLoanPrepaymentImpact(loan, 5000, 50000);
  assert.ok(impact.monthsSaved > 0);
  assert.ok(impact.interestSaved > 0);
  assert.ok(impact.acceleratedMonths < impact.standardMonths);
  assert.ok(impact.curve.length >= 2);
});

test('computePayrollVariance computes MoM delta percentages accurately', () => {
  const base: Omit<SalaryRecord, 'id' | 'month' | 'grossSalary' | 'netPayable' | 'totalDeductions'> = {
    companyId: 'co_1', employeeId: 'e1', employeeName: 'Asha', paymentDate: '2026-01-28',
    currency: 'INR', basic: 0, hra: 0, da: 0, specialAllowance: 0, conveyance: 0, medical: 0,
    bonus: 0, overtimePay: 0, pfEmployee: 0, esiEmployee: 0, professionalTax: 0, tds: 0,
    loanEmi: 0, otherDeductions: 0, workingDays: 22, paidLeaves: 0, unpaidLeaves: 0, overtimeHours: 0, status: 'paid',
  };
  const records: SalaryRecord[] = [
    { ...base, id: '1', month: '2026-10', grossSalary: 100000, totalDeductions: 20000, netPayable: 80000 },
    { ...base, id: '2', month: '2026-11', grossSalary: 120000, totalDeductions: 24000, netPayable: 96000 },
  ];
  const variance = computePayrollVariance(records);
  assert.equal(variance.latestMonth, '2026-11');
  assert.equal(variance.previousMonth, '2026-10');
  assert.equal(variance.grossDeltaPercent, 20);
  assert.equal(variance.netDeltaPercent, 20);
});

test('computeAssetCategoryBreakdown excludes retired items and aggregates values', () => {
  const assets: CompanyAsset[] = [
    { id: 'a1', companyId: 'co_1', assetTag: 'A1', name: 'Laptop 1', category: 'Laptop', serialNumber: '', purchaseDate: '2026-01-01', purchaseValue: 100000, warrantyExpiry: '', currency: 'INR', assignedEmployeeId: '', department: 'Eng', status: 'assigned' },
    { id: 'a2', companyId: 'co_1', assetTag: 'A2', name: 'Laptop 2', category: 'Laptop', serialNumber: '', purchaseDate: '2026-01-01', purchaseValue: 80000, warrantyExpiry: '', currency: 'INR', assignedEmployeeId: '', department: 'Eng', status: 'retired' },
    { id: 'a3', companyId: 'co_1', assetTag: 'A3', name: 'Monitor', category: 'Monitor', serialNumber: '', purchaseDate: '2026-01-01', purchaseValue: 30000, warrantyExpiry: '', currency: 'INR', assignedEmployeeId: '', department: 'Eng', status: 'available' },
  ];
  const breakdown = computeAssetCategoryBreakdown(assets);
  assert.equal(breakdown.length, 2);
  assert.equal(breakdown[0].name, 'Laptop');
  assert.equal(breakdown[0].value, 100000);
});

test('computeTaxOptimizerInsights and buildStandardIndianComplianceTemplates return valid zero-amount templates', () => {
  const tips = computeTaxOptimizerInsights({ ...DEFAULT_STRUCTURE, basic: 80000, hra: 40000, specialAllowance: 30000 });
  assert.equal(tips.length, 3);
  assert.ok(tips.some((t) => t.id === '80c' && t.potentialTaxSaving > 0));

  const templates = buildStandardIndianComplianceTemplates('co_1', 'INR', 'Admin', '2026-02-10');
  assert.equal(templates.length, 6);
  assert.ok(templates.every((t) => t.amount === 0));
  assert.equal(templates[0].dueDate, '2026-03-07');
});
