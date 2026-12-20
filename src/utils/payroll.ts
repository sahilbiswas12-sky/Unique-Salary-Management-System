import {
  AmortizationRow,
  CurrencyCode,
  FinancialYear,
  IndianState,
  LoanRecord,
  PaymentFrequency,
  SalaryCalculationResult,
  SalaryStructure,
  TaxRegime,
  TaxSlabRow,
} from '../types';

export const CURRENCY_CONFIG: Record<
  CurrencyCode,
  { symbol: string; locale: string; rateFromInr: number; label: string }
> = {
  INR: { symbol: '₹', locale: 'en-IN', rateFromInr: 1, label: 'Indian Rupee (INR)' },
  USD: { symbol: '$', locale: 'en-US', rateFromInr: 0.0119, label: 'US Dollar (USD)' },
  EUR: { symbol: '€', locale: 'de-DE', rateFromInr: 0.011, label: 'Euro (EUR)' },
  GBP: { symbol: '£', locale: 'en-GB', rateFromInr: 0.0094, label: 'British Pound (GBP)' },
  AED: { symbol: 'AED ', locale: 'en-AE', rateFromInr: 0.0437, label: 'UAE Dirham (AED)' },
  SGD: { symbol: 'S$', locale: 'en-SG', rateFromInr: 0.016, label: 'Singapore Dollar (SGD)' },
};

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'INR',
  options?: { compact?: boolean; decimals?: number }
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const cfg = CURRENCY_CONFIG[currency] || CURRENCY_CONFIG.INR;
  const decimals = options?.decimals ?? 0;

  if (options?.compact) {
    const abs = Math.abs(safeAmount);
    if (currency === 'INR') {
      if (abs >= 10000000) return `${safeAmount < 0 ? '-' : ''}${cfg.symbol}${(abs / 10000000).toFixed(2)}Cr`;
      if (abs >= 100000) return `${safeAmount < 0 ? '-' : ''}${cfg.symbol}${(abs / 100000).toFixed(2)}L`;
      if (abs >= 1000) return `${safeAmount < 0 ? '-' : ''}${cfg.symbol}${(abs / 1000).toFixed(1)}k`;
    } else {
      if (abs >= 1000000) return `${safeAmount < 0 ? '-' : ''}${cfg.symbol}${(abs / 1000000).toFixed(2)}M`;
      if (abs >= 1000) return `${safeAmount < 0 ? '-' : ''}${cfg.symbol}${(abs / 1000).toFixed(1)}k`;
    }
  }

  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safeAmount);
}

/**
 * Normalize an amount entered in monthly, weekly, daily, or hourly cadence to a monthly equivalent.
 */
export function normalizeToMonthly(
  amount: number,
  frequency: PaymentFrequency,
  workingDaysPerMonth = 22,
  hoursPerDay = 8
): number {
  const safe = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const safeDays = Math.max(1, workingDaysPerMonth);
  const safeHours = Math.max(1, hoursPerDay);
  switch (frequency) {
    case 'weekly':
      return safe * (52 / 12);
    case 'daily':
      return safe * safeDays;
    case 'hourly':
      return safe * safeHours * safeDays;
    case 'monthly':
    default:
      return safe;
  }
}

/**
 * Convert a monthly amount to another payout frequency for display.
 */
export function convertMonthlyToFrequency(
  monthlyAmount: number,
  frequency: PaymentFrequency,
  workingDaysPerMonth = 22,
  hoursPerDay = 8
): number {
  const safe = Number.isFinite(monthlyAmount) ? monthlyAmount : 0;
  const safeDays = Math.max(1, workingDaysPerMonth);
  const safeHours = Math.max(1, hoursPerDay);
  switch (frequency) {
    case 'weekly':
      return safe / (52 / 12);
    case 'daily':
      return safe / safeDays;
    case 'hourly':
      return safe / (safeDays * safeHours);
    case 'monthly':
    default:
      return safe;
  }
}

