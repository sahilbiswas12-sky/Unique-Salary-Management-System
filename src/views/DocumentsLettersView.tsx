import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, FileCheck2, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import {
  CompanyDocument,
  CompanyProfile,
  DocumentCategory,
  Employee,
  HrLetterType,
} from '../types';
import { formatHrLetterContent } from '../utils/company';
import { downloadHrLetterPdf } from '../utils/exports';
import { calculateSalary, formatCurrency } from '../utils/payroll';
import { generateSafeId, isSafeHttpUrl, isSafeImageSrc, sanitizeText } from '../utils/validation';
import { COMPLIANCE_VAULT_GRAPHIC_URL } from '../data/seed';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  HeroBanner,
  Modal,
  Panel,
  inputClassName,
} from '../components/ui';

const DOC_CATEGORIES: DocumentCategory[] = [
  'Policy',
  'Contract',
  'SOP',
  'Compliance',
  'HR Template',
  'Tax Filing',
];

const LETTER_TYPES: { id: HrLetterType; label: string }[] = [
  { id: 'offer', label: 'Offer Letter' },
  { id: 'appointment', label: 'Appointment Letter' },
  { id: 'increment', label: 'Salary Increment Letter' },
  { id: 'confirmation', label: 'Confirmation Letter' },
  { id: 'experience', label: 'Experience & Relieving' },
];

