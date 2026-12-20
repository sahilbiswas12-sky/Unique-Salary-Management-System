import React, { useState } from 'react';
import { Building2, Download, Plus, Shield, Trash2, Upload, X } from 'lucide-react';
import {
  AuditLogEntry,
  CompanyProfile,
  CurrencyCode,
  IndianState,
  LoginActivityEntry,
  UserRole,
  WorkspaceState,
} from '../types';
import { CURRENCY_CONFIG } from '../utils/payroll';
import { generateSafeId, isSafeImageSrc, sanitizeText } from '../utils/validation';
import {
  Button,
  ConfirmDialog,
  Field,
  inputClassName,
  Modal,
  PageHeader,
  Panel,
  StatusText,
} from '../components/ui';

const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  admin: ['Full payroll administration', 'Edit company & tax settings', 'View all employee records', 'Approve payroll & audit logs'],
  hr_manager: ['Manage employee directory', 'Track attendance & leaves', 'Prepare monthly payslips', 'View department reports'],
  accountant: ['Verify deductions (PF/ESI/PT/TDS)', 'Process payroll & loans', 'Export CSV, Excel & PDF reports', 'Review audit history'],
  employee: ['View personal salary & history', 'Download own PDF payslips', 'Track personal expenses & goals', 'Use financial assistant'],
};

const STATES: IndianState[] = [
  'Maharashtra', 'Karnataka', 'Telangana', 'Tamil Nadu',
  'West Bengal', 'Gujarat', 'Delhi', 'Uttar Pradesh',
];