export function calculateProfessionalTax(monthlyGross: number, state: IndianState): number {
  if (monthlyGross <= 0) return 0;
  switch (state) {
    case 'Maharashtra':
      if (monthlyGross <= 7500) return 0;
      if (monthlyGross <= 10000) return 175;
      return 200;
    case 'Karnataka':
      return monthlyGross >= 25000 ? 200 : 0;
    case 'Telangana':
      if (monthlyGross <= 15000) return 0;
      if (monthlyGross <= 20000) return 150;
      return 200;
    case 'Tamil Nadu':
      if (monthlyGross <= 21000) return 0;
      if (monthlyGross <= 30000) return 100;
      if (monthlyGross <= 45000) return 235;
      if (monthlyGross <= 60000) return 510;
      if (monthlyGross <= 75000) return 760;
      return 1095 / 6; // monthly equivalent
    case 'West Bengal':
      if (monthlyGross <= 10000) return 0;
      if (monthlyGross <= 15000) return 110;
      if (monthlyGross <= 25000) return 130;
      if (monthlyGross <= 40000) return 150;
      return 200;
    case 'Gujarat':
      return monthlyGross >= 12000 ? 200 : 0;
    case 'Delhi':
    case 'Uttar Pradesh':
    default:
      return 0;
  }
}

export function calculateHraExemption(
  annualBasicPlusDa: number,
  annualHraReceived: number,
  annualRentPaid: number,
  isMetroCity: boolean
): number {
  if (annualRentPaid <= 0 || annualHraReceived <= 0 || annualBasicPlusDa <= 0) return 0;
  const metroPercent = isMetroCity ? 0.5 : 0.4;
  const rentMinusTenPercent = Math.max(0, annualRentPaid - annualBasicPlusDa * 0.1);
  return Math.round(
    Math.min(annualHraReceived, annualBasicPlusDa * metroPercent, rentMinusTenPercent)
  );
}

interface SlabDef {
  upto: number; // Infinity for top slab
  rate: number; // decimal e.g. 0.05
  label: string;
}

function getSlabs(regime: TaxRegime, financialYear: FinancialYear): SlabDef[] {
  if (regime === 'old') {
    return [
      { upto: 250000, rate: 0, label: 'Up to ₹2.5L' },
      { upto: 500000, rate: 0.05, label: '₹2.5L – ₹5L' },
      { upto: 1000000, rate: 0.2, label: '₹5L – ₹10L' },
      { upto: Infinity, rate: 0.3, label: 'Above ₹10L' },
    ];
  }
  if (financialYear === '2024-25') {
    return [
      { upto: 300000, rate: 0, label: 'Up to ₹3L' },
      { upto: 700000, rate: 0.05, label: '₹3L – ₹7L' },
      { upto: 1000000, rate: 0.1, label: '₹7L – ₹10L' },
      { upto: 1200000, rate: 0.15, label: '₹10L – ₹12L' },
      { upto: 1500000, rate: 0.2, label: '₹12L – ₹15L' },
      { upto: Infinity, rate: 0.3, label: 'Above ₹15L' },
    ];
  }
  // FY 2025-26 & FY 2026-27 New Regime (Union Budget 2025 revised slabs)
  return [
    { upto: 400000, rate: 0, label: 'Up to ₹4L' },
    { upto: 800000, rate: 0.05, label: '₹4L – ₹8L' },
    { upto: 1200000, rate: 0.1, label: '₹8L – ₹12L' },
    { upto: 1600000, rate: 0.15, label: '₹12L – ₹16L' },
    { upto: 2000000, rate: 0.2, label: '₹16L – ₹20L' },
    { upto: 2400000, rate: 0.25, label: '₹20L – ₹24L' },
    { upto: Infinity, rate: 0.3, label: 'Above ₹24L' },
  ];
}

