import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Calculator,
  CalendarClock,
  FileSpreadsheet,
  History,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Scale,
  Settings,
  Sun,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppNotification,
  AttendanceEntry,
  AuditLogEntry,
  CompanyProfile,
  CurrencyCode,
  Employee,
  ExpenseEntry,
  LoanRecord,
  SalaryRecord,
  SalaryStructure,
  SavingsGoal,
  UserRole,
  WorkspaceState,
} from './types';
import { ADMIN_AVATAR_URL, createInitialWorkspaceState, DEFAULT_COMPANY_LOGO_URL } from './data/seed';
import { calculateSalary } from './utils/payroll';
import { generateSafeId, isSafeImageSrc } from './utils/validation';
import {
  appendAuditLogToCloud,
  auth,
  deleteExpenseFromCloud,
  loadCloudRecords,
  onAuthStateChanged,
  saveExpenseToCloud,
  saveSalaryRecordToCloud,
  signOut,
  syncUserProfile,
  testConnection,
  User,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { Button, Modal, ToastBanner } from './components/ui';
import { DashboardView } from './views/DashboardView';
import { SalaryCalculatorView } from './views/SalaryCalculatorView';
import { PayslipView } from './views/PayslipView';
import { SalaryHistoryView } from './views/SalaryHistoryView';
import { EmployeesView } from './views/EmployeesView';
import { AttendanceView } from './views/AttendanceView';
import { LoansView } from './views/LoansView';
import { ExpensesSavingsView } from './views/ExpensesSavingsView';
import { TaxDeductionsView } from './views/TaxDeductionsView';
import { ReportsView } from './views/ReportsView';
import { AssistantView } from './views/AssistantView';
import { SettingsSecurityView } from './views/SettingsSecurityView';

type ViewId =
  | 'dashboard'
  | 'calculator'
  | 'payslips'
  | 'history'
  | 'employees'
  | 'attendance'
  | 'loans'
  | 'expenses'
  | 'tax'
  | 'reports'
  | 'assistant'
  | 'settings';

const STORAGE_KEY = 'payledger_workspace_v2';
const THEME_KEY = 'payledger_theme_v1';
const PROFILE_NAME_KEY = 'payledger_profile_name_v1';

const NAV_GROUPS: {
  label: string;
  items: { id: ViewId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    label: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'calculator', label: 'Salary Calculator', icon: Calculator },
      { id: 'payslips', label: 'Salary Slips', icon: FileSpreadsheet },
      { id: 'history', label: 'Salary History', icon: History },
    ],
  },
  {
    label: 'Workforce',
    items: [
      { id: 'employees', label: 'Employees', icon: Users },
      { id: 'attendance', label: 'Attendance & Leave', icon: CalendarClock },
      { id: 'loans', label: 'Loans & Advances', icon: Landmark },
    ],
  },
  {
    label: 'Finance & Tax',
    items: [
      { id: 'expenses', label: 'Expenses & Savings', icon: Wallet },
      { id: 'tax', label: 'Tax & Deductions', icon: Scale },
      { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
      { id: 'assistant', label: 'Financial Assistant', icon: MessageSquare },
    ],
  },
  {
    label: 'Workspace',
    items: [{ id: 'settings', label: 'Settings & Security', icon: Settings }],
  },
];

const VIEW_LABELS: Record<ViewId, string> = {
  dashboard: 'Dashboard',
  calculator: 'Salary Calculator',
  payslips: 'Salary Slips',
  history: 'Salary History',
  employees: 'Employees',
  attendance: 'Attendance & Leave',
  loans: 'Loans & Advances',
  expenses: 'Expenses & Savings',
  tax: 'Tax & Deductions',
  reports: 'Reports & Analytics',
  assistant: 'Financial Assistant',
  settings: 'Settings & Security',
};

const LOGO_MIGRATION_KEY = 'payledger_logo_migrated_v1';

function loadInitialWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed && Array.isArray(parsed.companies) && parsed.companies.length > 0) {
        if (!localStorage.getItem(LOGO_MIGRATION_KEY)) {
          localStorage.setItem(LOGO_MIGRATION_KEY, '1');
          return {
            ...parsed,
            companies: parsed.companies.map((c) =>
              c.id === parsed.activeCompanyId && !c.logoDataUrl
                ? { ...c, logoDataUrl: DEFAULT_COMPANY_LOGO_URL }
                : c
            ),
          };
        }
        return parsed;
      }
    }
    localStorage.setItem(LOGO_MIGRATION_KEY, '1');
  } catch {
    // ignore corrupt storage
  }
  return createInitialWorkspaceState();
}

function PayLedgerApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [demoMode, setDemoMode] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  });

  const [workspace, setWorkspace] = useState<WorkspaceState>(loadInitialWorkspace);
  const [activeView, setActiveView] = useState<ViewId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [newNotifTitle, setNewNotifTitle] = useState('');
  const [newNotifMessage, setNewNotifMessage] = useState('');
  const [newNotifCategory, setNewNotifCategory] = useState<AppNotification['category']>('payroll');
  const [profileDisplayName, setProfileDisplayName] = useState<string>(() => {
    try {
      return localStorage.getItem(PROFILE_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage quota errors
    }
  }, [isDark]);

  // Persist workspace locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // ignore storage quota errors
    }
  }, [workspace]);

  // Startup Firestore connectivity check & Auth subscription
  useEffect(() => {
    testConnection().catch(() => undefined);
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setDemoMode(false);
        try {
          if (nextUser.emailVerified) {
            await syncUserProfile(nextUser);
            const cloud = await loadCloudRecords(nextUser);
            if (cloud.salaryRecords.length > 0 || cloud.expenses.length > 0) {
              setWorkspace((prev) => {
                const existingSalIds = new Set(prev.salaryHistory.map((r) => r.id));
                const existingExpIds = new Set(prev.expenses.map((e) => e.id));
                return {
                  ...prev,
                  salaryHistory: [
                    ...cloud.salaryRecords.filter((r) => !existingSalIds.has(r.id)),
                    ...prev.salaryHistory,
                  ],
                  expenses: [
                    ...cloud.expenses.filter((e) => !existingExpIds.has(e.id)),
                    ...prev.expenses,
                  ],
                };
              });
            }
          }
        } catch {
          // surface softly via toast without breaking session
        }
      }
    });
    return unsub;
  }, []);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ type, message });
    setTimeout(() => setToast((cur) => (cur?.message === message ? null : cur)), 3600);
  };

  const activeCompany: CompanyProfile = useMemo(
    () => workspace.companies.find((c) => c.id === workspace.activeCompanyId) || workspace.companies[0],
    [workspace.companies, workspace.activeCompanyId]
  );

  const companyEmployees = useMemo(
    () => workspace.employees.filter((e) => e.companyId === activeCompany.id),
    [workspace.employees, activeCompany.id]
  );

  const companySalaryHistory = useMemo(
    () => workspace.salaryHistory.filter((r) => r.companyId === activeCompany.id),
    [workspace.salaryHistory, activeCompany.id]
  );

  const companyAttendance = useMemo(
    () => workspace.attendance.filter((a) => a.companyId === activeCompany.id),
    [workspace.attendance, activeCompany.id]
  );

  const companyLoans = useMemo(
    () => workspace.loans.filter((l) => l.companyId === activeCompany.id),
    [workspace.loans, activeCompany.id]
  );

  const companyExpenses = useMemo(
    () => workspace.expenses.filter((e) => e.companyId === activeCompany.id),
    [workspace.expenses, activeCompany.id]
  );

  const companyGoals = useMemo(
    () => workspace.savingsGoals.filter((g) => g.companyId === activeCompany.id),
    [workspace.savingsGoals, activeCompany.id]
  );

  const calc = useMemo(() => calculateSalary(workspace.calculatorDraft), [workspace.calculatorDraft]);

  const unreadCount = useMemo(
    () => workspace.notifications.filter((n) => !n.read).length,
    [workspace.notifications]
  );

  const addAudit = (action: string, entity: string, summary: string, severity: AuditLogEntry['severity'] = 'info') => {
    const entry: AuditLogEntry = {
      id: generateSafeId('aud'),
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
      actorName: profileDisplayName || user?.displayName || 'Workspace Admin',
      actorRole: workspace.selectedRole,
      action,
      entity,
      summary,
      severity,
    };
    setWorkspace((prev) => ({
      ...prev,
      auditLogs: [entry, ...prev.auditLogs].slice(0, 60),
    }));
    if (user?.emailVerified) {
      appendAuditLogToCloud(user, entry).catch(() => undefined);
    }
  };

  // Handlers
  const handleUpdateDraft = (next: SalaryStructure) => {
    setWorkspace((prev) => ({ ...prev, calculatorDraft: next }));
  };

  const handleSaveSalaryToHistory = (month: string, note: string, currency: CurrencyCode) => {
    const primaryEmp = companyEmployees[0];
    const rec: SalaryRecord = {
      id: generateSafeId('sal'),
      companyId: activeCompany.id,
      employeeId: primaryEmp?.id || 'emp_self',
      employeeName: primaryEmp?.fullName || user?.displayName || 'Primary Earner',
      month,
      paymentDate: `${month}-${String(activeCompany.payrollDay).padStart(2, '0')}`,
      currency,
      basic: workspace.calculatorDraft.basic,
      hra: workspace.calculatorDraft.hra,
      da: workspace.calculatorDraft.da,
      specialAllowance: workspace.calculatorDraft.specialAllowance,
      conveyance: workspace.calculatorDraft.conveyance,
      medical: workspace.calculatorDraft.medical,
      bonus: workspace.calculatorDraft.bonus,
      overtimePay: calc.overtimePay,
      grossSalary: calc.grossSalary,
      pfEmployee: calc.pfEmployee,
      esiEmployee: calc.esiEmployee,
      professionalTax: calc.professionalTax,
      tds: calc.monthlyTds,
      loanEmi: calc.loanEmiDeduction,
      otherDeductions: calc.otherDeductions,
      totalDeductions: calc.totalDeductions,
      netPayable: calc.netPayable,
      workingDays: workspace.calculatorDraft.workingDaysPerMonth,
      paidLeaves: workspace.calculatorDraft.paidLeaves,
      unpaidLeaves: workspace.calculatorDraft.unpaidLeaves,
      overtimeHours: workspace.calculatorDraft.overtimeHours,
      status: 'pending',
      note: note || 'Saved from Salary Calculator',
    };
    setWorkspace((prev) => ({
      ...prev,
      salaryHistory: [rec, ...prev.salaryHistory],
    }));
    if (user?.emailVerified) {
      saveSalaryRecordToCloud(user, rec).catch(() => undefined);
    }
    addAudit('CREATE', 'Salary Record', `Saved ${month} salary record (${currency} ${rec.netPayable} net).`);
    showToast(`Saved ${month} salary record to history.`);
  };

  const handleApprovePayroll = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      salaryHistory: prev.salaryHistory.map((r) => (r.id === id ? { ...r, status: 'paid' } : r)),
    }));
    addAudit('APPROVE', 'Payroll', `Marked salary record ${id} as paid.`);
    showToast('Payroll record marked as paid.');
  };

  const handleDeleteSalaryRecord = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      salaryHistory: prev.salaryHistory.filter((r) => r.id !== id),
    }));
    addAudit('DELETE', 'Salary Record', `Removed salary record ${id}.`, 'warning');
    showToast('Salary record deleted.', 'info');
  };

  const handleSaveSalaryRecord = (rec: SalaryRecord, isNew: boolean) => {
    setWorkspace((prev) => ({
      ...prev,
      salaryHistory: isNew
        ? [rec, ...prev.salaryHistory]
        : prev.salaryHistory.map((r) => (r.id === rec.id ? rec : r)),
    }));
    if (user?.emailVerified) {
      saveSalaryRecordToCloud(user, rec).catch(() => undefined);
    }
    addAudit(isNew ? 'CREATE' : 'UPDATE', 'Salary Record', `${isNew ? 'Added' : 'Updated'} ${rec.month} salary record for ${rec.employeeName}.`);
    showToast(isNew ? `Added ${rec.month} salary record.` : `Updated ${rec.month} salary record.`);
  };

  const handleSaveEmployee = (emp: Employee, isNew: boolean) => {
    setWorkspace((prev) => ({
      ...prev,
      employees: isNew
        ? [...prev.employees, emp]
        : prev.employees.map((e) => (e.id === emp.id ? emp : e)),
    }));
    addAudit(isNew ? 'CREATE' : 'UPDATE', 'Employee', `${isNew ? 'Added' : 'Updated'} employee profile ${emp.fullName} (${emp.employeeCode}).`);
    showToast(isNew ? `Added ${emp.fullName} to ${activeCompany.name}.` : `Updated ${emp.fullName}.`);
  };

  const handleDeleteEmployee = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      employees: prev.employees.filter((e) => e.id !== id),
    }));
    addAudit('DELETE', 'Employee', `Removed employee profile ${id}.`, 'warning');
    showToast('Employee removed from roster.', 'info');
  };

  const handleSaveAttendance = (entry: AttendanceEntry, isNew: boolean) => {
    setWorkspace((prev) => ({
      ...prev,
      attendance: isNew
        ? [entry, ...prev.attendance]
        : prev.attendance.map((a) => (a.id === entry.id ? entry : a)),
    }));
    showToast(isNew ? `Logged attendance for ${entry.employeeName}.` : `Updated attendance for ${entry.employeeName}.`);
  };

  const handleDeleteAttendance = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      attendance: prev.attendance.filter((a) => a.id !== id),
    }));
    showToast('Attendance entry deleted.', 'info');
  };

  const handleSaveLoan = (loan: LoanRecord, isNew: boolean) => {
    setWorkspace((prev) => ({
      ...prev,
      loans: isNew
        ? [loan, ...prev.loans]
        : prev.loans.map((l) => (l.id === loan.id ? loan : l)),
    }));
    addAudit(isNew ? 'CREATE' : 'UPDATE', 'Loan', `${isNew ? 'Created' : 'Updated'} loan schedule: ${loan.title}.`);
    showToast(isNew ? `Added loan schedule "${loan.title}".` : `Updated loan "${loan.title}".`);
  };

  const handleDeleteLoan = (loanId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      loans: prev.loans.filter((l) => l.id !== loanId),
    }));
    addAudit('DELETE', 'Loan', `Removed loan schedule ${loanId}.`, 'warning');
    showToast('Loan schedule deleted.', 'info');
  };

  const handleRecordEmiPayment = (loanId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => {
        if (l.id !== loanId) return l;
        const nextPaid = Math.min(l.tenureMonths, l.paidInstallments + 1);
        return {
          ...l,
          paidInstallments: nextPaid,
          status: nextPaid >= l.tenureMonths ? 'closed' : 'active',
        };
      }),
    }));
    addAudit('UPDATE', 'Loan EMI', `Recorded EMI payment for loan ${loanId}.`);
    showToast('EMI payment recorded and balance updated.');
  };

  const handleSaveExpense = (entry: ExpenseEntry, isNew: boolean) => {
    setWorkspace((prev) => ({
      ...prev,
      expenses: isNew
        ? [entry, ...prev.expenses]
        : prev.expenses.map((e) => (e.id === entry.id ? entry : e)),
    }));
    if (user?.emailVerified) {
      saveExpenseToCloud(user, entry).catch(() => undefined);
    }
    showToast(isNew ? `Added expense "${entry.title}".` : `Updated expense "${entry.title}".`);
  };

  const handleDeleteExpense = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
    if (user?.emailVerified) {
      deleteExpenseFromCloud(user, id).catch(() => undefined);
    }
    showToast('Expense removed.', 'info');
  };

  const handleSaveGoal = (goal: SavingsGoal, isNew: boolean) => {
    setWorkspace((prev) => ({
      ...prev,
      savingsGoals: isNew
        ? [goal, ...prev.savingsGoals]
        : prev.savingsGoals.map((g) => (g.id === goal.id ? goal : g)),
    }));
    showToast(isNew ? `Savings goal "${goal.title}" created.` : `Updated savings goal "${goal.title}".`);
  };

  const handleDeleteGoal = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      savingsGoals: prev.savingsGoals.filter((g) => g.id !== id),
    }));
    showToast('Savings goal deleted.', 'info');
  };

  const handleContributeGoal = (goalId: string, amount: number) => {
    setWorkspace((prev) => ({
      ...prev,
      savingsGoals: prev.savingsGoals.map((g) =>
        g.id === goalId ? { ...g, currentAmount: Math.min(g.targetAmount, g.currentAmount + amount) } : g
      ),
    }));
    showToast('Contribution added to savings goal.');
  };

  const handleUpdateCompany = (next: CompanyProfile) => {
    setWorkspace((prev) => ({
      ...prev,
      companies: prev.companies.map((c) => (c.id === next.id ? next : c)),
    }));
  };

  const handleAddCompany = (company: CompanyProfile) => {
    setWorkspace((prev) => ({
      ...prev,
      companies: [...prev.companies, company],
      activeCompanyId: company.id,
    }));
    addAudit('CREATE', 'Company', `Created company workspace "${company.name}".`);
    showToast(`Switched to new company "${company.name}".`);
  };

  const handleDeleteCompany = (companyId: string) => {
    setWorkspace((prev) => {
      if (prev.companies.length <= 1) return prev;
      const remaining = prev.companies.filter((c) => c.id !== companyId);
      return {
        ...prev,
        companies: remaining,
        activeCompanyId: prev.activeCompanyId === companyId ? remaining[0].id : prev.activeCompanyId,
      };
    });
    addAudit('DELETE', 'Company', `Removed company workspace ${companyId}.`, 'warning');
    showToast('Company profile removed.', 'info');
  };

  const handleUpdateDisplayName = (name: string) => {
    setProfileDisplayName(name);
    try {
      localStorage.setItem(PROFILE_NAME_KEY, name);
    } catch {
      // ignore storage quota errors
    }
    showToast('Profile display name updated.');
  };

  const handleAddNotification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNotifTitle.trim()) return;
    const item: AppNotification = {
      id: generateSafeId('notif'),
      title: newNotifTitle.trim(),
      message: newNotifMessage.trim() || 'Custom reminder scheduled in PayLedger.',
      category: newNotifCategory,
      date: new Date().toISOString().slice(0, 10),
      read: false,
    };
    setWorkspace((prev) => ({
      ...prev,
      notifications: [item, ...prev.notifications],
    }));
    setNewNotifTitle('');
    setNewNotifMessage('');
    showToast('Reminder added to notifications.');
  };

  const handleExportAllData = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'PayLedger_Data_Export.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Workspace JSON export downloaded.');
  };

  const handleResetWorkspace = () => {
    const fresh = createInitialWorkspaceState();
    setWorkspace(fresh);
    localStorage.removeItem(STORAGE_KEY);
    showToast('Workspace reset to default sample data.', 'info');
  };

  const handleSignOut = async () => {
    if (user) {
      await signOut(auth).catch(() => undefined);
    }
    setDemoMode(false);
    setActiveView('dashboard');
  };

  if (!authReady && !demoMode) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] dark:bg-[#0B1120] text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  if (!user && !demoMode) {
    return (
      <AuthScreen
        isDark={isDark}
        onToggleTheme={() => setIsDark((v) => !v)}
        onEnterDemo={() => setDemoMode(true)}
        onSignedIn={() => showToast('Signed in successfully.')}
      />
    );
  }

  const navigate = (view: string) => {
    setActiveView(view as ViewId);
    setMobileMenuOpen(false);
  };

  const displayName = profileDisplayName || user?.displayName || 'Workspace Admin';
  const displayEmail = user?.email || 'Local Workspace';

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-[256px] shrink-0 bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {isSafeImageSrc(activeCompany.logoDataUrl) && (
              <img
                src={activeCompany.logoDataUrl}
                alt={`${activeCompany.name} logo`}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-contain bg-white border border-slate-200 dark:border-slate-700 p-0.5 shrink-0"
              />
            )}
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
              PayLedger
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Multi-Company Switcher */}
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800/80">
          <label htmlFor="company-switcher" className="block text-[11px] font-medium text-slate-400 mb-1">
            Active Company
          </label>
          <select
            id="company-switcher"
            value={activeCompany.id}
            onChange={(e) =>
              setWorkspace((prev) => ({ ...prev, activeCompanyId: e.target.value }))
            }
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            {workspace.companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.currency})
              </option>
            ))}
          </select>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom User Profile & Sign Out */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <img
              src={user?.photoURL || ADMIN_AVATAR_URL}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {displayName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {displayEmail}
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="no-print sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 hidden sm:inline">{activeCompany.name}</span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                {VIEW_LABELS[activeView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline text-xs text-slate-400 mr-2 capitalize">
              {workspace.selectedRole.replace('_', ' ')} view
            </span>
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-teal-700 text-white text-[10px] font-semibold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsDark((v) => !v)}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {activeView === 'dashboard' && (
            <DashboardView
              company={activeCompany}
              employees={companyEmployees}
              salaryHistory={companySalaryHistory}
              expenses={companyExpenses}
              loans={companyLoans}
              savingsGoals={companyGoals}
              calc={calc}
              onboardingDismissed={workspace.onboardingDismissed}
              onDismissOnboarding={() =>
                setWorkspace((prev) => ({ ...prev, onboardingDismissed: true }))
              }
              onNavigate={navigate}
              onApprovePayroll={handleApprovePayroll}
            />
          )}

          {activeView === 'calculator' && (
            <SalaryCalculatorView
              company={activeCompany}
              draft={workspace.calculatorDraft}
              calc={calc}
              onChangeDraft={handleUpdateDraft}
              onSaveToHistory={handleSaveSalaryToHistory}
              onGoToPayslip={() => navigate('payslips')}
            />
          )}

          {activeView === 'payslips' && (
            <PayslipView company={activeCompany} employees={companyEmployees} />
          )}

          {activeView === 'history' && (
            <SalaryHistoryView
              company={activeCompany}
              employees={companyEmployees}
              records={companySalaryHistory}
              onApprove={handleApprovePayroll}
              onDelete={handleDeleteSalaryRecord}
              onSaveRecord={handleSaveSalaryRecord}
            />
          )}

          {activeView === 'employees' && (
            <EmployeesView
              company={activeCompany}
              employees={companyEmployees}
              onSaveEmployee={handleSaveEmployee}
              onDeleteEmployee={handleDeleteEmployee}
              onOpenPayslip={() => navigate('payslips')}
            />
          )}

          {activeView === 'attendance' && (
            <AttendanceView
              company={activeCompany}
              employees={companyEmployees}
              attendance={companyAttendance}
              onSaveAttendance={handleSaveAttendance}
              onDeleteAttendance={handleDeleteAttendance}
            />
          )}

          {activeView === 'loans' && (
            <LoansView
              company={activeCompany}
              employees={companyEmployees}
              loans={companyLoans}
              onSaveLoan={handleSaveLoan}
              onDeleteLoan={handleDeleteLoan}
              onRecordEmiPayment={handleRecordEmiPayment}
            />
          )}

          {activeView === 'expenses' && (
            <ExpensesSavingsView
              company={activeCompany}
              calc={calc}
              expenses={companyExpenses}
              savingsGoals={companyGoals}
              onSaveExpense={handleSaveExpense}
              onDeleteExpense={handleDeleteExpense}
              onSaveGoal={handleSaveGoal}
              onDeleteGoal={handleDeleteGoal}
              onContributeGoal={handleContributeGoal}
            />
          )}

          {activeView === 'tax' && (
            <TaxDeductionsView draft={workspace.calculatorDraft} onChangeDraft={handleUpdateDraft} />
          )}

          {activeView === 'reports' && (
            <ReportsView
              company={activeCompany}
              employees={companyEmployees}
              salaryHistory={companySalaryHistory}
              attendance={companyAttendance}
            />
          )}

          {activeView === 'assistant' && (
            <AssistantView
              company={activeCompany}
              draft={workspace.calculatorDraft}
              calc={calc}
              expenses={companyExpenses}
              loans={companyLoans}
            />
          )}

          {activeView === 'settings' && (
            <SettingsSecurityView
              workspace={workspace}
              activeCompany={activeCompany}
              displayName={displayName}
              userEmail={user?.email || 'Local Workspace'}
              emailVerified={Boolean(user?.emailVerified)}
              isDemoMode={!user}
              auditLogs={workspace.auditLogs}
              loginActivity={workspace.loginActivity}
              onUpdateCompany={handleUpdateCompany}
              onAddCompany={handleAddCompany}
              onDeleteCompany={handleDeleteCompany}
              onUpdateDisplayName={handleUpdateDisplayName}
              onToggleTwoFactor={(enabled) => {
                setWorkspace((prev) => ({ ...prev, twoFactorEnabled: enabled }));
                addAudit('SECURITY', '2FA', enabled ? 'Enabled two-factor authentication preference.' : 'Disabled two-factor authentication preference.');
                showToast(enabled ? '2FA preference enabled.' : '2FA preference disabled.', 'info');
              }}
              onChangeSessionTimeout={(minutes) => {
                setWorkspace((prev) => ({ ...prev, sessionTimeoutMinutes: minutes }));
                showToast(`Session expiry set to ${minutes} minutes.`);
              }}
              onChangeRole={(role: UserRole) => {
                setWorkspace((prev) => ({ ...prev, selectedRole: role }));
                showToast(`Switched preview role to ${role.replace('_', ' ')}.`, 'info');
              }}
              onResetWorkspace={handleResetWorkspace}
              onExportAllData={handleExportAllData}
            />
          )}
        </main>
      </div>

      {/* Notifications Drawer Modal (Editable) */}
      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Notifications & Reminders"
        description="Upcoming payroll dates, tax deadlines, loan installments, and custom reminders."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <form onSubmit={handleAddNotification} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2.5 bg-slate-50/70 dark:bg-slate-900/40">
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Add Custom Reminder</div>
            <input
              type="text"
              required
              value={newNotifTitle}
              onChange={(e) => setNewNotifTitle(e.target.value)}
              placeholder="Reminder title (e.g. File TDS Return)"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newNotifMessage}
                onChange={(e) => setNewNotifMessage(e.target.value)}
                placeholder="Optional note"
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
              <select
                aria-label="Reminder category"
                value={newNotifCategory}
                onChange={(e) => setNewNotifCategory(e.target.value as AppNotification['category'])}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="payroll">Payroll</option>
                <option value="tax">Tax</option>
                <option value="loan">Loan</option>
                <option value="attendance">Attendance</option>
                <option value="security">Security</option>
              </select>
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" variant="primary">
                <Plus className="w-3.5 h-3.5" /> Add Reminder
              </Button>
            </div>
          </form>

          {unreadCount > 0 && (
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  setWorkspace((prev) => ({
                    ...prev,
                    notifications: prev.notifications.map((n) => ({ ...n, read: true })),
                  }))
                }
              >
                Mark all read
              </Button>
            </div>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {workspace.notifications.map((n) => (
              <div key={n.id} className="py-3 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setWorkspace((prev) => ({
                        ...prev,
                        notifications: prev.notifications.map((x) =>
                          x.id === n.id ? { ...x, read: !x.read } : x
                        ),
                      }))
                    }
                    className={`text-left text-xs font-semibold cursor-pointer ${
                      n.read ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {n.title}
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] uppercase tracking-wide text-slate-400">
                      {n.category}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setWorkspace((prev) => ({
                          ...prev,
                          notifications: prev.notifications.filter((x) => x.id !== n.id),
                        }))
                      }
                      aria-label={`Delete notification ${n.title}`}
                      className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {n.message}
                </p>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PayLedgerApp />
    </ErrorBoundary>
  );
}