export function DocumentsLettersView({
  company,
  employees,
  documents,
  displayName,
  onSaveDocument,
  onDeleteDocument,
  onAcknowledgeDocument,
}: {
  company: CompanyProfile;
  employees: Employee[];
  documents: CompanyDocument[];
  displayName: string;
  onSaveDocument: (doc: CompanyDocument, isEdit: boolean) => void;
  onDeleteDocument: (id: string) => void;
  onAcknowledgeDocument: (id: string) => void;
}) {
  const [tab, setTab] = useState<'letters' | 'vault'>('letters');

  // Letter Generator State
  const [letterType, setLetterType] = useState<HrLetterType>('offer');
  const [selectedEmpId, setSelectedEmpId] = useState(employees[0]?.id || '');
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [lastWorkingDate, setLastWorkingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [signatoryName, setSignatoryName] = useState(displayName || 'Authorized Signatory');
  const [signatoryTitle, setSignatoryTitle] = useState('Human Resources');

  // Vault State
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyDocument | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CompanyDocument | null>(null);

  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentCategory>('Policy');
  const [docVersion, setDocVersion] = useState('1.0');
  const [docOwner, setDocOwner] = useState(displayName || 'HR');
  const [docEffective, setDocEffective] = useState(() => new Date().toISOString().slice(0, 10));
  const [docExpiry, setDocExpiry] = useState('');
  const [docLink, setDocLink] = useState('');
  const [docNotes, setDocNotes] = useState('');

  const selectedEmployee = employees.find((e) => e.id === selectedEmpId) || employees[0] || null;
  const empCalc = useMemo(
    () => (selectedEmployee ? calculateSalary(selectedEmployee.structure) : null),
    [selectedEmployee]
  );

  const letterPreview = useMemo(() => {
    if (!selectedEmployee || !empCalc) return null;
    return formatHrLetterContent({
      letterType,
      companyName: company.legalName || company.name,
      employeeName: selectedEmployee.fullName,
      employeeCode: selectedEmployee.employeeCode,
      department: selectedEmployee.department,
      designation: selectedEmployee.designation,
      joiningDate: selectedEmployee.joiningDate,
      effectiveDate,
      lastWorkingDate,
      annualCtcText: formatCurrency(empCalc.annualCtc, selectedEmployee.currency),
      monthlyGrossText: formatCurrency(empCalc.grossSalary, selectedEmployee.currency),
      signatoryName: signatoryName || 'Authorized Signatory',
      signatoryTitle: signatoryTitle || 'Human Resources',
    });
  }, [company, selectedEmployee, empCalc, letterType, effectiveDate, lastWorkingDate, signatoryName, signatoryTitle]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.owner.toLowerCase().includes(q)
      );
    });
  }, [documents, search, categoryFilter]);

  const openCreateDoc = () => {
    setEditing(null);
    setDocTitle('');
    setDocCategory('Policy');
    setDocVersion('1.0');
    setDocOwner(displayName || 'HR');
    setDocEffective(new Date().toISOString().slice(0, 10));
    setDocExpiry('');
    setDocLink('');
    setDocNotes('');
    setModalOpen(true);
  };

  const openEditDoc = (doc: CompanyDocument) => {
    setEditing(doc);
    setDocTitle(doc.title);
    setDocCategory(doc.category);
    setDocVersion(doc.version);
    setDocOwner(doc.owner);
    setDocEffective(doc.effectiveDate);
    setDocExpiry(doc.expiryDate || '');
    setDocLink(doc.linkUrl || '');
    setDocNotes(doc.notes || '');
    setModalOpen(true);
  };

  const handleSaveDoc = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizeText(docTitle, 140);
    if (!cleanTitle) return;
    const item: CompanyDocument = {
      id: editing?.id || generateSafeId('doc'),
      companyId: company.id,
      title: cleanTitle,
      category: docCategory,
      version: sanitizeText(docVersion || '1.0', 20),
      owner: sanitizeText(docOwner || 'Admin', 80),
      effectiveDate: docEffective,
      expiryDate: docExpiry || undefined,
      linkUrl: sanitizeText(docLink, 300) || undefined,
      notes: sanitizeText(docNotes, 240) || undefined,
      acknowledgments: editing?.acknowledgments ?? 0,
    };
    onSaveDocument(item, Boolean(editing));
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <HeroBanner
        imageSrc={COMPLIANCE_VAULT_GRAPHIC_URL}
        imageAlt="Corporate governance and document vault graphic"
        kicker={`${company.name} · Official Correspondence`}
        title="HR Letters & Document Vault"
        description="Generate branded offer, appointment, increment, confirmation, and relieving PDFs, and maintain a versioned company policy repository."
        actions={
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900/65 backdrop-blur-sm rounded-lg border border-white/15 w-full sm:w-fit">
            <button
              type="button"
              onClick={() => setTab('letters')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'letters'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              Letter Generator
            </button>
            <button
              type="button"
              onClick={() => setTab('vault')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'vault'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              Document Vault ({documents.length})
            </button>
          </div>
        }
      />

      {tab === 'letters' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Panel className="lg:col-span-4 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Configure Letter
            </h2>
            <Field label="Letter Type" htmlFor="hrl-type">
              <select
                id="hrl-type"
                value={letterType}
                onChange={(e) => setLetterType(e.target.value as HrLetterType)}
                className={inputClassName}
              >
                {LETTER_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Employee" htmlFor="hrl-emp">
              <select
                id="hrl-emp"
                value={selectedEmployee?.id || ''}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                className={inputClassName}
                disabled={employees.length === 0}
              >
                {employees.length === 0 ? (
                  <option value="">No employees yet</option>
                ) : (
                  employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName} ({e.employeeCode})
                    </option>
                  ))
                )}
              </select>
            </Field>
            <Field label="Issue / Effective Date" htmlFor="hrl-date">
              <input
                id="hrl-date"
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className={inputClassName}
              />
            </Field>
            {letterType === 'experience' && (
              <Field label="Last Working Date" htmlFor="hrl-lwd">
                <input
                  id="hrl-lwd"
                  type="date"
                  value={lastWorkingDate}
                  onChange={(e) => setLastWorkingDate(e.target.value)}
                  className={inputClassName}
                />
              </Field>
            )}
            <Field label="Signatory Name" htmlFor="hrl-sig-name">
              <input
                id="hrl-sig-name"
                value={signatoryName}
                onChange={(e) => setSignatoryName(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field label="Signatory Title" htmlFor="hrl-sig-title">
              <input
                id="hrl-sig-title"
                value={signatoryTitle}
                onChange={(e) => setSignatoryTitle(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button
                variant="secondary"
                disabled={!selectedEmployee || !empCalc}
                onClick={() => window.print()}
              >
                <Printer className="w-4 h-4" /> Print Letter
              </Button>
              <Button
                variant="primary"
                disabled={!selectedEmployee || !empCalc}
                onClick={() => {
                  if (!selectedEmployee || !empCalc) return;
                  downloadHrLetterPdf({
                    company,
                    employee: selectedEmployee,
                    letterType,
                    effectiveDate,
                    lastWorkingDate,
                    annualCtcText: formatCurrency(empCalc.annualCtc, selectedEmployee.currency),
                    monthlyGrossText: formatCurrency(empCalc.grossSalary, selectedEmployee.currency),
                    signatoryName,
                    signatoryTitle,
                  });
                }}
              >
                <Download className="w-4 h-4" /> Download Official PDF
              </Button>
            </div>
          </Panel>

          <Panel className="lg:col-span-8 p-6 sm:p-10 bg-white dark:bg-[#111827] print-only-area">
            {!selectedEmployee || !letterPreview ? (
              <EmptyState
                illustration="docs"
                title="Add an employee to generate letters"
                description="Once employees are registered in your directory, you can preview and download official Offer, Appointment, Increment, Confirmation, and Experience letters."
              />
            ) : (
              <article className="max-w-2xl mx-auto space-y-6">
                <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    {isSafeImageSrc(company.logoDataUrl) && (
                      <img
                        src={company.logoDataUrl}
                        alt={`${company.name} logo`}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-lg object-contain bg-white border border-slate-200 p-1 shrink-0"
                      />
                    )}
                    <div>
                      <div className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                        {company.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {[company.legalName, company.address, company.city].filter(Boolean).join(' · ') || 'Company Profile'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
                    <div>Date: {effectiveDate}</div>
                    <div>Ref: WB/{letterType.toUpperCase()}/{selectedEmployee.employeeCode}</div>
                  </div>
                </div>

                <h3 className="text-base font-semibold text-teal-700 dark:text-teal-400">
                  {letterPreview.subject}
                </h3>

                <div className="space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {letterPreview.paragraphs.map((p, i) => (
                    <p key={i} className="whitespace-pre-line">
                      {p}
                    </p>
                  ))}
                </div>

                <div className="pt-6 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-400">
                  Issued electronically via Wagebook · {company.name}
                </div>
              </article>
            )}
          </Panel>
        </div>
      ) : (
        <Panel>
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search policies, contracts, SOPs..."
                aria-label="Search document vault"
                className="sm:w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
              <select
                aria-label="Filter documents by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | DocumentCategory)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="all">All Categories</option>
                {DOC_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <Button variant="primary" size="sm" onClick={openCreateDoc}>
              <Plus className="w-3.5 h-3.5" /> Add Document
            </Button>
          </div>

          {filteredDocs.length === 0 ? (
            <EmptyState
              illustration="docs"
              title="Document vault is empty"
              description="Store versioned company policies, NDAs, contracts, compliance filings, and SOP references with renewal dates and acknowledgment tracking."
              actionLabel="Add First Document"
              onAction={openCreateDoc}
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredDocs.map((d) => (
                <div
                  key={d.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {d.title}
                      </span>
                      <span className="text-slate-400">· v{d.version}</span>
                      <span className="text-slate-500 dark:text-slate-400">· {d.category}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Owner: {d.owner} · Effective {d.effectiveDate}
                      {d.expiryDate ? ` · Expires ${d.expiryDate}` : ''}
                      {' · '}
                      <span className="font-mono">{d.acknowledgments} acknowledged</span>
                    </div>
                    {d.notes && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{d.notes}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {d.linkUrl && isSafeHttpUrl(d.linkUrl) && (
                      <a
                        href={d.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50"
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onAcknowledgeDocument(d.id)}
                      title="Record acknowledgment"
                      aria-label={`Acknowledge ${d.title}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditDoc(d)}
                      aria-label={`Edit ${d.title}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(d)}
                      aria-label={`Delete ${d.title}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Document' : 'Add Company Document'}
      >
        <form onSubmit={handleSaveDoc} className="space-y-4">
          <Field label="Document Title" htmlFor="doc-title">
            <input
              id="doc-title"
              required
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="e.g. Employee Handbook & Leave Policy"
              className={inputClassName}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Category" htmlFor="doc-cat">
              <select
                id="doc-cat"
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
                className={inputClassName}
              >
                {DOC_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Version" htmlFor="doc-ver">
              <input
                id="doc-ver"
                value={docVersion}
                onChange={(e) => setDocVersion(e.target.value)}
                className={`${inputClassName} font-mono`}
              />
            </Field>
            <Field label="Owner" htmlFor="doc-owner">
              <input
                id="doc-owner"
                value={docOwner}
                onChange={(e) => setDocOwner(e.target.value)}
                className={inputClassName}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Effective Date" htmlFor="doc-eff">
              <input
                id="doc-eff"
                type="date"
                required
                value={docEffective}
                onChange={(e) => setDocEffective(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field label="Review / Expiry Date" htmlFor="doc-exp">
              <input
                id="doc-exp"
                type="date"
                value={docExpiry}
                onChange={(e) => setDocExpiry(e.target.value)}
                className={inputClassName}
              />
            </Field>
          </div>
          <Field label="External HTTPS Link (optional)" htmlFor="doc-url">
            <input
              id="doc-url"
              type="url"
              value={docLink}
              onChange={(e) => setDocLink(e.target.value)}
              placeholder="https://drive.google.com/..."
              className={inputClassName}
            />
          </Field>
          <Field label="Summary Notes" htmlFor="doc-notes">
            <textarea
              id="doc-notes"
              rows={2}
              value={docNotes}
              onChange={(e) => setDocNotes(e.target.value)}
              className={inputClassName}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? 'Save Changes' : 'Save Document'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Document"
        message={`Remove "${confirmDelete?.title}" from the document vault?`}
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) onDeleteDocument(confirmDelete.id);
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}
