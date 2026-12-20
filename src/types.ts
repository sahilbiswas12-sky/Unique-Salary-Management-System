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

export interface Department {
  id: string;
  companyId: string;
  name: string;
  code: string;
  costCenter: string;
  headEmployeeId: string;
  annualBudget: number;
  description?: string;
}

export interface PayrollRunEmployeeSummary {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  grossSalary: number;
  deductions: number;
  reimbursements: number;
  bonusAdjustment: number;
  netPayable: number;
}

export interface PayrollRun {
  id: string;
  companyId: string;
  month: string; // YYYY-MM
  paymentDate: string; // YYYY-MM-DD
  currency: CurrencyCode;
  employeeCount: number;
  totalGross: number;
  totalDeductions: number;
  totalReimbursements: number;
  totalNet: number;
  status: 'draft' | 'approved' | 'disbursed';
  notes?: string;
  createdAt: string;
  items: PayrollRunEmployeeSummary[];
}

export type ReimbursementCategory =
  | 'Travel'
  | 'Meals & Hosting'
  | 'Equipment & Software'
  | 'Training'
  | 'Remote & Internet'
  | 'Medical'
  | 'Other';

export type ReimbursementStatus = 'submitted' | 'approved' | 'reimbursed' | 'rejected';

export interface ReimbursementClaim {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  department: string;
  title: string;
  category: ReimbursementCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  currency: CurrencyCode;
  receiptRef?: string;
  billable: boolean;
  status: ReimbursementStatus;
  reviewerNote?: string;
}

export type AssetCategory =
  | 'Laptop'
  | 'Monitor'
  | 'Mobile Device'
  | 'Furniture'
  | 'Software License'
  | 'Access Card'
  | 'Vehicle'
  | 'Other';

export type AssetStatus = 'available' | 'assigned' | 'maintenance' | 'retired';

export interface CompanyAsset {
  id: string;
  companyId: string;
  assetTag: string;
  name: string;
  category: AssetCategory;
  serialNumber: string;
  purchaseDate: string; // YYYY-MM-DD
  purchaseValue: number;
  warrantyExpiry: string; // YYYY-MM-DD
  currency: CurrencyCode;
  assignedEmployeeId: string;
  department: string;
  status: AssetStatus;
  notes?: string;
}

export type DocumentCategory =
  | 'Policy'
  | 'Contract'
  | 'SOP'
  | 'Compliance'
  | 'HR Template'
  | 'Tax Filing';

export interface CompanyDocument {
  id: string;
  companyId: string;
  title: string;
  category: DocumentCategory;
  version: string;
  owner: string;
  effectiveDate: string; // YYYY-MM-DD
  expiryDate?: string; // YYYY-MM-DD
  linkUrl?: string;
  notes?: string;
  acknowledgments: number;
}

export type HrLetterType =
  | 'offer'
  | 'appointment'
  | 'increment'
  | 'experience'
  | 'confirmation';

export interface HolidayEntry {
  id: string;
  companyId: string;
  name: string;
  date: string; // YYYY-MM-DD
  type: 'national' | 'regional' | 'optional' | 'company';
  location: string;
}

export type ComplianceStatus = 'upcoming' | 'in_progress' | 'filed' | 'overdue';

export interface ComplianceItem {
  id: string;
  companyId: string;
  title: string;
  authority: 'PF (EPFO)' | 'ESI (ESIC)' | 'Income Tax (TDS)' | 'Professional Tax' | 'GST' | 'ROC / MCA' | 'Internal Audit';
  period: string;
  dueDate: string; // YYYY-MM-DD
  owner: string;
  amount: number;
  currency: CurrencyCode;
  status: ComplianceStatus;
  referenceNumber?: string;
}

export interface CompanyAnnouncement {
  id: string;
  companyId: string;
  title: string;
  body: string;
  author: string;
  priority: 'normal' | 'important' | 'urgent';
  audience: string;
  date: string; // YYYY-MM-DD
  pinned: boolean;
}

export interface WorkspaceState {
  companies: CompanyProfile[];
  activeCompanyId: string;
  employees: Employee[];
  departments: Department[];
  salaryHistory: SalaryRecord[];
  payrollRuns: PayrollRun[];
  attendance: AttendanceEntry[];
  loans: LoanRecord[];
  reimbursements: ReimbursementClaim[];
  assets: CompanyAsset[];
  documents: CompanyDocument[];
  holidays: HolidayEntry[];
  complianceItems: ComplianceItem[];
  announcements: CompanyAnnouncement[];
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
