import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAmortizationSchedule,
  calculateEmi,
  calculateHraExemption,
  calculateIncomeTax,
  calculateProfessionalTax,
  calculateSalary,
  getLoanSummary,
  normalizeToMonthly,
} from './payroll';
import { sanitizeCsvCell } from './validation';
import type { LoanRecord, SalaryStructure } from '../types';

const baseStructure: SalaryStructure = {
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
  workingDaysPerMonth: 22,
  paidLeaves: 1,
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
  section80C: 150000,
  section80D: 25000,
  nps80CCD1B: 50000,
  homeLoanInterest24B: 0,
  annualRentPaid: 300000,
  isMetroCity: true,
};

test('gross salary, PF cap, ESI exemption, PT, and net take-home compute accurately', () => {
  const result = calculateSalary(baseStructure);
  // Gross = 50k + 25k + 15k + 5k + 5k = 100,000/mo -> 12,00,000/yr
  assert.equal(result.grossSalary, 100000);
  assert.equal(result.annualGross, 1200000);
  // Capped PF on ₹15,000 = ₹1,800
  assert.equal(result.pfEmployee, 1800);
  // ESI not applicable above ₹21,000 gross
  assert.equal(result.esiEmployee, 0);
  assert.equal(result.professionalTax, 200);
  // Under FY 2025-26 New Regime: 12L - 75k std deduction = 11.25L <= 12L -> zero tax due to 87A rebate
  assert.equal(result.annualIncomeTax, 0);
  assert.equal(result.monthlyTds, 0);
  assert.equal(result.totalDeductions, 2000);
  assert.equal(result.netPayable, 98000);
});

test('uncapped PF calculates 12% of full basic + DA', () => {
  const res = calculateSalary({ ...baseStructure, pfCapAt15000: false, da: 10000 });
  assert.equal(res.pfEmployee, 7200); // 12% of 60,000
});

test('ESI applies cleanly when monthly gross <= ₹21,000', () => {
  const lowSalary: SalaryStructure = {
    ...baseStructure,
    basic: 12000,
    hra: 4000,
    specialAllowance: 2000,
    conveyance: 1000,
    medical: 1000,
    esiEnabled: true,
  };
  const res = calculateSalary(lowSalary);
  assert.equal(res.grossSalary, 20000);
  assert.equal(res.esiEmployee, Math.ceil(20000 * 0.0075));
  assert.equal(res.esiEmployer, Math.ceil(20000 * 0.0325));
});

test('attendance unpaid leaves prorate fixed salary and overtime adds pay', () => {
  const res = calculateSalary({
    ...baseStructure,
    workingDaysPerMonth: 20,
    unpaidLeaves: 2,
    overtimeHours: 4,
    overtimeHourlyRate: 750,
  });
  assert.equal(res.payableDays, 18);
  assert.equal(res.overtimePay, 3000);
  // Fixed gross 100,000 -> 2 unpaid days out of 20 = 10,000 deduction -> 90,000 + 3,000 OT = 93,000
  assert.equal(res.attendanceDeduction, 10000);
  assert.equal(res.grossSalary, 93000);
});

test('income tax engine matches FY 2025-26 New Regime slabs above 12L', () => {
  const tax = calculateIncomeTax(1800000, 'new', '2025-26');
  // 0-4L: 0, 4-8L: 20k, 8-12L: 40k, 12-16L: 60k, 16-18L: 40k = 160,000 + 4% cess (6,400) = 166,400
  assert.equal(tax.baseTax, 160000);
  assert.equal(tax.cess, 6400);
  assert.equal(tax.totalTax, 166400);
});

test('Old Regime HRA exemption follows statutory minimum of three components', () => {
  // Basic 6L, HRA 3L, Rent 3L (Metro) -> min(3L, 3L, 3L - 60k) = 2,40,000
  assert.equal(calculateHraExemption(600000, 300000, 300000, true), 240000);
  // Non-metro caps at 40% = 2,40,000
  assert.equal(calculateHraExemption(600000, 300000, 400000, false), 240000);
});

test('Professional Tax handles Delhi/UP exemption and state slabs', () => {
  assert.equal(calculateProfessionalTax(50000, 'Delhi'), 0);
  assert.equal(calculateProfessionalTax(50000, 'Maharashtra'), 200);
  assert.equal(calculateProfessionalTax(20000, 'Karnataka'), 0);
  assert.equal(calculateProfessionalTax(30000, 'Karnataka'), 200);
});

test('frequency normalization converts hourly, daily, and weekly rates to monthly', () => {
  assert.equal(Math.round(normalizeToMonthly(500, 'hourly', 22, 8)), 88000);
  assert.equal(Math.round(normalizeToMonthly(4000, 'daily', 22, 8)), 88000);
  assert.equal(Math.round(normalizeToMonthly(12000, 'weekly', 22, 8)), 52000);
});

test('loan EMI and amortization schedule close to exactly zero balance', () => {
  const emi = calculateEmi(100000, 12, 12);
  assert.equal(Math.round(emi), 8885);

  const loan: LoanRecord = {
    id: 'loan-1',
    companyId: 'co-1',
    employeeId: 'emp-1',
    employeeName: 'Test User',
    title: 'Test Loan',
    type: 'personal_loan',
    principalAmount: 240000,
    annualInterestRate: 10,
    tenureMonths: 24,
    startDate: '2026-01-01',
    paidInstallments: 6,
    currency: 'INR',
    status: 'active',
  };
  const schedule = buildAmortizationSchedule(loan);
  assert.equal(schedule.length, 24);
  assert.equal(schedule[schedule.length - 1].closingBalance, 0);

  const summary = getLoanSummary(loan);
  assert.equal(summary.remainingInstallments, 18);
  assert.ok(summary.outstandingBalance < loan.principalAmount);
  assert.ok(summary.totalInterest > 0);
});

test('CSV sanitizer neutralizes spreadsheet formula injection prefixes', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitizeCsvCell('+cmd'), "'+cmd");
  assert.equal(sanitizeCsvCell('-100'), "'-100");
  assert.equal(sanitizeCsvCell('@evil'), "'@evil");
  assert.equal(sanitizeCsvCell('Normal Name'), 'Normal Name');
});
