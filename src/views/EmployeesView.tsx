import React, { useMemo, useState } from 'react';
import { Building2, Download, LayoutGrid, List, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import {
  CompanyProfile,
  Department,
  Employee,
  EmploymentStatus,
  IndianState,
  PaymentFrequency,
  TaxRegime,
  UserRole,
} from '../types';
import { calculateSalary, formatCurrency } from '../utils/payroll';
import { applySalaryCtcPreset, computeOrgChartGroups, CTC_PRESETS, CtcPresetId } from '../utils/enterprise';
import { exportToCsv } from '../utils/exports';
import { DEFAULT_STRUCTURE, PEOPLE_ORG_GRAPHIC_URL } from '../data/seed';
import { generateSafeId, sanitizeText } from '../utils/validation';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  HeroBanner,
  inputClassName,
  Modal,
  Panel,
  StatusText,
} from '../components/ui';

const STATES: IndianState[] = [
  'Maharashtra', 'Karnataka', 'Telangana', 'Tamil Nadu',
  'West Bengal', 'Gujarat', 'Delhi', 'Uttar Pradesh',
];

export function EmployeesView({
  company,
  employees,
  departments = [],
  onSaveEmployee,
  onDeleteEmployee,
  onOpenPayslip,
}: {
  company: CompanyProfile;
  employees: Employee[];
  departments?: Department[];
  onSaveEmployee: (emp: Employee, isNew: boolean) => void;
  onDeleteEmployee: (id: string) => void;
  onOpenPayslip: () => void;
}) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'directory' | 'org'>('directory');
  const [editing, setEditing] = useState<{ emp: Employee; isNew: boolean } | null>(null);
  const [ctcInput, setCtcInput] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const departmentNames = useMemo(
    () => Array.from(new Set([...departments.map((d) => d.name), ...employees.map((e) => e.department)].filter(Boolean))),
    [departments, employees]
  );

  const orgChart = useMemo(
    () => computeOrgChartGroups(departments, employees),
    [departments, employees]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (deptFilter !== 'all' && e.department !== deptFilter) return false;
      if (
        q &&
        !`${e.fullName} ${e.employeeCode} ${e.email} ${e.designation} ${e.department}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [employees, search, deptFilter]);

  const openNew = () => {
    const codePrefix = company.name.slice(0, 2).toUpperCase();
    const nextNum = 101 + employees.length;
    setEditing({
      isNew: true,
      emp: {
        id: generateSafeId('emp'),
        companyId: company.id,
        employeeCode: `${codePrefix}-${nextNum}`,
        fullName: '',
        email: '',
        phone: '',
        department: '',
        designation: '',
        role: 'employee',
        status: 'active',
        joiningDate: new Date().toISOString().slice(0, 10),
        paymentFrequency: 'monthly',
        currency: company.currency,
        bankName: '',
        bankAccountLast4: '',
        panMasked: '',
        uanMasked: '',
        structure: {
          ...DEFAULT_STRUCTURE,
          basic: 0,
          hra: 0,
          specialAllowance: 0,
          da: 0,
          conveyance: 0,
          medical: 0,
          performanceIncentive: 0,
          bonus: 0,
          overtimeHours: 0,
          loanEmiDeduction: 0,
          ptState: company.defaultState,
          esiEnabled: company.esiEnabled,
          pfCapAt15000: company.pfCapAtStatutory,
        },
      },
    });
  };

  const updateStructureNum = (key: keyof Employee['structure'], raw: string) => {
    if (!editing) return;
    setEditing({
      ...editing,
      emp: {
        ...editing.emp,
        structure: { ...editing.emp.structure, [key]: Math.max(0, Number(raw) || 0) },
      },
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const emp = editing.emp;
    if (!emp.fullName.trim() || !emp.email.trim() || !emp.designation.trim()) return;
    const cleanLast4 = emp.bankAccountLast4.replace(/\D/g, '').slice(-4).padStart(4, '0');
    onSaveEmployee(
      {
        ...emp,
        fullName: sanitizeText(emp.fullName, 120),
        email: sanitizeText(emp.email, 200),
        department: sanitizeText(emp.department, 80),
        designation: sanitizeText(emp.designation, 100),
        bankName: sanitizeText(emp.bankName || 'Primary Bank', 60),
        bankAccountLast4: cleanLast4,
        panMasked: sanitizeText(emp.panMasked, 20),
        uanMasked: sanitizeText(emp.uanMasked, 24),
        structure: { ...emp.structure, frequency: emp.paymentFrequency },
      },
      editing.isNew
    );
    setEditing(null);
  };

  const handleExportCsv = () => {
    exportToCsv(
      ['Code', 'Full Name', 'Email', 'Department', 'Designation', 'Role', 'Status', 'Joining Date', 'Bank', 'Account (Masked)', 'Monthly Gross', 'Est. Net'],
      filtered.map((emp) => {
        const calc = calculateSalary(emp.structure);
        return [
          emp.employeeCode,
          emp.fullName,
          emp.email,
          emp.department,
          emp.designation,
          emp.role,
          emp.status,
          emp.joiningDate,
          emp.bankName,
          `XXXX${emp.bankAccountLast4}`,
          calc.grossSalary,
          calc.netPayable,
        ];
      }),
      `${company.name.replace(/\s+/g, '_')}_Employees.csv`
    );
  };

  const applyPresetToEditing = (preset: CtcPresetId) => {
    if (!editing) return;
    const annualCtc = Math.max(0, Number(ctcInput) || 0);
    if (annualCtc <= 0) return;
    setEditing({
      ...editing,
      emp: {
        ...editing.emp,
        structure: applySalaryCtcPreset(editing.emp.structure, annualCtc, preset),
      },
    });
  };

  const totalMonthlyPayroll = useMemo(
    () => employees.reduce((sum, emp) => sum + calculateSalary(emp.structure).grossSalary, 0),
    [employees]
  );

  return (
    <div className="space-y-6">
      <HeroBanner
        imageSrc={PEOPLE_ORG_GRAPHIC_URL}
        imageAlt="Modern corporate organizational architecture"
        kicker={`${company.name} · Workforce Directory`}
        title="Employee Management"
        description={`${employees.length} profile${employees.length === 1 ? '' : 's'} · ${formatCurrency(totalMonthlyPayroll, company.currency)} monthly gross commitment. Manage profiles, org chart reporting, and salary structures.`}
        actions={
          <>
            {employees.length > 0 && (
              <Button variant="secondary" size="sm" onClick={handleExportCsv}>
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={() => { setCtcInput(''); openNew(); }}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Employee</span>
            </Button>
          </>
        }
      />

      <Panel className="overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search employees"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, code, or role..."
                className={`${inputClassName} pl-9`}
              />
            </div>
            <select
              aria-label="Filter by department"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 min-h-[40px]"
            >
              <option value="all">All Departments</option>
              {departmentNames.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-900 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('directory')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'directory'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Directory
            </button>
            <button
              type="button"
              onClick={() => setViewMode('org')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'org'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Org Chart
            </button>
          </div>
        </div>

        {viewMode === 'org' ? (
          employees.length === 0 ? (
            <EmptyState
              illustration="people"
              title="Your org chart is empty"
              description="Add departments and employee profiles to visualize reporting structure, team heads, and monthly payroll per team."
              actionLabel="Add Employee"
              onAction={() => { setCtcInput(''); openNew(); }}
            />
          ) : (
            <div className="p-5 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {orgChart.groups.map((group, idx) => (
                  <div
                    key={group.id}
                    style={{ '--wb-i': idx } as React.CSSProperties}
                    className="wb-stagger wb-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                          <Building2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                          <span>{group.code}{group.costCenter ? ` · ${group.costCenter}` : ''}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                          {group.name}
                        </h3>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10px] text-slate-400">Monthly Gross</div>
                        <div className="text-xs font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                          {formatCurrency(group.monthlyPayroll, company.currency)}
                        </div>
                      </div>
                    </div>

                    {group.head ? (
                      <div className="rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-teal-700 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                            {group.head.fullName.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {group.head.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              Head · {group.head.designation}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => { setCtcInput(''); setEditing({ emp: { ...group.head!, structure: { ...group.head!.structure } }, isNew: false }); }}
                          aria-label={`Edit ${group.head.fullName}`}
                          className="p-1 text-slate-400 hover:text-teal-700 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 italic py-1">No department head assigned</div>
                    )}

                    {group.members.length > 0 && (
                      <div className="pl-3 border-l border-slate-200 dark:border-slate-700 space-y-1.5">
                        {group.members.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-white dark:hover:bg-slate-900 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                                {m.fullName}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {m.designation}
                              </div>
                            </div>
                            <span className="text-[11px] font-mono text-slate-500 shrink-0 tabular-nums">
                              {formatCurrency(calculateSalary(m.structure).grossSalary, m.currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {orgChart.unassigned.length > 0 && (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <Users className="w-4 h-4 text-slate-400" />
                    <span>Unmapped to a formal Department ({orgChart.unassigned.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {orgChart.unassigned.map((emp) => (
                      <div
                        key={emp.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                            {emp.fullName}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {emp.designation}{emp.department ? ` · ${emp.department}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => { setCtcInput(''); setEditing({ emp: { ...emp, structure: { ...emp.structure } }, isNew: false }); }}
                          aria-label={`Edit employee ${emp.fullName}`}
                          className="p-1 text-slate-400 hover:text-teal-700 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        ) : filtered.length === 0 ? (
          <EmptyState
            illustration="people"
            title={employees.length === 0 ? 'No employees added yet' : 'No employees match your filter'}
            description="Add an employee profile to configure salary structures, attendance, and PDF payslips."
            actionLabel="Add Employee"
            onAction={() => { setCtcInput(''); openNew(); }}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 px-5">Employee</th>
                  <th className="py-2.5 px-3">Department · Role</th>
                  <th className="py-2.5 px-3">Joined</th>
                  <th className="py-2.5 px-3 text-right">Monthly Gross</th>
                  <th className="py-2.5 px-3 text-right">Est. Net Pay</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((emp) => {
                  const empCalc = calculateSalary(emp.structure);
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-3">
                          {emp.avatarUrl ? (
                            <img
                              src={emp.avatarUrl}
                              alt={emp.fullName}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center shrink-0">
                              {emp.fullName.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {emp.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              {emp.employeeCode} · {emp.bankName} ••••{emp.bankAccountLast4}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {emp.designation}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {emp.department} · {emp.role.replace('_', ' ')}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {emp.joiningDate}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                        {formatCurrency(empCalc.grossSalary, emp.currency)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                        {formatCurrency(empCalc.netPayable, emp.currency)}
                      </td>
                      <td className="py-3 px-3">
                        <StatusText status={emp.status} />
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={onOpenPayslip}
                            className="text-xs font-medium text-slate-600 hover:text-teal-700 dark:text-slate-300 dark:hover:text-teal-400 cursor-pointer"
                          >
                            Payslip
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing({ emp: { ...emp, structure: { ...emp.structure } }, isNew: false })}
                            aria-label={`Edit employee ${emp.fullName}`}
                            className="p-1 text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteId(emp.id)}
                            aria-label={`Remove employee ${emp.fullName}`}
                            className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.isNew ? 'Add Employee Profile' : `Edit Employee — ${editing?.emp.fullName}`}
        description="Update personal details, role permissions, masked identifiers, and full monthly salary structure."
        maxWidth="max-w-2xl"
      >
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Full Name" htmlFor="emp-name">
                <input id="emp-name" type="text" required value={editing.emp.fullName} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, fullName: e.target.value } })} className={inputClassName} />
              </Field>
              <Field label="Employee ID" htmlFor="emp-code">
                <input id="emp-code" type="text" required value={editing.emp.employeeCode} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, employeeCode: e.target.value } })} className={`${inputClassName} font-mono`} />
              </Field>
              <Field label="Work Email" htmlFor="emp-email">
                <input id="emp-email" type="email" required value={editing.emp.email} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, email: e.target.value } })} className={inputClassName} />
              </Field>
              <Field label="Phone" htmlFor="emp-phone">
                <input id="emp-phone" type="text" value={editing.emp.phone} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, phone: e.target.value } })} className={inputClassName} />
              </Field>
              <Field label="Department" htmlFor="emp-dept">
                <input id="emp-dept" type="text" required value={editing.emp.department} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, department: e.target.value } })} className={inputClassName} />
              </Field>
              <Field label="Designation" htmlFor="emp-desig">
                <input id="emp-desig" type="text" required value={editing.emp.designation} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, designation: e.target.value } })} className={inputClassName} />
              </Field>
              <Field label="Access Role" htmlFor="emp-role">
                <select id="emp-role" value={editing.emp.role} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, role: e.target.value as UserRole } })} className={inputClassName}>
                  <option value="employee">Employee</option>
                  <option value="hr_manager">HR Manager</option>
                  <option value="accountant">Accountant</option>
                  <option value="admin">Administrator</option>
                </select>
              </Field>
              <Field label="Status" htmlFor="emp-status">
                <select id="emp-status" value={editing.emp.status} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, status: e.target.value as EmploymentStatus } })} className={inputClassName}>
                  <option value="active">Active</option>
                  <option value="probation">Probation</option>
                  <option value="on_leave">On Leave</option>
                  <option value="inactive">Inactive</option>
                </select>
              </Field>
              <Field label="Joining Date" htmlFor="emp-join">
                <input id="emp-join" type="date" value={editing.emp.joiningDate} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, joiningDate: e.target.value } })} className={inputClassName} />
              </Field>
              <Field label="Pay Cadence" htmlFor="emp-freq">
                <select id="emp-freq" value={editing.emp.paymentFrequency} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, paymentFrequency: e.target.value as PaymentFrequency } })} className={inputClassName}>
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                  <option value="daily">Daily</option>
                  <option value="hourly">Hourly</option>
                </select>
              </Field>
              <Field label="Bank Name" htmlFor="emp-bank">
                <input id="emp-bank" type="text" value={editing.emp.bankName} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, bankName: e.target.value } })} className={inputClassName} />
              </Field>
              <Field label="Bank Last 4 Digits" htmlFor="emp-last4">
                <input id="emp-last4" type="text" maxLength={4} value={editing.emp.bankAccountLast4} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, bankAccountLast4: e.target.value } })} className={`${inputClassName} font-mono`} />
              </Field>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Salary Structure ({editing.emp.currency})
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    aria-label="Quick-fill annual CTC"
                    value={ctcInput}
                    onChange={(e) => setCtcInput(e.target.value)}
                    placeholder="Annual CTC"
                    className="w-28 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-mono text-slate-900 dark:text-slate-100"
                  />
                  {CTC_PRESETS.slice(0, 3).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPresetToEditing(preset.id)}
                      title={preset.description}
                      className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-teal-600 hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Field label="Basic" htmlFor="es-basic"><input id="es-basic" type="number" min={0} value={editing.emp.structure.basic} onChange={(e) => updateStructureNum('basic', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
                <Field label="HRA" htmlFor="es-hra"><input id="es-hra" type="number" min={0} value={editing.emp.structure.hra} onChange={(e) => updateStructureNum('hra', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
                <Field label="DA" htmlFor="es-da"><input id="es-da" type="number" min={0} value={editing.emp.structure.da} onChange={(e) => updateStructureNum('da', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
                <Field label="Special" htmlFor="es-spec"><input id="es-spec" type="number" min={0} value={editing.emp.structure.specialAllowance} onChange={(e) => updateStructureNum('specialAllowance', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
                <Field label="Conveyance" htmlFor="es-conv"><input id="es-conv" type="number" min={0} value={editing.emp.structure.conveyance} onChange={(e) => updateStructureNum('conveyance', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
                <Field label="Medical" htmlFor="es-med"><input id="es-med" type="number" min={0} value={editing.emp.structure.medical} onChange={(e) => updateStructureNum('medical', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
                <Field label="Incentive" htmlFor="es-inc"><input id="es-inc" type="number" min={0} value={editing.emp.structure.performanceIncentive} onChange={(e) => updateStructureNum('performanceIncentive', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
                <Field label="Bonus" htmlFor="es-bon"><input id="es-bon" type="number" min={0} value={editing.emp.structure.bonus} onChange={(e) => updateStructureNum('bonus', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
                <Field label="Loan EMI" htmlFor="es-emi"><input id="es-emi" type="number" min={0} value={editing.emp.structure.loanEmiDeduction} onChange={(e) => updateStructureNum('loanEmiDeduction', e.target.value)} className={`${inputClassName} font-mono tabular-nums`} /></Field>
                <Field label="Tax Regime" htmlFor="es-reg">
                  <select id="es-reg" value={editing.emp.structure.taxRegime} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, structure: { ...editing.emp.structure, taxRegime: e.target.value as TaxRegime } } })} className={inputClassName}>
                    <option value="new">New</option>
                    <option value="old">Old</option>
                  </select>
                </Field>
                <Field label="PT State" htmlFor="es-pt">
                  <select id="es-pt" value={editing.emp.structure.ptState} onChange={(e) => setEditing({ ...editing, emp: { ...editing.emp, structure: { ...editing.emp.structure, ptState: e.target.value as IndianState } } })} className={inputClassName}>
                    {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" variant="primary">
                {editing.isNew ? 'Add Employee' : 'Save Changes'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={deleteId !== null}
        title="Remove employee profile?"
        message="This will remove the employee from the active roster. Past salary history records are retained for audit integrity."
        confirmLabel="Remove"
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) onDeleteEmployee(deleteId);
          setDeleteId(null);
        }}
      />
    </div>
  );
}
