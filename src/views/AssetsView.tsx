import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  AssetCategory,
  AssetStatus,
  CompanyAsset,
  CompanyProfile,
  Department,
  Employee,
} from '../types';
import { getAssetSummary, getWarrantyState } from '../utils/company';
import { computeAssetCategoryBreakdown } from '../utils/enterprise';
import { exportToCsv } from '../utils/exports';
import { formatCurrency } from '../utils/payroll';
import { generateSafeId, sanitizeText } from '../utils/validation';
import { ASSETS_HARDWARE_GRAPHIC_URL } from '../data/seed';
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

const ASSET_CATEGORIES: AssetCategory[] = [
  'Laptop',
  'Monitor',
  'Mobile Device',
  'Furniture',
  'Software License',
  'Access Card',
  'Vehicle',
  'Other',
];

export function AssetsView({
  company,
  employees,
  departments,
  assets,
  onSaveAsset,
  onDeleteAsset,
}: {
  company: CompanyProfile;
  employees: Employee[];
  departments: Department[];
  assets: CompanyAsset[];
  onSaveAsset: (asset: CompanyAsset, isEdit: boolean) => void;
  onDeleteAsset: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | AssetStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyAsset | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CompanyAsset | null>(null);

  const [assetTag, setAssetTag] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AssetCategory>('Laptop');
  const [serialNumber, setSerialNumber] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [purchaseValue, setPurchaseValue] = useState('0');
  const [warrantyExpiry, setWarrantyExpiry] = useState('');
  const [assignedEmployeeId, setAssignedEmployeeId] = useState('');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState<AssetStatus>('available');
  const [notes, setNotes] = useState('');

  const summary = useMemo(() => getAssetSummary(assets), [assets]);
  const categoryBreakdown = useMemo(() => computeAssetCategoryBreakdown(assets), [assets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (filterStatus !== 'all' && a.status !== filterStatus) return false;
      if (!q) return true;
      const empName = employees.find((e) => e.id === a.assignedEmployeeId)?.fullName || '';
      return (
        a.name.toLowerCase().includes(q) ||
        a.assetTag.toLowerCase().includes(q) ||
        a.serialNumber.toLowerCase().includes(q) ||
        a.department.toLowerCase().includes(q) ||
        empName.toLowerCase().includes(q)
      );
    });
  }, [assets, filterStatus, search, employees]);

  const openCreate = () => {
    setEditing(null);
    setAssetTag(`AST-${String(assets.length + 1).padStart(3, '0')}`);
    setName('');
    setCategory('Laptop');
    setSerialNumber('');
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setPurchaseValue('0');
    setWarrantyExpiry('');
    setAssignedEmployeeId('');
    setDepartment(departments[0]?.name || '');
    setStatus('available');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (asset: CompanyAsset) => {
    setEditing(asset);
    setAssetTag(asset.assetTag);
    setName(asset.name);
    setCategory(asset.category);
    setSerialNumber(asset.serialNumber);
    setPurchaseDate(asset.purchaseDate);
    setPurchaseValue(String(asset.purchaseValue || 0));
    setWarrantyExpiry(asset.warrantyExpiry);
    setAssignedEmployeeId(asset.assignedEmployeeId);
    setDepartment(asset.department);
    setStatus(asset.status);
    setNotes(asset.notes || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(name, 120);
    if (!cleanName) return;
    const emp = employees.find((x) => x.id === assignedEmployeeId);
    const derivedStatus: AssetStatus =
      status === 'maintenance' || status === 'retired'
        ? status
        : emp
          ? 'assigned'
          : 'available';

    const asset: CompanyAsset = {
      id: editing?.id || generateSafeId('ast'),
      companyId: company.id,
      assetTag: sanitizeText(assetTag || 'AST-001', 40),
      name: cleanName,
      category,
      serialNumber: sanitizeText(serialNumber, 80),
      purchaseDate,
      purchaseValue: Math.max(0, Number(purchaseValue) || 0),
      warrantyExpiry,
      currency: company.currency,
      assignedEmployeeId,
      department: sanitizeText(department || emp?.department || 'General', 80),
      status: derivedStatus,
      notes: sanitizeText(notes, 240),
    };
    onSaveAsset(asset, Boolean(editing));
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToCsv(
      ['Asset Tag', 'Name', 'Category', 'Serial', 'Assigned To', 'Department', 'Purchase Date', 'Value', 'Warranty Expiry', 'Status'],
      filtered.map((a) => [
        a.assetTag,
        a.name,
        a.category,
        a.serialNumber,
        employees.find((e) => e.id === a.assignedEmployeeId)?.fullName || 'Unassigned',
        a.department,
        a.purchaseDate,
        a.purchaseValue,
        a.warrantyExpiry,
        a.status,
      ]),
      `${company.name.replace(/\s+/g, '_')}_Assets_Registry.csv`
    );
  };

  const statusTextClass = (s: AssetStatus) => {
    if (s === 'assigned') return 'text-teal-700 dark:text-teal-400';
    if (s === 'available') return 'text-emerald-700 dark:text-emerald-400';
    if (s === 'maintenance') return 'text-amber-700 dark:text-amber-400';
    return 'text-slate-400';
  };

  return (
    <div className="space-y-6">
      <HeroBanner
        imageSrc={ASSETS_HARDWARE_GRAPHIC_URL}
        imageAlt="Modern corporate hardware and asset inventory graphic"
        kicker={`${company.name} · Hardware & Licenses`}
        title="Assets & Inventory"
        description="Track laptops, devices, licenses, and office equipment assigned across employees and departments, including warranty expiry dates."
        actions={
          <>
            {assets.length > 0 && (
              <Button variant="secondary" size="sm" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" /> Export CSV
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus className="w-3.5 h-3.5" /> Add Asset
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatMetric
          index={0}
          label="Active Asset Book Value"
          value={formatCurrency(summary.totalBookValue, company.currency)}
          meta={`${summary.totalCount} total items registered`}
        />
        <StatMetric
          index={1}
          label="Assigned to Staff"
          value={String(summary.assignedCount)}
          meta="Currently issued equipment"
          tone="positive"
        />
        <StatMetric
          index={2}
          label="Available Stock"
          value={String(summary.availableCount)}
          meta={`${summary.maintenanceCount} in maintenance`}
        />
        <StatMetric
          index={3}
          label="Warranty Alerts"
          value={String(summary.warrantyAttention)}
          meta="Expiring within 45 days or expired"
          tone={summary.warrantyAttention > 0 ? 'warning' : 'neutral'}
        />
      </div>

      {categoryBreakdown.length > 0 && (
        <Panel className="p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Active Book Value by Category
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Excludes retired equipment. Shows aggregate purchase value per category.
            </p>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryBreakdown} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tickFormatter={(v) => formatCurrency(Number(v), company.currency, { compact: true })} tick={{ fontSize: 11, fill: '#64748B' }} width={64} />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.12)' }}
                  formatter={(val: unknown) => formatCurrency(Number(val) || 0, company.currency)}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: 8,
                    color: '#F8FAFC',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="value" name="Book Value" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      )}

      <Panel>
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg w-fit">
            {(['all', 'available', 'assigned', 'maintenance', 'retired'] as const).map((s) => (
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
            placeholder="Search tag, serial, employee..."
            aria-label="Search assets"
            className="lg:w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            illustration="assets"
            title="No company assets tracked yet"
            description="Register laptops, monitors, mobile devices, vehicles, and software licenses to manage assignments and warranty renewals."
            actionLabel="Register First Asset"
            onAction={openCreate}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Tag / Item</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Assigned To</th>
                  <th className="py-3 px-4 text-right">Book Value</th>
                  <th className="py-3 px-4">Warranty</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filtered.map((a) => {
                  const assignee = employees.find((e) => e.id === a.assignedEmployeeId);
                  const wState = getWarrantyState(a.warrantyExpiry);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{a.name}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {a.assetTag}
                          {a.serialNumber ? ` · SN: ${a.serialNumber}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {a.category}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800 dark:text-slate-200">
                          {assignee ? assignee.fullName : 'Unassigned'}
                        </div>
                        <div className="text-[11px] text-slate-400">{a.department || '—'}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatCurrency(a.purchaseValue, a.currency)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {a.warrantyExpiry ? (
                          <div>
                            <div className="font-mono text-slate-700 dark:text-slate-300">
                              {a.warrantyExpiry}
                            </div>
                            <div
                              className={`text-[11px] font-medium ${
                                wState === 'expired'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : wState === 'expiring_soon'
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-slate-400'
                              }`}
                            >
                              {wState === 'expired'
                                ? 'Expired'
                                : wState === 'expiring_soon'
                                  ? 'Expiring soon'
                                  : 'Covered'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`text-xs font-medium capitalize ${statusTextClass(a.status)}`}>
                          {a.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(a)}
                            aria-label={`Edit ${a.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(a)}
                            aria-label={`Delete ${a.name}`}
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Asset' : 'Register Company Asset'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Asset Tag" htmlFor="ast-tag">
              <input
                id="ast-tag"
                required
                value={assetTag}
                onChange={(e) => setAssetTag(e.target.value)}
                className={`${inputClassName} font-mono`}
              />
            </Field>
            <Field label="Category" htmlFor="ast-cat">
              <select
                id="ast-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as AssetCategory)}
                className={inputClassName}
              >
                {ASSET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Asset Name / Model" htmlFor="ast-name">
              <input
                id="ast-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. ThinkPad X1 Carbon Gen 12"
                className={inputClassName}
              />
            </Field>
            <Field label="Serial / License Key" htmlFor="ast-sn">
              <input
                id="ast-sn"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className={`${inputClassName} font-mono`}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={`Value (${company.currency})`} htmlFor="ast-val">
              <input
                id="ast-val"
                type="number"
                min={0}
                value={purchaseValue}
                onChange={(e) => setPurchaseValue(e.target.value)}
                className={`${inputClassName} font-mono`}
              />
            </Field>
            <Field label="Purchase Date" htmlFor="ast-pdate">
              <input
                id="ast-pdate"
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field label="Warranty Expiry" htmlFor="ast-wexp">
              <input
                id="ast-wexp"
                type="date"
                value={warrantyExpiry}
                onChange={(e) => setWarrantyExpiry(e.target.value)}
                className={inputClassName}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Assign Employee" htmlFor="ast-emp">
              <select
                id="ast-emp"
                value={assignedEmployeeId}
                onChange={(e) => {
                  const id = e.target.value;
                  setAssignedEmployeeId(id);
                  const found = employees.find((x) => x.id === id);
                  if (found?.department) setDepartment(found.department);
                  if (id && status === 'available') setStatus('assigned');
                }}
                className={inputClassName}
              >
                <option value="">Unassigned (Pool)</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Department" htmlFor="ast-dept">
              <input
                id="ast-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                list="ast-dept-list"
                className={inputClassName}
              />
              <datalist id="ast-dept-list">
                {departments.map((d) => (
                  <option key={d.id} value={d.name} />
                ))}
              </datalist>
            </Field>
            <Field label="Status" htmlFor="ast-status">
              <select
                id="ast-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as AssetStatus)}
                className={inputClassName}
              >
                <option value="available">Available</option>
                <option value="assigned">Assigned</option>
                <option value="maintenance">Maintenance</option>
                <option value="retired">Retired</option>
              </select>
            </Field>
          </div>
          <Field label="Notes" htmlFor="ast-notes">
            <input
              id="ast-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Condition, accessories, vendor reference..."
              className={inputClassName}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? 'Save Changes' : 'Register Asset'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Remove Asset"
        message={`Delete asset "${confirmDelete?.name}" (${confirmDelete?.assetTag}) from the registry?`}
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) onDeleteAsset(confirmDelete.id);
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}
