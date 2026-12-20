import React, { useMemo, useState } from 'react';
import { Check, Download, ExternalLink, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CompanyProfile,
  Department,
  Employee,
  ReimbursementCategory,
  ReimbursementClaim,
  ReimbursementStatus,
} from '../types';
import { exportToCsv } from '../utils/exports';
import { formatCurrency } from '../utils/payroll';
import { generateSafeId, isSafeHttpUrl, sanitizeText } from '../utils/validation';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Panel,
  StatMetric,
  StatusText,
  inputClassName,
} from '../components/ui';

const CATEGORIES: ReimbursementCategory[] = [
  'Travel',
  'Meals & Hosting',
  'Equipment & Software',
  'Training',
  'Remote & Internet',
  'Medical',
  'Other',
];

export function ReimbursementsView({
  company,
  employees,
  departments,
  claims,
  onSaveClaim,
  onUpdateStatus,
  onDeleteClaim,
}: {
  company: CompanyProfile;
  employees: Employee[];
  departments: Department[];
  claims: ReimbursementClaim[];
  onSaveClaim: (claim: ReimbursementClaim, isEdit: boolean) => void;
  onUpdateStatus: (id: string, status: ReimbursementStatus, note?: string) => void;
  onDeleteClaim: (id: string) => void;
}) {
  const [filterStatus, setFilterStatus] = useState<'all' | ReimbursementStatus>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ReimbursementClaim | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ReimbursementClaim | null>(null);

  const [employeeId, setEmployeeId] = useState('');
  const [department, setDepartment] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ReimbursementCategory>('Travel');
  const [amount, setAmount] = useState('0');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receiptRef, setReceiptRef] = useState('');
  const [billable, setBillable] = useState(false);
  const [reviewerNote, setReviewerNote] = useState('');

  const summary = useMemo(() => {
    const pending = claims.filter((c) => c.status === 'submitted').reduce((s, c) => s + c.amount, 0);
    const approved = claims.filter((c) => c.status === 'approved').reduce((s, c) => s + c.amount, 0);
    const reimbursed = claims.filter((c) => c.status === 'reimbursed').reduce((s, c) => s + c.amount, 0);
    const rejectedCount = claims.filter((c) => c.status === 'rejected').length;
    return {
      pending,
      pendingCount: claims.filter((c) => c.status === 'submitted').length,
      approved,
      approvedCount: claims.filter((c) => c.status === 'approved').length,
      reimbursed,
      rejectedCount,
    };
  }, [claims]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return claims.filter((c) => {
      if (filterStatus !== 'all' && c.status !== filterStatus) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.employeeName.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [claims, filterStatus, search]);

  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of claims) {
      if (c.status === 'rejected') continue;
      map.set(c.category, (map.get(c.category) || 0) + c.amount);
    }
    return Array.from(map.entries()).map(([name, total]) => ({ name, total }));
  }, [claims]);

  const openCreate = () => {
    setEditing(null);
    const firstEmp = employees[0];
    setEmployeeId(firstEmp?.id || '');
    setDepartment(firstEmp?.department || departments[0]?.name || '');
    setTitle('');
    setCategory('Travel');
    setAmount('0');
    setDate(new Date().toISOString().slice(0, 10));
    setReceiptRef('');
    setBillable(false);
    setReviewerNote('');
    setModalOpen(true);
  };

  const openEdit = (claim: ReimbursementClaim) => {
    setEditing(claim);
    setEmployeeId(claim.employeeId);
    setDepartment(claim.department);
    setTitle(claim.title);
    setCategory(claim.category);
    setAmount(String(claim.amount));
    setDate(claim.date);
    setReceiptRef(claim.receiptRef || '');
    setBillable(claim.billable);
    setReviewerNote(claim.reviewerNote || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizeText(title, 140);
    if (!cleanTitle) return;
    const emp = employees.find((x) => x.id === employeeId);
    const claim: ReimbursementClaim = {
      id: editing?.id || generateSafeId('clm'),
      companyId: company.id,
      employeeId: emp?.id || employeeId || 'general',
      employeeName: emp?.fullName || 'General Claim',
      department: sanitizeText(department || emp?.department || 'General', 80),
      title: cleanTitle,
      category,
      amount: Math.max(0, Number(amount) || 0),
      date,
      currency: company.currency,
      receiptRef: sanitizeText(receiptRef, 300),
      billable,
      status: editing?.status || 'submitted',
      reviewerNote: sanitizeText(reviewerNote, 240),
    };
    onSaveClaim(claim, Boolean(editing));
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToCsv(
      ['Date', 'Employee', 'Department', 'Title', 'Category', 'Amount', 'Billable', 'Status', 'Receipt Ref'],
      filtered.map((c) => [
        c.date,
        c.employeeName,
        c.department,
        c.title,
        c.category,
        c.amount,
        c.billable ? 'Yes' : 'No',
        c.status,
        c.receiptRef || '',
      ]),
      `${company.name.replace(/\s+/g, '_')}_Reimbursements.csv`
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reimbursements & Claims"
        description="Approve employee travel, client, training, and remote-work expense claims. Approved claims flow directly into the Payroll Run Center."
        actions={
          <>
            {claims.length > 0 && (
              <Button variant="secondary" size="sm" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" /> Export CSV
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus className="w-3.5 h-3.5" /> Submit Claim
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatMetric
          label="Pending Approval"
          value={formatCurrency(summary.pending, company.currency)}
          meta={`${summary.pendingCount} claims awaiting review`}
          tone={summary.pendingCount > 0 ? 'warning' : 'neutral'}
        />
        <StatMetric
          label="Approved (Ready for Payroll)"
          value={formatCurrency(summary.approved, company.currency)}
          meta={`${summary.approvedCount} queued for payout`}
          tone="positive"
        />
        <StatMetric
          label="Reimbursed Total"
          value={formatCurrency(summary.reimbursed, company.currency)}
          meta="Paid out to employees"
        />
        <StatMetric
          label="Rejected Claims"
          value={String(summary.rejectedCount)}
          meta="Closed without payout"
        />
      </div>

      {categoryData.length > 0 && (
        <Panel className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Claims by Category
          </h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.12)' }}
                  formatter={(v) => formatCurrency(Number(v) || 0, company.currency)}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: 8,
                    color: '#F8FAFC',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="total" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      )}

      <Panel>
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg w-fit">
            {(['all', 'submitted', 'approved', 'reimbursed', 'rejected'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors capitalize whitespace-nowrap cursor-pointer ${
                  filterStatus === s
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search claims, staff, category..."
            aria-label="Search reimbursements"
            className="lg:w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No expense claims logged"
            description="Submit employee reimbursements for travel, equipment, training, or client meals to review, approve, and include in payroll."
            actionLabel="Submit First Claim"
            onAction={openCreate}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Claim</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {c.date}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{c.title}</div>
                      <div className="text-[11px] text-slate-400">
                        {c.billable ? 'Client billable' : 'Internal expense'}
                        {c.receiptRef && isSafeHttpUrl(c.receiptRef) && (
                          <>
                            {' · '}
                            <a
                              href={c.receiptRef}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-teal-700 dark:text-teal-400 hover:underline"
                            >
                              Receipt <ExternalLink className="w-3 h-3" />
                            </a>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800 dark:text-slate-200">{c.employeeName}</div>
                      <div className="text-[11px] text-slate-400">{c.department}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {c.category}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatCurrency(c.amount, c.currency)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={c.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {c.status === 'submitted' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(c.id, 'approved')}
                              title="Approve claim"
                              aria-label={`Approve ${c.title}`}
                              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(c.id, 'rejected')}
                              title="Reject claim"
                              aria-label={`Reject ${c.title}`}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          aria-label={`Edit ${c.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(c)}
                          aria-label={`Delete ${c.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Reimbursement Claim' : 'Submit Reimbursement Claim'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Claim Title" htmlFor="clm-title">
            <input
              id="clm-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Client Site Visit Flight"
              className={inputClassName}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Employee" htmlFor="clm-emp">
              <select
                id="clm-emp"
                value={employeeId}
                onChange={(e) => {
                  setEmployeeId(e.target.value);
                  const found = employees.find((x) => x.id === e.target.value);
                  if (found?.department) setDepartment(found.department);
                }}
                className={inputClassName}
              >
                <option value="">General / Company Claim</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} ({e.employeeCode})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Department" htmlFor="clm-dept">
              <input
                id="clm-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                list="clm-dept-list"
                placeholder="e.g. Sales"
                className={inputClassName}
              />
              <datalist id="clm-dept-list">
                {departments.map((d) => (
                  <option key={d.id} value={d.name} />
                ))}
              </datalist>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Category" htmlFor="clm-cat">
              <select
                id="clm-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ReimbursementCategory)}
                className={inputClassName}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </Field>
            <Field label={`Amount (${company.currency})`} htmlFor="clm-amt">
              <input
                id="clm-amt"
                type="number"
                min={0}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`${inputClassName} font-mono`}
              />
            </Field>
            <Field label="Expense Date" htmlFor="clm-date">
              <input
                id="clm-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClassName}
              />
            </Field>
          </div>
          <Field label="Receipt Reference or HTTPS Link" htmlFor="clm-receipt">
            <input
              id="clm-receipt"
              value={receiptRef}
              onChange={(e) => setReceiptRef(e.target.value)}
              placeholder="Invoice # or https://..."
              className={inputClassName}
            />
          </Field>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={billable}
              onChange={(e) => setBillable(e.target.checked)}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            Billable to client project
          </label>
          <Field label="Reviewer Note" htmlFor="clm-note">
            <input
              id="clm-note"
              value={reviewerNote}
              onChange={(e) => setReviewerNote(e.target.value)}
              placeholder="Optional approval or policy note"
              className={inputClassName}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? 'Save Changes' : 'Submit Claim'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Reimbursement Claim"
        message={`Delete claim "${confirmDelete?.title}"?`}
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) onDeleteClaim(confirmDelete.id);
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}
