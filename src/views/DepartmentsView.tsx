import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CompanyProfile,
  Department,
  Employee,
  ReimbursementClaim,
} from '../types';
import { computeDepartmentRollups } from '../utils/company';
import { exportToCsv } from '../utils/exports';
import { formatCurrency } from '../utils/payroll';
import { generateSafeId, sanitizeText } from '../utils/validation';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  HeroBanner,
  Modal,
  Panel,
  ProgressRing,
  StatMetric,
  inputClassName,
} from '../components/ui';
import { PEOPLE_ORG_GRAPHIC_URL } from '../data/seed';

export function DepartmentsView({
  company,
  departments,
  employees,
  reimbursements,
  onSaveDepartment,
  onDeleteDepartment,
}: {
  company: CompanyProfile;
  departments: Department[];
  employees: Employee[];
  reimbursements: ReimbursementClaim[];
  onSaveDepartment: (dept: Department, isEdit: boolean) => void;
  onDeleteDepartment: (id: string) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Department | null>(null);
  const [search, setSearch] = useState('');

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [costCenter, setCostCenter] = useState('');
  const [headEmployeeId, setHeadEmployeeId] = useState('');
  const [annualBudget, setAnnualBudget] = useState('0');
  const [description, setDescription] = useState('');

  const rollups = useMemo(
    () => computeDepartmentRollups({ departments, employees, reimbursements }),
    [departments, employees, reimbursements]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rollups;
    return rollups.filter(
      (r) =>
        r.department.name.toLowerCase().includes(q) ||
        r.department.code.toLowerCase().includes(q) ||
        r.department.costCenter.toLowerCase().includes(q) ||
        r.headName.toLowerCase().includes(q)
    );
  }, [rollups, search]);

  const totals = useMemo(() => {
    const totalBudget = rollups.reduce((s, r) => s + (Number(r.department.annualBudget) || 0), 0);
    const totalCommitted = rollups.reduce((s, r) => s + r.totalCommittedAnnual, 0);
    const totalHeadcount = rollups.reduce((s, r) => s + r.headcount, 0);
    const overBudgetCount = rollups.filter((r) => r.status === 'over_budget').length;
    return { totalBudget, totalCommitted, totalHeadcount, overBudgetCount };
  }, [rollups]);

  const chartData = useMemo(
    () =>
      rollups.map((r) => ({
        name: r.department.code || r.department.name.slice(0, 10),
        Budget: Math.round(r.department.annualBudget || 0),
        Committed: Math.round(r.totalCommittedAnnual),
      })),
    [rollups]
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCode('');
    setCostCenter('');
    setHeadEmployeeId('');
    setAnnualBudget('0');
    setDescription('');
    setModalOpen(true);
  };

  const openEdit = (dept: Department) => {
    setEditing(dept);
    setName(dept.name);
    setCode(dept.code);
    setCostCenter(dept.costCenter);
    setHeadEmployeeId(dept.headEmployeeId);
    setAnnualBudget(String(dept.annualBudget || 0));
    setDescription(dept.description || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(name, 80);
    if (!cleanName) return;
    const dept: Department = {
      id: editing?.id || generateSafeId('dept'),
      companyId: company.id,
      name: cleanName,
      code: sanitizeText(code || cleanName.slice(0, 4).toUpperCase(), 16),
      costCenter: sanitizeText(costCenter, 32),
      headEmployeeId,
      annualBudget: Math.max(0, Number(annualBudget) || 0),
      description: sanitizeText(description, 240),
    };
    onSaveDepartment(dept, Boolean(editing));
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToCsv(
      ['Code', 'Department', 'Cost Center', 'Head', 'Headcount', 'Annual Budget', 'Annualized Payroll', 'Approved Claims', 'Utilization %', 'Status'],
      rollups.map((r) => [
        r.department.code,
        r.department.name,
        r.department.costCenter,
        r.headName,
        r.headcount,
        r.department.annualBudget,
        r.annualizedPayroll,
        r.approvedClaims,
        r.utilizationPercent,
        r.status,
      ]),
      `${company.name.replace(/\s+/g, '_')}_Departments_Budgets.csv`
    );
  };

  const statusMeta = (status: 'healthy' | 'watch' | 'over_budget' | 'unbudgeted') => {
    switch (status) {
      case 'over_budget':
        return { label: 'Over budget', color: 'text-rose-700 dark:text-rose-400', ring: '#DC2626' };
      case 'watch':
        return { label: 'Near limit', color: 'text-amber-700 dark:text-amber-400', ring: '#D97706' };
      case 'unbudgeted':
        return { label: 'No budget set', color: 'text-slate-500 dark:text-slate-400', ring: '#64748B' };
      default:
        return { label: 'On track', color: 'text-emerald-700 dark:text-emerald-400', ring: '#0F766E' };
    }
  };

  return (
    <div className="space-y-6">
      <HeroBanner
        imageSrc={PEOPLE_ORG_GRAPHIC_URL}
        imageAlt="Modern corporate organizational architecture"
        kicker={`${company.name} · Organization Structure`}
        title="Departments & Budgets"
        description="Structure teams, assign department heads and cost centers, and monitor live payroll commitment against annual budgets."
        actions={
          <>
            {rollups.length > 0 && (
              <Button variant="secondary" size="sm" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" /> Export CSV
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus className="w-3.5 h-3.5" /> Add Department
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatMetric
          index={0}
          label="Departments"
          value={String(departments.length)}
          meta={`${totals.totalHeadcount} active members mapped`}
        />
        <StatMetric
          index={1}
          label="Total Annual Budget"
          value={formatCurrency(totals.totalBudget, company.currency)}
          meta="Allocated across cost centers"
        />
        <StatMetric
          index={2}
          label="Committed Annual Spend"
          value={formatCurrency(totals.totalCommitted, company.currency)}
          meta="Payroll × 12 + approved claims"
          tone="positive"
        />
        <StatMetric
          index={3}
          label="Over-Budget Teams"
          value={String(totals.overBudgetCount)}
          meta={totals.overBudgetCount > 0 ? 'Review allocation' : 'All budgets within limit'}
          tone={totals.overBudgetCount > 0 ? 'negative' : 'neutral'}
        />
      </div>

      {rollups.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Panel className="lg:col-span-2 p-5">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Budget vs. Committed Spend
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Annual allocation compared with current annualized payroll and claims.
                </p>
              </div>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    cursor={{ fill: 'rgba(148,163,184,0.12)' }}
                    formatter={(val) => formatCurrency(Number(val) || 0, company.currency)}
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#334155',
                      borderRadius: 8,
                      color: '#F8FAFC',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Budget" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={56} />
                  <Bar dataKey="Committed" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel className="p-5 flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Overall Utilization
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Aggregate annual budget consumed by active staff and claims.
              </p>
            </div>
            <div className="my-6 flex items-center justify-center">
              <ProgressRing
                percent={
                  totals.totalBudget > 0 ? (totals.totalCommitted / totals.totalBudget) * 100 : 0
                }
                size={132}
                stroke={10}
                color={totals.totalCommitted > totals.totalBudget && totals.totalBudget > 0 ? '#DC2626' : '#0F766E'}
              />
            </div>
            <div className="flex items-center justify-between text-xs border-t border-slate-100 dark:border-slate-800 pt-3">
              <span className="text-slate-500 dark:text-slate-400">Remaining Headroom</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {formatCurrency(Math.max(0, totals.totalBudget - totals.totalCommitted), company.currency)}
              </span>
            </div>
          </Panel>
        </div>
      )}

      <Panel>
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Department Directory
          </h2>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name, code, or head..."
            aria-label="Filter departments"
            className="sm:w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            illustration="people"
            title="No departments configured yet"
            description="Create departments with cost centers and annual budgets to track team headcount, payroll commitments, and claims in real time."
            actionLabel="Create First Department"
            onAction={openCreate}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 p-5">
            {filtered.map((r, idx) => {
              const sm = statusMeta(r.status);
              const avgPayrollPerHead = r.headcount > 0 ? Math.round(r.annualizedPayroll / 12 / r.headcount) : 0;
              return (
                <div
                  key={r.department.id}
                  style={{ '--wb-i': idx } as React.CSSProperties}
                  className="wb-stagger wb-card-hover rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-4 hover:border-teal-600/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-slate-400">
                        {r.department.code}
                        {r.department.costCenter ? ` · ${r.department.costCenter}` : ''}
                      </div>
                      <h3 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {r.department.name}
                      </h3>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                        Lead: {r.headName} · {r.headcount} staff
                      </div>
                    </div>
                    <ProgressRing percent={r.utilizationPercent} size={48} stroke={4.5} color={sm.ring} />
                  </div>

                  {r.department.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {r.department.description}
                    </p>
                  )}

                  <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2">
                      <div className="min-w-0">
                        <div className="text-slate-400">Budget</div>
                        <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 break-words">
                          {formatCurrency(r.department.annualBudget, company.currency, { compact: true })}
                        </div>
                      </div>
                      <div className="min-w-0 min-[420px]:text-center">
                        <div className="text-slate-400">Avg / Head</div>
                        <div className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300 break-words">
                          {formatCurrency(avgPayrollPerHead, company.currency, { compact: true })}
                        </div>
                      </div>
                      <div className="min-w-0 min-[420px]:text-right">
                        <div className="text-slate-400">Committed</div>
                        <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 break-words">
                          {formatCurrency(r.totalCommittedAnnual, company.currency, { compact: true })}
                        </div>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="wb-bar-grow h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(0, r.utilizationPercent))}%`,
                          backgroundColor: sm.ring,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className={`text-xs font-medium ${sm.color}`}>{sm.label}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(r.department)}
                        aria-label={`Edit ${r.department.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(r.department)}
                        aria-label={`Delete ${r.department.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Department' : 'Add Department'}
        description="Define department ownership, cost center tracking, and annual budget limits."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Department Name" htmlFor="dept-name">
              <input
                id="dept-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Engineering"
                className={inputClassName}
              />
            </Field>
            <Field label="Code" htmlFor="dept-code">
              <input
                id="dept-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. ENG"
                className={inputClassName}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Cost Center" htmlFor="dept-cc">
              <input
                id="dept-cc"
                value={costCenter}
                onChange={(e) => setCostCenter(e.target.value)}
                placeholder="e.g. CC-101"
                className={inputClassName}
              />
            </Field>
            <Field label={`Annual Budget (${company.currency})`} htmlFor="dept-budget">
              <input
                id="dept-budget"
                type="number"
                min={0}
                value={annualBudget}
                onChange={(e) => setAnnualBudget(e.target.value)}
                className={`${inputClassName} font-mono`}
              />
            </Field>
          </div>
          <Field label="Department Head" htmlFor="dept-head">
            <select
              id="dept-head"
              value={headEmployeeId}
              onChange={(e) => setHeadEmployeeId(e.target.value)}
              className={inputClassName}
            >
              <option value="">Unassigned</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} ({e.employeeCode})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Description" htmlFor="dept-desc">
            <textarea
              id="dept-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Scope of responsibilities and operational objectives..."
              className={inputClassName}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? 'Save Changes' : 'Create Department'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Department"
        message={`Remove "${confirmDelete?.name}" from ${company.name}? Employees assigned to this department will remain active.`}
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) onDeleteDepartment(confirmDelete.id);
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}
