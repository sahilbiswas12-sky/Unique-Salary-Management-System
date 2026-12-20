export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD';

export type PaymentFrequency = 'monthly' | 'weekly' | 'daily' | 'hourly';

export type UserRole = 'admin' | 'hr_manager' | 'accountant' | 'employee';

export type EmploymentStatus = 'active' | 'on_leave' | 'probation' | 'inactive';

export type TaxRegime = 'new' | 'old';

export type FinancialYear = '2024-25' | '2025-26' | '2026-27';

export type IndianState =
  | 'Maharashtra'
  | 'Karnataka'
  | 'Telangana'
  | 'Tamil Nadu'
  | 'West Bengal'
  | 'Gujarat'
  | 'Delhi'
  | 'Uttar Pradesh';

export type PayslipTemplate = 'executive' | 'classic' | 'compact';

export interface CompanyProfile {
  id: string;
  name: string;
  legalName: string;
  registrationId: string;
  taxId: string;
  address: string;
  city: string;
  country: string;
  email: string;
  phone: string;
  currency: CurrencyCode;
  payrollDay: number; // day of month
  defaultWorkingDays: number;
  logoDataUrl?: string;
  pfEnabled: boolean;
  pfCapAtStatutory: boolean;
  esiEnabled: boolean;
  defaultState: IndianState;
  customComponents: string[];
}

export interface SalaryStructure {
  basic: number;
  hra: number;
  da: number;
  specialAllowance: number;
  conveyance: number;
  medical: number;
  performanceIncentive: number;
  overtimeAmount: number;
  bonus: number;
  otherEarnings: number;
  frequency: PaymentFrequency;
  hoursPerDay?: number;
  workingDaysPerMonth: number;
  paidLeaves: number;
  unpaidLeaves: number;
  overtimeHours: number;
  overtimeHourlyRate: number;
  pfEmployeeOverride?: number;
  voluntaryPf?: number;
  esiEnabled: boolean;
  pfCapAt15000: boolean;
  ptState: IndianState;
  taxRegime: TaxRegime;
  financialYear: FinancialYear;
  otherDeductions: number;
  loanEmiDeduction: number;
  section80C: number;
  section80D: number;
  nps80CCD1B: number;
  homeLoanInterest24B: number;
  annualRentPaid: number;
  isMetroCity: boolean;
}

export interface SalaryCalculationResult {
  prorationFactor: number;
  payableDays: number;
  grossBeforeProration: number;
  grossSalary: number;
  overtimePay: number;
  attendanceDeduction: number;
  pfEmployee: number;
  pfEmployer: number;
  esiEmployee: number;
  esiEmployer: number;
  professionalTax: number;
  monthlyTds: number;
  annualTaxableIncome: number;
  annualIncomeTax: number;
  annualCess: number;
  annualRebate87A: number;
  hraExemptionAnnual: number;
  standardDeductionAnnual: number;
  otherDeductions: number;
  loanEmiDeduction: number;
  totalDeductions: number;
  netPayable: number;
  annualGross: number;
  annualNet: number;
  annualCtc: number;
  effectiveTaxRate: number;
  slabBreakdown: TaxSlabRow[];
}

export interface TaxSlabRow {
  range: string;
  ratePercent: number;
  taxableAmount: number;
  taxAmount: number;
}

export interface SalaryRecord {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  month: string; // YYYY-MM
  paymentDate: string; // YYYY-MM-DD
  currency: CurrencyCode;
  basic: number;
  hra: number;
  da: number;
  specialAllowance: number;
  conveyance: number;
  medical: number;
  bonus: number;
  overtimePay: number;
  grossSalary: number;
  pfEmployee: number;
  esiEmployee: number;
  professionalTax: number;
  tds: number;
  loanEmi: number;
  otherDeductions: number;
  totalDeductions: number;
  netPayable: number;
  workingDays: number;
  paidLeaves: number;
  unpaidLeaves: number;
  overtimeHours: number;
  status: 'paid' | 'pending' | 'processing';
  note?: string;
}

export interface Employee {
  id: string;
  companyId: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  role: UserRole;
  status: EmploymentStatus;
  joiningDate: string; // YYYY-MM-DD
  paymentFrequency: PaymentFrequency;
  currency: CurrencyCode;
  bankName: string;
  bankAccountLast4: string;
  panMasked: string;
  uanMasked: string;
  structure: SalaryStructure;
  avatarUrl?: string;
}

export interface AttendanceEntry {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  month: string; // YYYY-MM
  totalWorkingDays: number;
  weeklyOffs: number;
  holidays: number;
  presentDays: number;
  paidLeaves: number;
  unpaidLeaves: number;
  lateArrivals: number;
  overtimeHours: number;
  notes?: string;
}

export interface LoanRecord {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  title: string;
  type: 'personal_loan' | 'salary_advance' | 'housing_loan' | 'vehicle_loan';
  principalAmount: number;
  annualInterestRate: number; // %
  tenureMonths: number;
  startDate: string; // YYYY-MM-DD
  paidInstallments: number;
  currency: CurrencyCode;
  status: 'active' | 'closed';
}

export interface AmortizationRow {
  installment: number;
  dueDate: string;
  openingBalance: number;
  emi: number;
  principalComponent: number;
  interestComponent: number;
  closingBalance: number;
  status: 'paid' | 'upcoming';
}

export type ExpenseCategory =
  | 'Housing & Rent'
  | 'Food & Dining'
  | 'Transport'
  | 'Utilities & Bills'
  | 'Healthcare'
  | 'Investments'
  | 'Education'
  | 'Lifestyle'
  | 'Other';

export interface ExpenseEntry {
  id: string;
  companyId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  currency: CurrencyCode;
  paymentMethod: 'Bank Transfer' | 'Credit Card' | 'UPI' | 'Cash';
  recurring: boolean;
  notes?: string;
}

export interface SavingsGoal {
  id: string;
  companyId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  currency: CurrencyCode;
  monthlyContribution: number;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  category: 'payroll' | 'tax' | 'loan' | 'security' | 'attendance';
  date: string; // ISO string
  read: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entity: string;
  summary: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface LoginActivityEntry {
  id: string;
  timestamp: string;
  device: string;
  location: string;
  method: string;
  status: 'success' | 'suspicious' | 'blocked';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isError?: boolean;
}

export interface WorkspaceState {
  companies: CompanyProfile[];
  activeCompanyId: string;
  employees: Employee[];
  salaryHistory: SalaryRecord[];
  attendance: AttendanceEntry[];
  loans: LoanRecord[];
  expenses: ExpenseEntry[];
  savingsGoals: SavingsGoal[];
  notifications: AppNotification[];
  auditLogs: AuditLogEntry[];
  loginActivity: LoginActivityEntry[];
  calculatorDraft: SalaryStructure;
  selectedRole: UserRole;
  twoFactorEnabled: boolean;
  onboardingDismissed: boolean;
  sessionTimeoutMinutes: number;
}