export function SettingsSecurityView({
  workspace,
  activeCompany,
  displayName,
  userEmail,
  emailVerified,
  isDemoMode,
  auditLogs,
  loginActivity,
  onUpdateCompany,
  onAddCompany,
  onDeleteCompany,
  onUpdateDisplayName,
  onToggleTwoFactor,
  onChangeSessionTimeout,
  onChangeRole,
  onResetWorkspace,
  onExportAllData,
}: {
  workspace: WorkspaceState;
  activeCompany: CompanyProfile;
  displayName: string;
  userEmail: string;
  emailVerified: boolean;
  isDemoMode: boolean;
  auditLogs: AuditLogEntry[];
  loginActivity: LoginActivityEntry[];
  onUpdateCompany: (next: CompanyProfile) => void;
  onAddCompany: (company: CompanyProfile) => void;
  onDeleteCompany: (companyId: string) => void;
  onUpdateDisplayName: (name: string) => void;
  onToggleTwoFactor: (enabled: boolean) => void;
  onChangeSessionTimeout: (minutes: number) => void;
  onChangeRole: (role: UserRole) => void;
  onResetWorkspace: () => void;
  onExportAllData: () => void;
}) {
  const [tab, setTab] = useState<'company' | 'security' | 'privacy' | 'roles'>('company');
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteCompanyConfirm, setShowDeleteCompanyConfirm] = useState(false);
  const [showAddCompany, setShowAddCompany] = useState(false);
  const [twoFaError, setTwoFaError] = useState('');
  const [twoFaCode, setTwoFaCode] = useState('');
  const [showTwoFaSetup, setShowTwoFaSetup] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [newComponent, setNewComponent] = useState('');
  const [draftName, setDraftName] = useState(displayName);

  // New company form state
  const [newCoName, setNewCoName] = useState('');
  const [newCoLegal, setNewCoLegal] = useState('');
  const [newCoTaxId, setNewCoTaxId] = useState('');
  const [newCoCurrency, setNewCoCurrency] = useState<CurrencyCode>('INR');
  const [newCoEmail, setNewCoEmail] = useState('');
  const [newCoCity, setNewCoCity] = useState('Mumbai');
  const [newCoCountry, setNewCoCountry] = useState('India');

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLogoError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setLogoError('Please upload a PNG, JPG, or WebP logo file.');
      return;
    }
    if (file.size > 350 * 1024) {
      setLogoError('Logo image must be under 350 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (isSafeImageSrc(result)) {
        onUpdateCompany({ ...activeCompany, logoDataUrl: result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddCustomComponent = () => {
    const clean = sanitizeText(newComponent, 40).trim();
    if (!clean) return;
    if (activeCompany.customComponents.includes(clean)) {
      setNewComponent('');
      return;
    }
    onUpdateCompany({
      ...activeCompany,
      customComponents: [...activeCompany.customComponents, clean],
    });
    setNewComponent('');
  };

  const handleRemoveCustomComponent = (name: string) => {
    onUpdateCompany({
      ...activeCompany,
      customComponents: activeCompany.customComponents.filter((c) => c !== name),
    });
  };

  const handleCreateCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCoName.trim()) return;
    const company: CompanyProfile = {
      id: generateSafeId('co'),
      name: sanitizeText(newCoName, 80),
      legalName: sanitizeText(newCoLegal || newCoName, 120),
      registrationId: `REG-${Date.now().toString().slice(-6)}`,
      taxId: sanitizeText(newCoTaxId || 'PENDING', 40),
      address: `${sanitizeText(newCoCity, 40)}, ${sanitizeText(newCoCountry, 40)}`,
      city: sanitizeText(newCoCity, 40),
      country: sanitizeText(newCoCountry, 40),
      email: sanitizeText(newCoEmail, 100),
      phone: '',
      currency: newCoCurrency,
      payrollDay: 28,
      defaultWorkingDays: 22,
      pfEnabled: newCoCurrency === 'INR',
      pfCapAtStatutory: false,
      esiEnabled: newCoCurrency === 'INR',
      defaultState: 'Maharashtra',
      customComponents: [],
    };
    onAddCompany(company);
    setNewCoName('');
    setNewCoLegal('');
    setNewCoTaxId('');
    setNewCoEmail('');
    setShowAddCompany(false);
  };

  const handleConfirm2Fa = () => {
    if (!/^\d{6}$/.test(twoFaCode.trim())) {
      setTwoFaError('Enter a 6-digit verification code from your authenticator app.');
      return;
    }
    onToggleTwoFactor(true);
    setShowTwoFaSetup(false);
    setTwoFaCode('');
    setTwoFaError('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Security"
        description="Manage multiple companies, editable salary components, branding, role permissions, login activity, audit logs, and data privacy."
        actions={
          <Button variant="primary" size="sm" onClick={() => setShowAddCompany(true)}>
            <Plus className="w-3.5 h-3.5" /> Add Company
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 w-fit">
        {(
          [
            ['company', 'Company Profile'],
            ['security', 'Security & Audit'],
            ['privacy', 'Profile & Privacy'],
            ['roles', 'Roles & Access'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              tab === key
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'company' && (
        <div className="space-y-5 max-w-4xl">
          <Panel className="p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-4">
                {isSafeImageSrc(activeCompany.logoDataUrl) ? (
                  <img
                    src={activeCompany.logoDataUrl}
                    alt="Company logo preview"
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 object-contain rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-1"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-center font-display font-bold text-xl">
                    {activeCompany.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="space-y-1.5">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Company Logo (Payslips)
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload PNG / JPG</span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoUpload} className="sr-only" />
                    </label>
                    {activeCompany.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => onUpdateCompany({ ...activeCompany, logoDataUrl: undefined })}
                        className="text-xs text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove logo
                      </button>
                    )}
                  </div>
                  {logoError && <p className="text-xs text-rose-600">{logoError}</p>}
                </div>
              </div>

              {workspace.companies.length > 1 && (
                <Button variant="danger" size="sm" onClick={() => setShowDeleteCompanyConfirm(true)}>
                  <Trash2 className="w-3.5 h-3.5" /> Delete Company
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Field label="Display Name" htmlFor="co-name">
                <input id="co-name" type="text" value={activeCompany.name} onChange={(e) => onUpdateCompany({ ...activeCompany, name: e.target.value })} className={inputClassName} />
              </Field>
              <Field label="Legal Entity Name" htmlFor="co-legal">
                <input id="co-legal" type="text" value={activeCompany.legalName} onChange={(e) => onUpdateCompany({ ...activeCompany, legalName: e.target.value })} className={inputClassName} />
              </Field>
              <Field label="Registration / CIN" htmlFor="co-reg">
                <input id="co-reg" type="text" value={activeCompany.registrationId} onChange={(e) => onUpdateCompany({ ...activeCompany, registrationId: e.target.value })} className={`${inputClassName} font-mono`} />
              </Field>
              <Field label="Tax ID / PAN / EIN" htmlFor="co-tax">
                <input id="co-tax" type="text" value={activeCompany.taxId} onChange={(e) => onUpdateCompany({ ...activeCompany, taxId: e.target.value })} className={`${inputClassName} font-mono`} />
              </Field>
              <Field label="Default Currency" htmlFor="co-curr">
                <select
                  id="co-curr"
                  value={activeCompany.currency}
                  onChange={(e) => onUpdateCompany({ ...activeCompany, currency: e.target.value as CurrencyCode })}
                  className={inputClassName}
                >
                  {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((c) => (
                    <option key={c} value={c}>{CURRENCY_CONFIG[c].label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Default State (PT)" htmlFor="co-state">
                <select
                  id="co-state"
                  value={activeCompany.defaultState}
                  onChange={(e) => onUpdateCompany({ ...activeCompany, defaultState: e.target.value as IndianState })}
                  className={inputClassName}
                >
                  {STATES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </Field>
              <Field label="Payroll Email" htmlFor="co-email">
                <input id="co-email" type="email" value={activeCompany.email} onChange={(e) => onUpdateCompany({ ...activeCompany, email: e.target.value })} className={inputClassName} />
              </Field>
              <Field label="Phone" htmlFor="co-phone">
                <input id="co-phone" type="text" value={activeCompany.phone} onChange={(e) => onUpdateCompany({ ...activeCompany, phone: e.target.value })} className={inputClassName} />
              </Field>
              <Field label="Payroll Day of Month" htmlFor="co-day">
                <input id="co-day" type="number" min={1} max={31} value={activeCompany.payrollDay} onChange={(e) => onUpdateCompany({ ...activeCompany, payrollDay: Math.min(31, Math.max(1, Number(e.target.value) || 28)) })} className={`${inputClassName} font-mono`} />
              </Field>
              <Field label="Default Working Days" htmlFor="co-wd">
                <input id="co-wd" type="number" min={1} max={31} value={activeCompany.defaultWorkingDays} onChange={(e) => onUpdateCompany({ ...activeCompany, defaultWorkingDays: Math.min(31, Math.max(1, Number(e.target.value) || 22)) })} className={`${inputClassName} font-mono`} />
              </Field>
              <Field label="City" htmlFor="co-city">
                <input id="co-city" type="text" value={activeCompany.city} onChange={(e) => onUpdateCompany({ ...activeCompany, city: e.target.value })} className={inputClassName} />
              </Field>
              <Field label="Country" htmlFor="co-country">
                <input id="co-country" type="text" value={activeCompany.country} onChange={(e) => onUpdateCompany({ ...activeCompany, country: e.target.value })} className={inputClassName} />
              </Field>
            </div>

            <Field label="Registered Address" htmlFor="co-addr">
              <input id="co-addr" type="text" value={activeCompany.address} onChange={(e) => onUpdateCompany({ ...activeCompany, address: e.target.value })} className={inputClassName} />
            </Field>

            <div className="pt-2 flex flex-wrap gap-6 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeCompany.pfEnabled}
                  onChange={(e) => onUpdateCompany({ ...activeCompany, pfEnabled: e.target.checked })}
                  className="rounded border-slate-300 text-teal-700"
                />
                <span>Provident Fund (PF) enabled</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeCompany.pfCapAtStatutory}
                  onChange={(e) => onUpdateCompany({ ...activeCompany, pfCapAtStatutory: e.target.checked })}
                  className="rounded border-slate-300 text-teal-700"
                />
                <span>Cap PF at statutory ₹15,000 basic</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeCompany.esiEnabled}
                  onChange={(e) => onUpdateCompany({ ...activeCompany, esiEnabled: e.target.checked })}
                  className="rounded border-slate-300 text-teal-700"
                />
                <span>ESI enabled (eligible gross ≤ ₹21,000)</span>
              </label>
            </div>
          </Panel>

          {/* Editable Custom Salary Components */}
          <Panel className="p-6 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Custom Salary Components
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Add or remove custom earning/allowance labels specific to {activeCompany.name}.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {activeCompany.customComponents.map((comp) => (
                <span
                  key={comp}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200"
                >
                  {comp}
                  <button
                    type="button"
                    onClick={() => handleRemoveCustomComponent(comp)}
                    aria-label={`Remove component ${comp}`}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {activeCompany.customComponents.length === 0 && (
                <span className="text-xs text-slate-400">No custom components added yet.</span>
              )}
            </div>
            <div className="flex gap-2 max-w-md">
              <input
                type="text"
                value={newComponent}
                onChange={(e) => setNewComponent(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCustomComponent())}
                placeholder="e.g. Shift Allowance, Meal Card"
                className={inputClassName}
              />
              <Button variant="secondary" onClick={handleAddCustomComponent}>
                Add
              </Button>
            </div>
          </Panel>
        </div>
      )}

      {tab === 'security' && (
        <div className="space-y-5">
          <Panel className="p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Account & Verification</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isDemoMode ? 'Local Workspace (saved privately in browser)' : userEmail} ·{' '}
                  {emailVerified ? 'Email verified' : isDemoMode ? 'Local only' : 'Verification pending'}
                </p>
              </div>
              <Shield className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Two-Factor Authentication (2FA)
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Require a 6-digit authenticator verification preference on sensitive payroll actions.
                </p>
              </div>
              {workspace.twoFactorEnabled ? (
                <Button variant="secondary" size="sm" onClick={() => onToggleTwoFactor(false)}>
                  Disable 2FA
                </Button>
              ) : (
                <Button variant="primary" size="sm" onClick={() => setShowTwoFaSetup(true)}>
                  Enable 2FA
                </Button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Automatic Session Expiry
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sign out inactive sessions automatically to protect payroll records.
                </p>
              </div>
              <select
                aria-label="Session timeout"
                value={workspace.sessionTimeoutMinutes}
                onChange={(e) => onChangeSessionTimeout(Number(e.target.value))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium min-h-[36px]"
              >
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour</option>
                <option value={240}>4 hours</option>
              </select>
            </div>
          </Panel>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel className="overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Login Activity</h3>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {loginActivity.length === 0 ? (
                  <p className="p-6 text-center text-slate-400">No login activity recorded yet.</p>
                ) : (
                  loginActivity.map((log) => (
                    <div key={log.id} className="p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-medium text-slate-900 dark:text-slate-100">{log.device}</div>
                        <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                          {log.location} · {log.method} · {log.timestamp}
                        </div>
                      </div>
                      <StatusText status={log.status} />
                    </div>
                  ))
                )}
              </div>
            </Panel>

            <Panel className="overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Audit Log (Append-Only)</h3>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-[320px] overflow-y-auto">
                {auditLogs.length === 0 ? (
                  <p className="p-6 text-center text-slate-400">No audit entries yet. Actions you perform will be logged here.</p>
                ) : (
                  auditLogs.map((aud) => (
                    <div key={aud.id} className="p-4 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {aud.action} · {aud.entity}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">{aud.timestamp}</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-400">{aud.summary}</p>
                      <div className="text-[11px] text-slate-400">
                        {aud.actorName} ({aud.actorRole.replace('_', ' ')})
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Panel>
          </div>
        </div>
      )}

      {tab === 'privacy' && (
        <Panel className="p-6 space-y-5 max-w-2xl">
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Profile Display Name</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Used on audit logs, greetings, and sidebar profile.</p>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                aria-label="Profile display name"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className={inputClassName}
              />
              <Button
                variant="primary"
                onClick={() => draftName.trim() && onUpdateDisplayName(sanitizeText(draftName, 80))}
              >
                Save Name
              </Button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Export Personal & Payroll Data</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Download a portable JSON copy of your workspace records.</p>
            </div>
            <Button variant="secondary" size="sm" onClick={onExportAllData}>
              <Download className="w-3.5 h-3.5" /> Export JSON
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Privacy Policy & Data Safeguards</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Review how sensitive salary and identity fields are isolated and protected.</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setShowPrivacyModal(true)}>
              View Policy
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-rose-700 dark:text-rose-400">Reset / Delete Workspace Data</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Clear all locally cached data and reset every balance to zero.</p>
            </div>
            <Button variant="danger" size="sm" onClick={() => setShowDeleteConfirm(true)}>
              <Trash2 className="w-3.5 h-3.5" /> Reset Data
            </Button>
          </div>
        </Panel>
      )}

      {tab === 'roles' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(Object.keys(ROLE_PERMISSIONS) as UserRole[]).map((role) => {
            const active = workspace.selectedRole === role;
            return (
              <Panel key={role} className={`p-5 ${active ? 'border-teal-600 dark:border-teal-500' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold capitalize text-slate-900 dark:text-slate-100">
                    {role.replace('_', ' ')}
                  </h3>
                  {active ? (
                    <span className="text-xs font-medium text-teal-700 dark:text-teal-400">Active View</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onChangeRole(role)}
                      className="text-xs font-medium text-slate-500 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                    >
                      Preview Role
                    </button>
                  )}
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                  {ROLE_PERMISSIONS[role].map((perm) => (
                    <li key={perm}>· {perm}</li>
                  ))}
                </ul>
              </Panel>
            );
          })}
        </div>
      )}

      {/* Add Company Modal */}
      <Modal
        open={showAddCompany}
        onClose={() => setShowAddCompany(false)}
        title="Add New Company"
        description="Create a separate payroll workspace with its own currency, employees, and reports."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateCompany} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Company Display Name" htmlFor="new-co-name">
              <input id="new-co-name" type="text" required value={newCoName} onChange={(e) => setNewCoName(e.target.value)} placeholder="Company name" className={inputClassName} />
            </Field>
            <Field label="Legal Entity Name" htmlFor="new-co-legal">
              <input id="new-co-legal" type="text" value={newCoLegal} onChange={(e) => setNewCoLegal(e.target.value)} placeholder="Registered legal name" className={inputClassName} />
            </Field>
            <Field label="Currency" htmlFor="new-co-curr">
              <select id="new-co-curr" value={newCoCurrency} onChange={(e) => setNewCoCurrency(e.target.value as CurrencyCode)} className={inputClassName}>
                {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((c) => (
                  <option key={c} value={c}>{CURRENCY_CONFIG[c].label}</option>
                ))}
              </select>
            </Field>
            <Field label="Tax ID / PAN / EIN" htmlFor="new-co-tax">
              <input id="new-co-tax" type="text" value={newCoTaxId} onChange={(e) => setNewCoTaxId(e.target.value)} className={`${inputClassName} font-mono`} />
            </Field>
            <Field label="Payroll Email" htmlFor="new-co-email">
              <input id="new-co-email" type="email" value={newCoEmail} onChange={(e) => setNewCoEmail(e.target.value)} placeholder="payroll@company.com" className={inputClassName} />
            </Field>
            <Field label="City" htmlFor="new-co-city">
              <input id="new-co-city" type="text" value={newCoCity} onChange={(e) => setNewCoCity(e.target.value)} className={inputClassName} />
            </Field>
          </div>
          <Field label="Country" htmlFor="new-co-country">
            <input id="new-co-country" type="text" value={newCoCountry} onChange={(e) => setNewCoCountry(e.target.value)} className={inputClassName} />
          </Field>
          <div className="pt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowAddCompany(false)}>Cancel</Button>
            <Button type="submit" variant="primary">
              <Building2 className="w-4 h-4" /> Create Company
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={showTwoFaSetup} onClose={() => setShowTwoFaSetup(false)} title="Enable Two-Factor Authentication" maxWidth="max-w-md">
        <div className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Enter a 6-digit verification code from your authenticator app to confirm enabling 2FA preference for sensitive payroll actions.
          </p>
          <Field label="6-Digit Verification Code" htmlFor="twofa-code" error={twoFaError}>
            <input
              id="twofa-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={twoFaCode}
              onChange={(e) => {
                setTwoFaCode(e.target.value.replace(/\D/g, ''));
                setTwoFaError('');
              }}
              placeholder="123456"
              className={`${inputClassName} font-mono tracking-[0.25em] text-center`}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowTwoFaSetup(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleConfirm2Fa}>Confirm & Enable</Button>
          </div>
        </div>
      </Modal>

      <Modal open={showPrivacyModal} onClose={() => setShowPrivacyModal(false)} title="PayLedger Privacy Policy" maxWidth="max-w-lg">
        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <p><strong className="text-slate-900 dark:text-slate-100">Data Minimization:</strong> Bank account numbers are restricted to last-4 masked digits; PAN/UAN strings are masked for payroll display.</p>
          <p><strong className="text-slate-900 dark:text-slate-100">Owner Isolation:</strong> Cloud-synced records in Firestore are scoped per authenticated user ID and enforced with server-side security rules.</p>
          <p><strong className="text-slate-900 dark:text-slate-100">Server-Side AI Proxy:</strong> Assistant requests route exclusively through our server API with non-sensitive aggregated metrics only.</p>
          <p><strong className="text-slate-900 dark:text-slate-100">Audit Integrity:</strong> Payroll adjustments and administrative actions write append-only audit trail entries.</p>
        </div>
      </Modal>

      <ConfirmDialog
        open={showDeleteCompanyConfirm}
        title={`Delete ${activeCompany.name}?`}
        message="This will remove the company profile and switch your workspace to another active company."
        confirmLabel="Delete Company"
        onCancel={() => setShowDeleteCompanyConfirm(false)}
        onConfirm={() => {
          onDeleteCompany(activeCompany.id);
          setShowDeleteCompanyConfirm(false);
        }}
      />

      <ConfirmDialog
        open={showDeleteConfirm}
        title="Reset workspace data?"
        message="This will clear your local browser workspace data and reset all records and amounts back to zero. Cloud-synced records remain safely stored unless removed separately."
        confirmLabel="Reset Workspace"
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={() => {
          onResetWorkspace();
          setShowDeleteConfirm(false);
        }}
      />
    </div>
  );
}