export function calculateIncomeTax(
  annualTaxableIncome: number,
  regime: TaxRegime,
  financialYear: FinancialYear
): {
  slabBreakdown: TaxSlabRow[];
  baseTax: number;
  rebate87A: number;
  cess: number;
  totalTax: number;
} {
  const taxable = Math.max(0, Math.round(annualTaxableIncome));
  const slabs = getSlabs(regime, financialYear);
  const slabBreakdown: TaxSlabRow[] = [];

  let lowerBound = 0;
  let baseTax = 0;

  for (const slab of slabs) {
    const slabWidth = slab.upto === Infinity ? Math.max(0, taxable - lowerBound) : Math.max(0, Math.min(taxable, slab.upto) - lowerBound);
    const taxAmount = slabWidth * slab.rate;
    slabBreakdown.push({
      range: slab.label,
      ratePercent: Math.round(slab.rate * 100),
      taxableAmount: Math.round(slabWidth),
      taxAmount: Math.round(taxAmount),
    });
    baseTax += taxAmount;
    lowerBound = slab.upto;
    if (taxable <= slab.upto) {
      // keep remaining slabs at 0 for complete display
    }
  }

  let rebate87A = 0;
  let taxAfterRebate = baseTax;

  if (regime === 'old') {
    if (taxable <= 500000) {
      rebate87A = Math.min(baseTax, 12500);
      taxAfterRebate = Math.max(0, baseTax - rebate87A);
    }
  } else if (financialYear === '2024-25') {
    if (taxable <= 700000) {
      rebate87A = Math.min(baseTax, 25000);
      taxAfterRebate = Math.max(0, baseTax - rebate87A);
    } else if (taxable > 700000) {
      // Marginal relief u/s 87A for income slightly above 7L
      const excessOverThreshold = taxable - 700000;
      if (baseTax > excessOverThreshold) {
        taxAfterRebate = excessOverThreshold;
        rebate87A = baseTax - excessOverThreshold;
      }
    }
  } else {
    // FY 2025-26 & 2026-27 New Regime: nil tax up to 12L taxable income (₹60k rebate)
    if (taxable <= 1200000) {
      rebate87A = Math.min(baseTax, 60000);
      taxAfterRebate = Math.max(0, baseTax - rebate87A);
    } else {
      const excessOverThreshold = taxable - 1200000;
      if (baseTax > excessOverThreshold) {
        taxAfterRebate = excessOverThreshold;
        rebate87A = baseTax - excessOverThreshold;
      }
    }
  }

  // Surcharge for very high earners (simplified statutory tiers)
  let surchargeRate = 0;
  if (taxable > 50000000 && regime === 'old') surchargeRate = 0.37;
  else if (taxable > 20000000) surchargeRate = 0.25;
  else if (taxable > 10000000) surchargeRate = 0.15;
  else if (taxable > 5000000) surchargeRate = 0.1;

  const surcharge = taxAfterRebate * surchargeRate;
  const cess = Math.round((taxAfterRebate + surcharge) * 0.04);
  const totalTax = Math.round(taxAfterRebate + surcharge + cess);

  return {
    slabBreakdown,
    baseTax: Math.round(baseTax),
    rebate87A: Math.round(rebate87A),
    cess,
    totalTax,
  };
}

