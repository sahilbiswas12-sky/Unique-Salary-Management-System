import { SalaryStructure, WorkspaceState } from '../types';

export const DEFAULT_STRUCTURE: SalaryStructure = {
  basic: 0,
  hra: 0,
  da: 0,
  specialAllowance: 0,
  conveyance: 0,
  medical: 0,
  performanceIncentive: 0,
  overtimeAmount: 0,
  bonus: 0,
  otherEarnings: 0,
  frequency: 'monthly',
  hoursPerDay: 8,
  workingDaysPerMonth: 22,
  paidLeaves: 0,
  unpaidLeaves: 0,
  overtimeHours: 0,
  overtimeHourlyRate: 0,
  esiEnabled: true,
  pfCapAt15000: false,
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

export const ADMIN_AVATAR_URL = '/src/assets/images/avatar_admin_profile_1797769338101.jpg';
export const AUTH_HERO_URL = '/src/assets/images/auth_finance_visual_1797769339522.jpg';
export const DASHBOARD_HERO_URL = '/src/assets/images/dashboard_hero_graphic_1797770491246.jpg';
export const SAVINGS_GRAPHIC_URL = '/src/assets/images/savings_growth_graphic_1797770491217.jpg';
export const REPORTS_GRAPHIC_URL = '/src/assets/images/reports_prism_graphic_1797770491566.jpg';
export const PEOPLE_ORG_GRAPHIC_URL = '/src/assets/images/people_org_graphic_1797832991472.jpg';
export const PAYROLL_BATCH_GRAPHIC_URL = '/src/assets/images/payroll_batch_graphic_1797832990195.jpg';
export const COMPLIANCE_VAULT_GRAPHIC_URL = '/src/assets/images/compliance_vault_graphic_1797832993461.jpg';
export const ASSETS_HARDWARE_GRAPHIC_URL = '/src/assets/images/assets_hardware_graphic_1797832992846.jpg';
export const DEFAULT_COMPANY_LOGO_URL = '/src/assets/images/company_profile_logo_1797771393048.jpg';

export function createInitialWorkspaceState(): WorkspaceState {
  return {
    activeCompanyId: 'co_default',
    selectedRole: 'admin',
    twoFactorEnabled: false,
    onboardingDismissed: false,
    sessionTimeoutMinutes: 30,
    companies: [
      {
        id: 'co_default',
        name: 'My Company',
        legalName: 'My Company',
        registrationId: '',
        taxId: '',
        address: '',
        city: '',
        country: 'India',
        email: '',
        phone: '',
        currency: 'INR',
        payrollDay: 28,
        defaultWorkingDays: 22,
        pfEnabled: true,
        pfCapAtStatutory: false,
        esiEnabled: true,
        defaultState: 'Maharashtra',
        logoDataUrl: DEFAULT_COMPANY_LOGO_URL,
        customComponents: [],
      },
    ],
    employees: [],
    departments: [],
    salaryHistory: [],
    payrollRuns: [],
    attendance: [],
    loans: [],
    reimbursements: [],
    assets: [],
    documents: [],
    holidays: [],
    complianceItems: [],
    announcements: [],
    expenses: [],
    savingsGoals: [],
    notifications: [],
    auditLogs: [],
    loginActivity: [],
    calculatorDraft: { ...DEFAULT_STRUCTURE },
  };
}
