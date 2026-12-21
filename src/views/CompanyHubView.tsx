import React, { useMemo, useState } from 'react';
import { CalendarPlus, Check, Download, Pin, Plus, Trash2 } from 'lucide-react';
import {
  CompanyAnnouncement,
  CompanyProfile,
  ComplianceItem,
  ComplianceStatus,
  HolidayEntry,
} from '../types';
import { getComplianceSummary } from '../utils/company';
import { buildStandardIndianComplianceTemplates } from '../utils/enterprise';
import { exportToCsv } from '../utils/exports';
import { formatCurrency } from '../utils/payroll';
import { generateSafeId, sanitizeText } from '../utils/validation';
import { COMPLIANCE_VAULT_GRAPHIC_URL } from '../data/seed';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  HeroBanner,
  Modal,
  Panel,
  StatMetric,
  inputClassName,
} from '../components/ui';

const AUTHORITIES: ComplianceItem['authority'][] = [
  'PF (EPFO)',
  'ESI (ESIC)',
  'Income Tax (TDS)',
  'Professional Tax',
  'GST',
  'ROC / MCA',
  'Internal Audit',
];

export function CompanyHubView({
  company,
  displayName,
  holidays,
  complianceItems,
  announcements,
  onSaveHoliday,
  onDeleteHoliday,
  onSaveCompliance,
  onBulkSaveCompliance,
  onMarkComplianceFiled,
  onDeleteCompliance,
  onSaveAnnouncement,
  onTogglePinAnnouncement,
  onDeleteAnnouncement,
}: {
  company: CompanyProfile;
  displayName: string;
  holidays: HolidayEntry[];
  complianceItems: ComplianceItem[];
  announcements: CompanyAnnouncement[];
  onSaveHoliday: (h: HolidayEntry) => void;
  onDeleteHoliday: (id: string) => void;
  onSaveCompliance: (c: ComplianceItem) => void;
  onBulkSaveCompliance?: (items: ComplianceItem[]) => void;
  onMarkComplianceFiled: (id: string) => void;
  onDeleteCompliance: (id: string) => void;
  onSaveAnnouncement: (a: CompanyAnnouncement) => void;
  onTogglePinAnnouncement: (id: string) => void;
  onDeleteAnnouncement: (id: string) => void;
}) {
  const [tab, setTab] = useState<'compliance' | 'holidays' | 'announcements'>('compliance');
  const [compFilter, setCompFilter] = useState<'all' | 'upcoming' | 'overdue' | 'filed'>('all');
  const [confirmState, setConfirmState] = useState<{
    kind: 'holiday' | 'compliance' | 'announcement';
    id: string;
    label: string;
  } | null>(null);

  // Compliance modal
  const [compModal, setCompModal] = useState(false);
  const [compTitle, setCompTitle] = useState('');
  const [compAuthority, setCompAuthority] = useState<ComplianceItem['authority']>('PF (EPFO)');
  const [compPeriod, setCompPeriod] = useState('');
  const [compDue, setCompDue] = useState(() => new Date().toISOString().slice(0, 10));
  const [compOwner, setCompOwner] = useState(displayName || 'Finance');
  const [compAmount, setCompAmount] = useState('0');
  const [compRef, setCompRef] = useState('');

  // Holiday modal
  const [holModal, setHolModal] = useState(false);
  const [holName, setHolName] = useState('');
  const [holDate, setHolDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [holType, setHolType] = useState<HolidayEntry['type']>('national');
  const [holLocation, setHolLocation] = useState('All Locations');

  // Announcement modal
  const [annModal, setAnnModal] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPriority, setAnnPriority] = useState<CompanyAnnouncement['priority']>('normal');
  const [annAudience, setAnnAudience] = useState('All Employees');
  const [annPinned, setAnnPinned] = useState(false);

  const compSummary = useMemo(() => getComplianceSummary(complianceItems), [complianceItems]);
  const filteredCompliance = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return complianceItems.filter((item) => {
      if (compFilter === 'all') return true;
      const effective: ComplianceStatus =
        item.status === 'filed' ? 'filed' : item.dueDate && item.dueDate < today ? 'overdue' : item.status;
      if (compFilter === 'upcoming') return effective === 'upcoming' || effective === 'in_progress';
      return effective === compFilter;
    });
  }, [complianceItems, compFilter]);

  const handleLoadStatutoryCalendar = () => {
    const templates = buildStandardIndianComplianceTemplates(
      company.id,
      company.currency,
      displayName || 'Finance'
    );
    const itemsToAdd: ComplianceItem[] = templates
      .filter((t) => !complianceItems.some((existing) => existing.title === t.title && existing.period === t.period))
      .map((t) => ({ ...t, id: generateSafeId('cmp') }));
    if (itemsToAdd.length === 0) return;
    if (onBulkSaveCompliance) {
      onBulkSaveCompliance(itemsToAdd);
    } else {
      itemsToAdd.forEach((item) => onSaveCompliance(item));
    }
  };

  const sortedHolidays = useMemo(
    () => [...holidays].sort((a, b) => a.date.localeCompare(b.date)),
    [holidays]
  );
  const sortedAnnouncements = useMemo(
    () =>
      [...announcements].sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.date.localeCompare(a.date);
      }),
    [announcements]
  );

  const handleAddCompliance = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeText(compTitle, 120);
    if (!clean) return;
    onSaveCompliance({
      id: generateSafeId('cmp'),
      companyId: company.id,
      title: clean,
      authority: compAuthority,
      period: sanitizeText(compPeriod, 40),
      dueDate: compDue,
      owner: sanitizeText(compOwner || 'Finance', 60),
      amount: Math.max(0, Number(compAmount) || 0),
      currency: company.currency,
      status: 'upcoming',
      referenceNumber: sanitizeText(compRef, 60) || undefined,
    });
    setCompTitle('');
    setCompPeriod('');
    setCompAmount('0');
    setCompRef('');
    setCompModal(false);
  };

  const handleAddHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeText(holName, 100);
    if (!clean) return;
    onSaveHoliday({
      id: generateSafeId('hol'),
      companyId: company.id,
      name: clean,
      date: holDate,
      type: holType,
      location: sanitizeText(holLocation || 'All Locations', 80),
    });
    setHolName('');
    setHolModal(false);
  };

  const handleAddAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeText(annTitle, 120);
    if (!clean || !annBody.trim()) return;
    onSaveAnnouncement({
      id: generateSafeId('ann'),
      companyId: company.id,
      title: clean,
      body: sanitizeText(annBody, 1200),
      author: displayName || 'Workspace Admin',
      priority: annPriority,
      audience: sanitizeText(annAudience || 'All Employees', 60),
      date: new Date().toISOString().slice(0, 10),
      pinned: annPinned,
    });
    setAnnTitle('');
    setAnnBody('');
    setAnnPinned(false);
    setAnnModal(false);
  };

  const complianceStatusLabel = (item: ComplianceItem) => {
    const today = new Date().toISOString().slice(0, 10);
    const effective: ComplianceStatus =
      item.status === 'filed'
        ? 'filed'
        : item.dueDate && item.dueDate < today
          ? 'overdue'
          : item.status;
    if (effective === 'filed') return { text: 'Filed', cls: 'text-emerald-700 dark:text-emerald-400' };
    if (effective === 'overdue') return { text: 'Overdue', cls: 'text-rose-700 dark:text-rose-400' };
    if (effective === 'in_progress') return { text: 'In progress', cls: 'text-amber-700 dark:text-amber-400' };
    return { text: 'Upcoming', cls: 'text-slate-600 dark:text-slate-400' };
  };

  return (
    <div className="space-y-6">
      <HeroBanner
        imageSrc={COMPLIANCE_VAULT_GRAPHIC_URL}
        imageAlt="Corporate governance and statutory compliance graphic"
        kicker={`${company.name} · Governance Console`}
        title="Company Hub & Compliance"
        description="Manage statutory filing deadlines, the corporate holiday calendar, and internal company announcements from one governance console."
        actions={
          <div className="grid grid-cols-1 min-[420px]:flex min-[420px]:flex-wrap items-center gap-1 p-1 bg-slate-900/65 backdrop-blur-sm rounded-lg border border-white/15 w-full sm:w-fit">
            {(
              [
                { id: 'compliance', label: `Compliance (${complianceItems.length})` },
                { id: 'holidays', label: `Holidays (${holidays.length})` },
                { id: 'announcements', label: `Announcements (${announcements.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap text-center cursor-pointer ${
                  tab === t.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />

      {tab === 'compliance' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatMetric label="Total Filings" value={String(compSummary.total)} meta="Statutory & audit tracker" />
            <StatMetric
              label="Overdue Deadlines"
              value={String(compSummary.overdueCount)}
              meta={compSummary.overdueCount > 0 ? 'Action required' : 'No overdue filings'}
              tone={compSummary.overdueCount > 0 ? 'negative' : 'neutral'}
            />
            <StatMetric
              label="Filed & Completed"
              value={String(compSummary.filedCount)}
              meta={`${compSummary.upcomingCount + compSummary.inProgressCount} pending`}
              tone="positive"
            />
            <StatMetric
              label="Pending Statutory Dues"
              value={formatCurrency(compSummary.totalPendingAmount, company.currency)}
              meta="Across unpaid returns"
              tone="warning"
            />
          </div>

          <Panel>
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Statutory Compliance Calendar
                </h2>
                <div className="flex flex-wrap items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                  {(['all', 'upcoming', 'overdue', 'filed'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setCompFilter(st)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md capitalize cursor-pointer ${
                        compFilter === st
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="secondary" onClick={handleLoadStatutoryCalendar}>
                  <CalendarPlus className="w-3.5 h-3.5" /> Load Statutory Calendar
                </Button>
                {complianceItems.length > 0 && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      exportToCsv(
                        ['Title', 'Authority', 'Period', 'Due Date', 'Owner', 'Amount', 'Status', 'Reference'],
                        complianceItems.map((c) => [
                          c.title,
                          c.authority,
                          c.period,
                          c.dueDate,
                          c.owner,
                          c.amount,
                          c.status,
                          c.referenceNumber || '',
                        ]),
                        `${company.name.replace(/\s+/g, '_')}_Compliance_Calendar.csv`
                      )
                    }
                  >
                    <Download className="w-3.5 h-3.5" /> CSV
                  </Button>
                )}
                <Button size="sm" variant="primary" onClick={() => setCompModal(true)}>
                  <Plus className="w-3.5 h-3.5" /> Add Filing
                </Button>
              </div>
            </div>

            {filteredCompliance.length === 0 ? (
              <EmptyState
                illustration="compliance"
                title={complianceItems.length === 0 ? 'No compliance filings scheduled' : 'No filings match this status'}
                description="Load standard recurring Indian statutory deadlines (TDS, EPF, ESI, PT, GST, Form 24Q) with zero amounts, or schedule a custom filing."
                actionLabel={complianceItems.length === 0 ? 'Load Statutory Calendar' : 'Add Filing'}
                onAction={complianceItems.length === 0 ? handleLoadStatutoryCalendar : () => setCompModal(true)}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4">Filing / Authority</th>
                      <th className="py-3 px-4">Period</th>
                      <th className="py-3 px-4">Due Date</th>
                      <th className="py-3 px-4">Owner</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                    {filteredCompliance.map((c) => {
                      const st = complianceStatusLabel(c);
                      return (
                        <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900 dark:text-slate-100">{c.title}</div>
                            <div className="text-[11px] text-slate-400">
                              {c.authority}
                              {c.referenceNumber ? ` · Ref: ${c.referenceNumber}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{c.period || '—'}</td>
                          <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">{c.dueDate}</td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{c.owner}</td>
                          <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                            {formatCurrency(c.amount, c.currency)}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`font-medium ${st.cls}`}>{st.text}</span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {c.status !== 'filed' && (
                                <button
                                  type="button"
                                  onClick={() => onMarkComplianceFiled(c.id)}
                                  title="Mark as filed"
                                  aria-label={`Mark ${c.title} filed`}
                                  className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setConfirmState({ kind: 'compliance', id: c.id, label: c.title })}
                                aria-label={`Delete ${c.title}`}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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
        </div>
      )}

      {tab === 'holidays' && (
        <Panel>
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Corporate Holiday Calendar
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {holidays.length > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    exportToCsv(
                      ['Date', 'Holiday Name', 'Type', 'Location'],
                      sortedHolidays.map((h) => [h.date, h.name, h.type, h.location]),
                      `${company.name.replace(/\s+/g, '_')}_Holidays.csv`
                    )
                  }
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </Button>
              )}
              <Button size="sm" variant="primary" onClick={() => setHolModal(true)}>
                <Plus className="w-3.5 h-3.5" /> Add Holiday
              </Button>
            </div>
          </div>

          {sortedHolidays.length === 0 ? (
            <EmptyState
              illustration="compliance"
              title="No holidays configured yet"
              description="Publish national, regional, optional, and company-specific holidays so HR and attendance teams stay aligned."
              actionLabel="Add First Holiday"
              onAction={() => setHolModal(true)}
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {sortedHolidays.map((h) => (
                <div
                  key={h.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 w-24 shrink-0">
                      {h.date}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {h.name}
                      </div>
                      <div className="text-[11px] text-slate-400 capitalize">
                        {h.type} holiday · {h.location}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmState({ kind: 'holiday', id: h.id, label: h.name })}
                    aria-label={`Delete ${h.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {tab === 'announcements' && (
        <Panel>
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Internal Announcements Board
            </h2>
            <Button size="sm" variant="primary" onClick={() => setAnnModal(true)}>
              <Plus className="w-3.5 h-3.5" /> Post Update
            </Button>
          </div>

          {sortedAnnouncements.length === 0 ? (
            <EmptyState
              illustration="docs"
              title="No company announcements posted"
              description="Broadcast payroll date notices, policy updates, town halls, and urgent advisories across your organization."
              actionLabel="Post First Announcement"
              onAction={() => setAnnModal(true)}
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {sortedAnnouncements.map((a) => (
                <div key={a.id} className="p-5 space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {a.title}
                        </h3>
                        {a.pinned && (
                          <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                            Pinned
                          </span>
                        )}
                        <span
                          className={`text-[11px] font-medium capitalize ${
                            a.priority === 'urgent'
                              ? 'text-rose-700 dark:text-rose-400'
                              : a.priority === 'important'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-400'
                          }`}
                        >
                          · {a.priority}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {a.author} · {a.date} · Audience: {a.audience}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onTogglePinAnnouncement(a.id)}
                        title={a.pinned ? 'Unpin' : 'Pin announcement'}
                        aria-label={`${a.pinned ? 'Unpin' : 'Pin'} ${a.title}`}
                        className={`p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                          a.pinned ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmState({ kind: 'announcement', id: a.id, label: a.title })}
                        aria-label={`Delete ${a.title}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {a.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* Compliance Modal */}
      <Modal open={compModal} onClose={() => setCompModal(false)} title="Schedule Compliance Filing">
        <form onSubmit={handleAddCompliance} className="space-y-4">
          <Field label="Filing Title" htmlFor="cmp-title">
            <input id="cmp-title" required value={compTitle} onChange={(e) => setCompTitle(e.target.value)} placeholder="e.g. Monthly EPF ECR Deposit" className={inputClassName} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Authority" htmlFor="cmp-auth">
              <select id="cmp-auth" value={compAuthority} onChange={(e) => setCompAuthority(e.target.value as ComplianceItem['authority'])} className={inputClassName}>
                {AUTHORITIES.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </Field>
            <Field label="Period" htmlFor="cmp-period">
              <input id="cmp-period" value={compPeriod} onChange={(e) => setCompPeriod(e.target.value)} placeholder="e.g. Q3 FY26-27" className={inputClassName} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Due Date" htmlFor="cmp-due">
              <input id="cmp-due" type="date" required value={compDue} onChange={(e) => setCompDue(e.target.value)} className={inputClassName} />
            </Field>
            <Field label="Owner" htmlFor="cmp-owner">
              <input id="cmp-owner" value={compOwner} onChange={(e) => setCompOwner(e.target.value)} className={inputClassName} />
            </Field>
            <Field label={`Amount (${company.currency})`} htmlFor="cmp-amt">
              <input id="cmp-amt" type="number" min={0} value={compAmount} onChange={(e) => setCompAmount(e.target.value)} className={`${inputClassName} font-mono`} />
            </Field>
          </div>
          <Field label="Challan / Reference Number" htmlFor="cmp-ref">
            <input id="cmp-ref" value={compRef} onChange={(e) => setCompRef(e.target.value)} className={`${inputClassName} font-mono`} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCompModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Filing</Button>
          </div>
        </form>
      </Modal>

      {/* Holiday Modal */}
      <Modal open={holModal} onClose={() => setHolModal(false)} title="Add Company Holiday">
        <form onSubmit={handleAddHoliday} className="space-y-4">
          <Field label="Holiday Name" htmlFor="hol-name">
            <input id="hol-name" required value={holName} onChange={(e) => setHolName(e.target.value)} placeholder="e.g. Republic Day" className={inputClassName} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Date" htmlFor="hol-date">
              <input id="hol-date" type="date" required value={holDate} onChange={(e) => setHolDate(e.target.value)} className={inputClassName} />
            </Field>
            <Field label="Type" htmlFor="hol-type">
              <select id="hol-type" value={holType} onChange={(e) => setHolType(e.target.value as HolidayEntry['type'])} className={inputClassName}>
                <option value="national">National</option>
                <option value="regional">Regional</option>
                <option value="optional">Optional</option>
                <option value="company">Company</option>
              </select>
            </Field>
          </div>
          <Field label="Applicable Location" htmlFor="hol-loc">
            <input id="hol-loc" value={holLocation} onChange={(e) => setHolLocation(e.target.value)} className={inputClassName} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setHolModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Add Holiday</Button>
          </div>
        </form>
      </Modal>

      {/* Announcement Modal */}
      <Modal open={annModal} onClose={() => setAnnModal(false)} title="Post Company Announcement">
        <form onSubmit={handleAddAnnouncement} className="space-y-4">
          <Field label="Headline" htmlFor="ann-title">
            <input id="ann-title" required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="e.g. Updated Payroll Cutoff Date" className={inputClassName} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Priority" htmlFor="ann-pri">
              <select id="ann-pri" value={annPriority} onChange={(e) => setAnnPriority(e.target.value as CompanyAnnouncement['priority'])} className={inputClassName}>
                <option value="normal">Normal</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
            </Field>
            <Field label="Audience" htmlFor="ann-aud">
              <input id="ann-aud" value={annAudience} onChange={(e) => setAnnAudience(e.target.value)} className={inputClassName} />
            </Field>
          </div>
          <Field label="Message" htmlFor="ann-body">
            <textarea id="ann-body" required rows={4} value={annBody} onChange={(e) => setAnnBody(e.target.value)} placeholder="Share clear details, dates, and next steps..." className={inputClassName} />
          </Field>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={annPinned} onChange={(e) => setAnnPinned(e.target.checked)} className="rounded border-slate-300 text-teal-700 focus:ring-teal-600" />
            Pin to top of announcements board
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAnnModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Publish Announcement</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title="Confirm Removal"
        message={`Delete "${confirmState?.label}"?`}
        confirmLabel="Delete"
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          if (confirmState) {
            if (confirmState.kind === 'holiday') onDeleteHoliday(confirmState.id);
            else if (confirmState.kind === 'compliance') onDeleteCompliance(confirmState.id);
            else onDeleteAnnouncement(confirmState.id);
          }
          setConfirmState(null);
        }}
      />
    </div>
  );
}