export function calculateSalary(input: SalaryStructure): SalaryCalculationResult {
  const workingDays = Math.max(1, input.workingDaysPerMonth || 22);
  const hoursPerDay = Math.max(1, input.hoursPerDay || 8);
  const freq = input.frequency || 'monthly';

  const basicM = normalizeToMonthly(input.basic, freq, workingDays, hoursPerDay);
  const hraM = normalizeToMonthly(input.hra, freq, workingDays, hoursPerDay);
  const daM = normalizeToMonthly(input.da, freq, workingDays, hoursPerDay);
  const specialM = normalizeToMonthly(input.specialAllowance, freq, workingDays, hoursPerDay);
  const conveyanceM = normalizeToMonthly(input.conveyance, freq, workingDays, hoursPerDay);
  const medicalM = normalizeToMonthly(input.medical, freq, workingDays, hoursPerDay);
  const incentiveM = normalizeToMonthly(input.performanceIncentive, freq, workingDays, hoursPerDay);
  const bonusM = normalizeToMonthly(input.bonus, freq, workingDays, hoursPerDay);
  const otherM = normalizeToMonthly(input.otherEarnings, freq, workingDays, hoursPerDay);

  const computedOt =
    input.overtimeHours > 0 && input.overtimeHourlyRate > 0
      ? input.overtimeHours * input.overtimeHourlyRate
      : Math.max(0, input.overtimeAmount || 0);

  const fixedGross = basicM + hraM + daM + specialM + conveyanceM + medicalM;
  const grossBeforeProration = fixedGross + incentiveM + bonusM + otherM + computedOt;

  const unpaidLeaves = Math.min(workingDays, Math.max(0, input.unpaidLeaves || 0));
  const payableDays = Math.max(0, workingDays - unpaidLeaves);
  const prorationFactor = payableDays / workingDays;

  const attendanceDeduction = Math.round(fixedGross * (1 - prorationFactor));
  const grossSalary = Math.max(0, Math.round(grossBeforeProration - attendanceDeduction));

  // PF calculation on prorated Basic + DA
  const pfWage = (basicM + daM) * prorationFactor;
  const pfBase = input.pfCapAt15000 ? Math.min(pfWage, 15000) : pfWage;
  const standardPf = Math.round(pfBase * 0.12);
  const pfEmployee =
    input.pfEmployeeOverride !== undefined && input.pfEmployeeOverride >= 0
      ? Math.round(input.pfEmployeeOverride)
      : Math.max(0, standardPf + Math.round(input.voluntaryPf || 0));
  const pfEmployer = standardPf;

  // ESI applicable if gross <= 21,000 per month
  const esiApplicable = input.esiEnabled && grossSalary > 0 && grossSalary <= 21000;
  const esiEmployee = esiApplicable ? Math.ceil(grossSalary * 0.0075) : 0;
  const esiEmployer = esiApplicable ? Math.ceil(grossSalary * 0.0325) : 0;

  // Professional Tax
  const professionalTax = Math.round(calculateProfessionalTax(grossSalary, input.ptState));

  // Annual Tax estimation (using annualized fixed+variable gross excluding one-off overtime spikes unless entered)
  const annualGross = Math.round(grossBeforeProration * 12);
  const standardDeductionAnnual = input.taxRegime === 'new' ? 75000 : 50000;
  const hraExemptionAnnual =
    input.taxRegime === 'old'
      ? calculateHraExemption(
          (basicM + daM) * 12,
          hraM * 12,
          Math.max(0, input.annualRentPaid || 0),
          input.isMetroCity
        )
      : 0;

  const chapter6ADeductions =
    input.taxRegime === 'old'
      ? Math.min(150000, Math.max(0, input.section80C || 0)) +
        Math.min(100000, Math.max(0, input.section80D || 0)) +
        Math.min(50000, Math.max(0, input.nps80CCD1B || 0)) +
        Math.min(200000, Math.max(0, input.homeLoanInterest24B || 0)) +
        Math.min(2500, professionalTax * 12)
      : 0;

  const annualTaxableIncome = Math.max(
    0,
    annualGross - standardDeductionAnnual - hraExemptionAnnual - chapter6ADeductions
  );

  const taxResult = calculateIncomeTax(annualTaxableIncome, input.taxRegime, input.financialYear);
  const monthlyTds = Math.round(taxResult.totalTax / 12);

  const otherDeductions = Math.max(0, Math.round(input.otherDeductions || 0));
  const loanEmiDeduction = Math.max(0, Math.round(input.loanEmiDeduction || 0));

  const totalDeductions =
    pfEmployee + esiEmployee + professionalTax + monthlyTds + otherDeductions + loanEmiDeduction;

  const netPayable = Math.max(0, Math.round(grossSalary - totalDeductions));
  const annualNet = Math.round(netPayable * 12);
  const annualCtc = Math.round(annualGross + (pfEmployer + esiEmployer) * 12);
  const effectiveTaxRate =
    annualGross > 0 ? Number(((taxResult.totalTax / annualGross) * 100).toFixed(2)) : 0;

  return {
    prorationFactor: Number(prorationFactor.toFixed(4)),
    payableDays,
    grossBeforeProration: Math.round(grossBeforeProration),
    grossSalary,
    overtimePay: Math.round(computedOt),
    attendanceDeduction,
    pfEmployee,
    pfEmployer,
    esiEmployee,
    esiEmployer,
    professionalTax,
    monthlyTds,
    annualTaxableIncome,
    annualIncomeTax: taxResult.totalTax,
    annualCess: taxResult.cess,
    annualRebate87A: taxResult.rebate87A,
    hraExemptionAnnual,
    standardDeductionAnnual,
    otherDeductions,
    loanEmiDeduction,
    totalDeductions,
    netPayable,
    annualGross,
    annualNet,
    annualCtc,
    effectiveTaxRate,
    slabBreakdown: taxResult.slabBreakdown,
  };
}

