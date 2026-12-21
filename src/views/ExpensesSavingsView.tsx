import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  CompanyProfile,
  ExpenseCategory,
  ExpenseEntry,
  SalaryCalculationResult,
  SavingsGoal,
} from '../types';
import { SAVINGS_GRAPHIC_URL } from '../data/seed';
import { formatCurrency } from '../utils/payroll';
import { generateSafeId, sanitizeText } from '../utils/validation';
import {
  Button,
  ConfirmDialog,
  EmptyIllustration,
  Field,
  HeroBanner,
  inputClassName,
  Modal,
  Panel,
  ProgressRing,
  StatMetric,
} from '../components/ui';

const CATEGORIES: ExpenseCategory[] = [
  'Housing & Rent',
  'Food & Dining',
  'Transport',
  'Utilities & Bills',
  'Healthcare',
  'Investments',
  'Education',
  'Lifestyle',
  'Other',
];

const PALETTE = ['#0F766E', '#334155', '#0284C7', '#D97706', '#64748B', '#059669', '#475569', '#0D9488'];

export function ExpensesSavingsView({
  company,
  calc,
  expenses,
  savingsGoals,
  onSaveExpense,
  onDeleteExpense,
  onSaveGoal,
  onDeleteGoal,
  onContributeGoal,
}: {
  company: CompanyProfile;
  calc: SalaryCalculationResult;
  expenses: ExpenseEntry[];
  savingsGoals: SavingsGoal[];
  onSaveExpense: (entry: ExpenseEntry, isNew: boolean) => void;
  onDeleteExpense: (id: string) => void;
  onSaveGoal: (goal: SavingsGoal, isNew: boolean) => void;
  onDeleteGoal: (id: string) => void;
  onContributeGoal: (goalId: string, amount: number) => void;
}) {
  const [catFilter, setCatFilter] = useState<'all' | ExpenseCategory>('all');
  const [editingExp, setEditingExp] = useState<{ entry: ExpenseEntry; isNew: boolean } | null>(null);
  const [deleteExpId, setDeleteExpId] = useState<string | null>(null);

  const [editingGoal, setEditingGoal] = useState<{ goal: SavingsGoal; isNew: boolean } | null>(null);
  const [deleteGoalId, setDeleteGoalId] = useState<string | null>(null);

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const monthlySavings = calc.netPayable - totalExpenses;
  const savingsRate = calc.netPayable > 0 ? Math.round((monthlySavings / calc.netPayable) * 100) : 0;
  const totalSaved = savingsGoals.reduce((s, g) => s + g.currentAmount, 0);
  const totalTarget = savingsGoals.reduce((s, g) => s + g.targetAmount, 0);
  const overallGoalPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
    }
    return Array.from(map.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total);
  }, [expenses]);

  const filtered = catFilter === 'all' ? expenses : expenses.filter((e) => e.category === catFilter);

  const openNewExpense = () => {
    setEditingExp({
      isNew: true,
      entry: {
        id: generateSafeId('exp'),
        companyId: company.id,
        title: '',
        category: 'Food & Dining',
        amount: 0,
        date: new Date().toISOString().slice(0, 10),
        currency: company.currency,
        paymentMethod: 'UPI',
        recurring: false,
        notes: '',
      },
    });
  };

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExp || !editingExp.entry.title.trim() || Number(editingExp.entry.amount) <= 0) return;
    onSaveExpense(
      {
        ...editingExp.entry,
        title: sanitizeText(editingExp.entry.title, 140),
        notes: sanitizeText(editingExp.entry.notes || '', 240),
        amount: Math.max(0, Number(editingExp.entry.amount)),
      },
      editingExp.isNew
    );
    setEditingExp(null);
  };

  const openNewGoal = () => {
    setEditingGoal({
      isNew: true,
      goal: {
        id: generateSafeId('goal'),
        companyId: company.id,
        title: '',
        targetAmount: 0,
        currentAmount: 0,
        monthlyContribution: 0,
        targetDate: new Date().toISOString().slice(0, 10),
        currency: company.currency,
      },
    });
  };

  const handleGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGoal || !editingGoal.goal.title.trim() || Number(editingGoal.goal.targetAmount) <= 0) return;
    onSaveGoal(
      {
        ...editingGoal.goal,
        title: sanitizeText(editingGoal.goal.title, 120),
        targetAmount: Math.max(1, Number(editingGoal.goal.targetAmount)),
        currentAmount: Math.max(0, Number(editingGoal.goal.currentAmount) || 0),
        monthlyContribution: Math.max(0, Number(editingGoal.goal.monthlyContribution) || 0),
      },
      editingGoal.isNew
    );
    setEditingGoal(null);
  };

  return (
    <div className="space-y-6">
      <HeroBanner
        imageSrc={SAVINGS_GRAPHIC_URL}
        imageAlt="Abstract financial growth and savings graphic"
        kicker="Cashflow & Wealth Goals"
        title="Expenses & Savings Tracker"
        description="Edit every monthly expense, balance category allocation against take-home salary, and monitor progress across savings targets."
        meta={
          <>
            <span>{expenses.length} logged expenses</span>
            <span>·</span>
            <span>{savingsGoals.length} active savings goals</span>
            <span>·</span>
            <span>{overallGoalPct}% overall target funded</span>
          </>
        }
        actions={
          <>
            <Button variant="secondary" onClick={openNewGoal}>
              New Savings Goal
            </Button>
            <Button variant="primary" onClick={openNewExpense}>
              <Plus className="w-4 h-4" />
              <span>Add Expense</span>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatMetric index={0} label="Monthly Take-Home" value={formatCurrency(calc.netPayable, company.currency)} />
        <StatMetric index={1} label="Logged Monthly Expenses" value={formatCurrency(totalExpenses, company.currency)} tone="warning" />
        <StatMetric
          index={2}
          label="Net Monthly Savings"
          value={formatCurrency(monthlySavings, company.currency)}
          tone={monthlySavings >= 0 ? 'positive' : 'negative'}
        />
        <StatMetric
          index={3}
          label="Savings Rate"
          value={`${savingsRate}%`}
          meta={savingsRate >= 25 ? 'Above 25% target' : 'Target 25%+ of net'}
          tone={savingsRate >= 25 ? 'positive' : 'neutral'}
        />
      </div>

      {/* Category Bar + Allocation Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-7 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Spending by Category
            </h2>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {formatCurrency(totalExpenses, company.currency)} total
            </span>
          </div>
          {byCategory.length > 0 ? (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byCategory} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => formatCurrency(Number(v), company.currency, { compact: true })}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip formatter={(value: unknown) => formatCurrency(Number(value), company.currency)} />
                  <Bar dataKey="total" radius={[0, 6, 6, 0]} barSize={20}>
                    {byCategory.map((entry, idx) => (
                      <Cell key={entry.name} fill={PALETTE[idx % PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="py-8 flex flex-col items-center justify-center text-center gap-1.5">
              <EmptyIllustration kind="finance" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No expenses logged yet</p>
              <p className="text-xs text-slate-400">Click Add Expense to record monthly spending and view category breakdowns.</p>
            </div>
          )}
        </Panel>

        <Panel className="lg:col-span-5 p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Expense Allocation
          </h2>
          <div className="flex-1 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
            <div className="relative h-[180px] w-[180px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={byCategory.length > 0 ? byCategory : [{ name: 'No Expenses', total: 1 }]}
                    dataKey="total"
                    nameKey="name"
                    innerRadius={54}
                    outerRadius={78}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {(byCategory.length > 0 ? byCategory : [{ name: 'No Expenses', total: 1 }]).map((entry, idx) => (
                      <Cell key={entry.name} fill={byCategory.length > 0 ? PALETTE[idx % PALETTE.length] : '#CBD5E1'} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: unknown) => formatCurrency(Number(value), company.currency)} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {calc.netPayable > 0 ? `${Math.round((totalExpenses / calc.netPayable) * 100)}%` : '0%'}
                </span>
                <span className="text-[10px] text-slate-400">of net pay</span>
              </div>
            </div>
            <div className="flex-1 w-full space-y-2 text-xs">
              {byCategory.slice(0, 5).map((item, idx) => (
                <div key={item.name} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: PALETTE[idx % PALETTE.length] }} />
                    <span className="text-slate-600 dark:text-slate-300 truncate">{item.name}</span>
                  </div>
                  <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200 shrink-0">
                    {totalExpenses > 0 ? `${Math.round((item.total / totalExpenses) * 100)}%` : '0%'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      {/* Savings Goals Grid with Progress Rings */}
      <Panel className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Savings Goals</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {formatCurrency(totalSaved, company.currency)} saved of {formatCurrency(totalTarget, company.currency)} combined target
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={openNewGoal}>
            <Plus className="w-3.5 h-3.5" /> Add Goal
          </Button>
        </div>

        {savingsGoals.length === 0 ? (
          <div className="py-6 flex flex-col items-center justify-center text-center gap-1.5">
            <EmptyIllustration kind="finance" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No savings goals yet</p>
            <p className="text-xs text-slate-400">Create a target to track monthly contributions and progress rings.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {savingsGoals.map((goal) => {
              const pct = Math.min(100, Math.round((goal.currentAmount / Math.max(1, goal.targetAmount)) * 100));
              return (
                <div
                  key={goal.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <ProgressRing percent={pct} size={52} stroke={5} color={pct >= 100 ? '#059669' : '#0F766E'} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {goal.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Target {goal.targetDate}
                      </div>
                      <div className="mt-1 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200">
                        {formatCurrency(goal.currentAmount, goal.currency)}{' '}
                        <span className="text-slate-400">/ {formatCurrency(goal.targetAmount, goal.currency)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onContributeGoal(goal.id, Math.max(1000, goal.monthlyContribution))}
                      className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
                    >
                      + Contribute {formatCurrency(Math.max(1000, goal.monthlyContribution), goal.currency)}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingGoal({ goal: { ...goal }, isNew: false })}
                        aria-label={`Edit goal ${goal.title}`}
                        className="p-1.5 text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteGoalId(goal.id)}
                        aria-label={`Delete goal ${goal.title}`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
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

      {/* Expense Ledger */}
      <Panel className="overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Expense Ledger ({filtered.length})
          </h2>
          <select
            aria-label="Filter expenses by category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'all' | ExpenseCategory)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 min-h-[34px]"
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 px-5">Expense</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Method</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((exp) => (
                <tr key={exp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-5">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{exp.title}</div>
                    {(exp.recurring || exp.notes) && (
                      <div className="text-[11px] text-slate-400">
                        {[exp.recurring ? 'Recurring monthly' : '', exp.notes || ''].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">{exp.category}</td>
                  <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-500">{exp.date}</td>
                  <td className="py-3 px-3 text-xs text-slate-500">{exp.paymentMethod}</td>
                  <td className="py-3 px-3 text-right font-mono text-xs font-medium tabular-nums">
                    {formatCurrency(exp.amount, exp.currency)}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setEditingExp({ entry: { ...exp }, isNew: false })}
                      aria-label={`Edit expense ${exp.title}`}
                      className="p-1.5 text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteExpId(exp.id)}
                      aria-label={`Delete expense ${exp.title}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Add / Edit Expense Modal */}
      <Modal
        open={Boolean(editingExp)}
        onClose={() => setEditingExp(null)}
        title={editingExp?.isNew ? 'Log Monthly Expense' : 'Edit Expense'}
      >
        {editingExp && (
          <form onSubmit={handleExpenseSubmit} className="space-y-4">
            <Field label="Expense Title" htmlFor="exp-title">
              <input
                id="exp-title"
                type="text"
                required
                value={editingExp.entry.title}
                onChange={(e) => setEditingExp({ ...editingExp, entry: { ...editingExp.entry, title: e.target.value } })}
                placeholder="e.g. Broadband Fiber Bill"
                className={inputClassName}
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Category" htmlFor="exp-cat">
                <select
                  id="exp-cat"
                  value={editingExp.entry.category}
                  onChange={(e) => setEditingExp({ ...editingExp, entry: { ...editingExp.entry, category: e.target.value as ExpenseCategory } })}
                  className={inputClassName}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Amount" htmlFor="exp-amt">
                <input
                  id="exp-amt"
                  type="number"
                  min={1}
                  required
                  value={editingExp.entry.amount || ''}
                  onChange={(e) => setEditingExp({ ...editingExp, entry: { ...editingExp.entry, amount: Number(e.target.value) || 0 } })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Date" htmlFor="exp-date">
                <input
                  id="exp-date"
                  type="date"
                  value={editingExp.entry.date}
                  onChange={(e) => setEditingExp({ ...editingExp, entry: { ...editingExp.entry, date: e.target.value } })}
                  className={inputClassName}
                />
              </Field>
              <Field label="Payment Method" htmlFor="exp-method">
                <select
                  id="exp-method"
                  value={editingExp.entry.paymentMethod}
                  onChange={(e) => setEditingExp({ ...editingExp, entry: { ...editingExp.entry, paymentMethod: e.target.value as ExpenseEntry['paymentMethod'] } })}
                  className={inputClassName}
                >
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Credit Card">Credit Card</option>
                  <option value="Cash">Cash</option>
                </select>
              </Field>
            </div>
            <Field label="Notes (optional)" htmlFor="exp-notes">
              <input
                id="exp-notes"
                type="text"
                value={editingExp.entry.notes || ''}
                onChange={(e) => setEditingExp({ ...editingExp, entry: { ...editingExp.entry, notes: e.target.value } })}
                placeholder="Merchant or receipt reference"
                className={inputClassName}
              />
            </Field>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={editingExp.entry.recurring}
                onChange={(e) => setEditingExp({ ...editingExp, entry: { ...editingExp.entry, recurring: e.target.checked } })}
                className="rounded border-slate-300 text-teal-700"
              />
              <span>Recurring monthly expense</span>
            </label>
            <div className="pt-2 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setEditingExp(null)}>Cancel</Button>
              <Button type="submit" variant="primary">{editingExp.isNew ? 'Save Expense' : 'Update Expense'}</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add / Edit Goal Modal */}
      <Modal
        open={Boolean(editingGoal)}
        onClose={() => setEditingGoal(null)}
        title={editingGoal?.isNew ? 'Create Savings Goal' : 'Edit Savings Goal'}
      >
        {editingGoal && (
          <form onSubmit={handleGoalSubmit} className="space-y-4">
            <Field label="Goal Name" htmlFor="goal-title">
              <input
                id="goal-title"
                type="text"
                required
                value={editingGoal.goal.title}
                onChange={(e) => setEditingGoal({ ...editingGoal, goal: { ...editingGoal.goal, title: e.target.value } })}
                placeholder="e.g. Higher Education Fund"
                className={inputClassName}
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Target Amount" htmlFor="goal-target">
                <input
                  id="goal-target"
                  type="number"
                  min={1000}
                  required
                  value={editingGoal.goal.targetAmount}
                  onChange={(e) => setEditingGoal({ ...editingGoal, goal: { ...editingGoal.goal, targetAmount: Number(e.target.value) || 0 } })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Current Saved" htmlFor="goal-current">
                <input
                  id="goal-current"
                  type="number"
                  min={0}
                  value={editingGoal.goal.currentAmount}
                  onChange={(e) => setEditingGoal({ ...editingGoal, goal: { ...editingGoal.goal, currentAmount: Number(e.target.value) || 0 } })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Monthly Contribution" htmlFor="goal-monthly">
                <input
                  id="goal-monthly"
                  type="number"
                  min={0}
                  value={editingGoal.goal.monthlyContribution}
                  onChange={(e) => setEditingGoal({ ...editingGoal, goal: { ...editingGoal.goal, monthlyContribution: Number(e.target.value) || 0 } })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Target Date" htmlFor="goal-date">
                <input
                  id="goal-date"
                  type="date"
                  value={editingGoal.goal.targetDate}
                  onChange={(e) => setEditingGoal({ ...editingGoal, goal: { ...editingGoal.goal, targetDate: e.target.value } })}
                  className={inputClassName}
                />
              </Field>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setEditingGoal(null)}>Cancel</Button>
              <Button type="submit" variant="primary">{editingGoal.isNew ? 'Create Goal' : 'Update Goal'}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteExpId)}
        title="Delete expense?"
        message="This expense entry will be removed from your ledger and category charts."
        confirmLabel="Delete"
        onCancel={() => setDeleteExpId(null)}
        onConfirm={() => {
          if (deleteExpId) onDeleteExpense(deleteExpId);
          setDeleteExpId(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteGoalId)}
        title="Delete savings goal?"
        message="This savings goal and its tracked progress will be removed."
        confirmLabel="Delete"
        onCancel={() => setDeleteGoalId(null)}
        onConfirm={() => {
          if (deleteGoalId) onDeleteGoal(deleteGoalId);
          setDeleteGoalId(null);
        }}
      />
    </div>
  );
}