/**
 * Standard reducing-balance EMI calculation.
 */
export function calculateEmi(
  principal: number,
  annualRatePercent: number,
  tenureMonths: number
): number {
  const P = Math.max(0, principal);
  const n = Math.max(1, Math.round(tenureMonths));
  if (P === 0) return 0;
  const r = Math.max(0, annualRatePercent) / 12 / 100;
  if (r === 0) return Math.round((P / n) * 100) / 100;
  const factor = Math.pow(1 + r, n);
  const emi = (P * r * factor) / (factor - 1);
  return Math.round(emi * 100) / 100;
}

export function buildAmortizationSchedule(loan: LoanRecord): AmortizationRow[] {
  const rows: AmortizationRow[] = [];
  const P = Math.max(0, loan.principalAmount);
  const n = Math.max(1, Math.round(loan.tenureMonths));
  const monthlyRate = Math.max(0, loan.annualInterestRate) / 12 / 100;
  const baseEmi = calculateEmi(P, loan.annualInterestRate, n);

  let balance = P;
  const start = new Date(`${loan.startDate}T00:00:00Z`);

  for (let i = 1; i <= n; i++) {
    const due = new Date(start);
    due.setUTCMonth(due.getUTCMonth() + i);
    const dueDate = due.toISOString().slice(0, 10);

    const interest = Math.round(balance * monthlyRate * 100) / 100;
    let principalComponent = Math.round((baseEmi - interest) * 100) / 100;
    let emiForRow = baseEmi;

    if (i === n || principalComponent > balance) {
      principalComponent = Math.round(balance * 100) / 100;
      emiForRow = Math.round((principalComponent + interest) * 100) / 100;
    }

    const closing = Math.max(0, Math.round((balance - principalComponent) * 100) / 100);
    rows.push({
      installment: i,
      dueDate,
      openingBalance: Math.round(balance * 100) / 100,
      emi: emiForRow,
      principalComponent,
      interestComponent: interest,
      closingBalance: closing,
      status: i <= loan.paidInstallments ? 'paid' : 'upcoming',
    });
    balance = closing;
  }

  return rows;
}

export function getLoanSummary(loan: LoanRecord) {
  const schedule = buildAmortizationSchedule(loan);
  const emi = schedule[0]?.emi ?? 0;
  const totalPayable = schedule.reduce((sum, r) => sum + r.emi, 0);
  const totalInterest = schedule.reduce((sum, r) => sum + r.interestComponent, 0);
  const paidRows = schedule.slice(0, Math.min(loan.paidInstallments, schedule.length));
  const totalPaid = paidRows.reduce((sum, r) => sum + r.emi, 0);
  const outstandingBalance =
    paidRows.length > 0 ? paidRows[paidRows.length - 1].closingBalance : loan.principalAmount;

  return {
    emi: Math.round(emi),
    totalPayable: Math.round(totalPayable),
    totalInterest: Math.round(totalInterest),
    totalPaid: Math.round(totalPaid),
    outstandingBalance: Math.round(outstandingBalance),
    remainingInstallments: Math.max(0, loan.tenureMonths - loan.paidInstallments),
    schedule,
  };
}
