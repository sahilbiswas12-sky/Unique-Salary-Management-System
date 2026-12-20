import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AttendanceEntry, CompanyProfile, Employee } from '../types';
import { calculateSalary, formatCurrency } from '../utils/payroll';
import { generateSafeId, sanitizeText } from '../utils/validation';
import { Button, ConfirmDialog, Field, inputClassName, Modal, PageHeader, Panel, StatMetric } from '../components/ui';

export function AttendanceView({
  company,
  employees,
  attendance,
  onSaveAttendance,
  onDeleteAttendance,
}: {
  company: CompanyProfile;
  employees: Employee[];
  attendance: AttendanceEntry[];
  onSaveAttendance: (entry: AttendanceEntry, isNew: boolean) => void;
  onDeleteAttendance: (id: string) => void;
}) {
  const [editing, setEditing] = useState<{ entry: AttendanceEntry; isNew: boolean } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const totalUnpaid = attendance.reduce((s, a) => s + a.unpaidLeaves, 0);
  const totalPaid = attendance.reduce((s, a) => s + a.paidLeaves, 0);
  const totalOt = attendance.reduce((s, a) => s + a.overtimeHours, 0);
  const avgPresence =
    attendance.length > 0
      ? Math.round(
          (attendance.reduce((s, a) => s + a.presentDays / Math.max(1, a.totalWorkingDays), 0) /
            attendance.length) *
            100
        )
      : 100;

  const adjustEntry = (entry: AttendanceEntry, field: 'unpaidLeaves' | 'overtimeHours', delta: number) => {
    const nextVal = Math.max(0, entry[field] + delta);
    const updated: AttendanceEntry = {
      ...entry,
      [field]: nextVal,
      presentDays:
        field === 'unpaidLeaves'
          ? Math.max(0, entry.totalWorkingDays - entry.paidLeaves - nextVal)
          : entry.presentDays,
    };
    onSaveAttendance(updated, false);
  };

  const openNew = () => {
    const emp = employees[0];
    setEditing({
      isNew: true,
      entry: {
        id: generateSafeId('att'),
        companyId: company.id,
        employeeId: emp?.id || 'emp_self',
        employeeName: emp?.fullName || 'Employee',
        month: '2026-12',
        totalWorkingDays: 22,
        weeklyOffs: 8,
        holidays: 1,
        presentDays: 22,
        paidLeaves: 0,
        unpaidLeaves: 0,
        lateArrivals: 0,
        overtimeHours: 0,
        notes: '',
      },
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const emp = employees.find((x) => x.id === editing.entry.employeeId);
    const tw = Math.max(1, editing.entry.totalWorkingDays);
    const pl = Math.max(0, editing.entry.paidLeaves);
    const ul = Math.max(0, editing.entry.unpaidLeaves);
    onSaveAttendance(
      {
        ...editing.entry,
        employeeName: emp?.fullName || editing.entry.employeeName,
        totalWorkingDays: tw,
        presentDays: Math.max(0, tw - pl - ul),
        notes: sanitizeText(editing.entry.notes || '', 200),
      },
      editing.isNew
    );
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance & Leave Management"
        description="Edit working days, holidays, weekly offs, paid/unpaid leaves, late arrivals, and overtime with live payroll adjustment estimates."
        actions={
          <Button variant="primary" onClick={openNew}>
            <Plus className="w-4 h-4" />
            <span>Log Attendance</span>
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatMetric label="Average Attendance" value={`${avgPresence}%`} tone="positive" />
        <StatMetric label="Total Paid Leaves" value={`${totalPaid} days`} />
        <StatMetric label="Total Unpaid Leaves (LOP)" value={`${totalUnpaid} days`} tone={totalUnpaid > 0 ? 'warning' : 'neutral'} />
        <StatMetric label="Overtime Logged" value={`${totalOt} hrs`} />
      </div>

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 px-5">Employee</th>
                <th className="py-2.5 px-3">Month</th>
                <th className="py-2.5 px-3 text-right">Work / Present</th>
                <th className="py-2.5 px-3 text-right">Paid Leave</th>
                <th className="py-2.5 px-3 text-center">Unpaid (LOP)</th>
                <th className="py-2.5 px-3 text-center">Overtime (hrs)</th>
                <th className="py-2.5 px-3 text-right">Est. Adjustment</th>
                <th className="py-2.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {attendance.map((entry) => {
                const emp = employees.find((x) => x.id === entry.employeeId);
                const adjusted = emp
                  ? calculateSalary({
                      ...emp.structure,
                      workingDaysPerMonth: entry.totalWorkingDays,
                      unpaidLeaves: entry.unpaidLeaves,
                      overtimeHours: entry.overtimeHours,
                    })
                  : null;
                const netDelta = adjusted ? adjusted.overtimePay - adjusted.attendanceDeduction : 0;

                return (
                  <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-5">
                      <div className="font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {entry.employeeName}
                      </div>
                      {entry.notes && (
                        <div className="text-[11px] text-slate-400 truncate max-w-[180px]">{entry.notes}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {entry.month}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                      {entry.presentDays} / {entry.totalWorkingDays}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {entry.paidLeaves}d
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <button type="button" aria-label={`Decrease unpaid leave for ${entry.employeeName}`} onClick={() => adjustEntry(entry, 'unpaidLeaves', -1)} className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">−</button>
                        <span className="font-mono text-xs tabular-nums w-6 text-center">{entry.unpaidLeaves}</span>
                        <button type="button" aria-label={`Increase unpaid leave for ${entry.employeeName}`} onClick={() => adjustEntry(entry, 'unpaidLeaves', 1)} className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">+</button>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <button type="button" aria-label={`Decrease overtime for ${entry.employeeName}`} onClick={() => adjustEntry(entry, 'overtimeHours', -1)} className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">−</button>
                        <span className="font-mono text-xs tabular-nums w-6 text-center">{entry.overtimeHours}</span>
                        <button type="button" aria-label={`Increase overtime for ${entry.employeeName}`} onClick={() => adjustEntry(entry, 'overtimeHours', 1)} className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">+</button>
                      </div>
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                        netDelta > 0
                          ? 'text-teal-700 dark:text-teal-400'
                          : netDelta < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {netDelta > 0 ? `+${formatCurrency(netDelta, company.currency)}` : netDelta < 0 ? formatCurrency(netDelta, company.currency) : 'No adj.'}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditing({ entry: { ...entry }, isNew: false })}
                          aria-label={`Edit attendance for ${entry.employeeName}`}
                          className="p-1 text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteId(entry.id)}
                          aria-label={`Delete attendance for ${entry.employeeName}`}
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
      </Panel>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing?.isNew ? 'Log Monthly Attendance' : 'Edit Attendance Record'}>
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Employee" htmlFor="att-emp">
                <select id="att-emp" value={editing.entry.employeeId} onChange={(e) => setEditing({ ...editing, entry: { ...editing.entry, employeeId: e.target.value } })} className={inputClassName}>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
                </select>
              </Field>
              <Field label="Month" htmlFor="att-month">
                <input id="att-month" type="month" value={editing.entry.month} onChange={(e) => setEditing({ ...editing, entry: { ...editing.entry, month: e.target.value } })} className={inputClassName} />
              </Field>
              <Field label="Working Days" htmlFor="att-tw">
                <input id="att-tw" type="number" min={1} max={31} value={editing.entry.totalWorkingDays} onChange={(e) => setEditing({ ...editing, entry: { ...editing.entry, totalWorkingDays: Number(e.target.value) || 1 } })} className={inputClassName} />
              </Field>
              <Field label="Weekly Offs" htmlFor="att-wo">
                <input id="att-wo" type="number" min={0} max={15} value={editing.entry.weeklyOffs} onChange={(e) => setEditing({ ...editing, entry: { ...editing.entry, weeklyOffs: Number(e.target.value) || 0 } })} className={inputClassName} />
              </Field>
              <Field label="Holidays" htmlFor="att-hol">
                <input id="att-hol" type="number" min={0} max={15} value={editing.entry.holidays} onChange={(e) => setEditing({ ...editing, entry: { ...editing.entry, holidays: Number(e.target.value) || 0 } })} className={inputClassName} />
              </Field>
              <Field label="Paid Leaves" htmlFor="att-pl">
                <input id="att-pl" type="number" min={0} max={31} value={editing.entry.paidLeaves} onChange={(e) => setEditing({ ...editing, entry: { ...editing.entry, paidLeaves: Number(e.target.value) || 0 } })} className={inputClassName} />
              </Field>
              <Field label="Unpaid Leaves (LOP)" htmlFor="att-ul">
                <input id="att-ul" type="number" min={0} max={31} value={editing.entry.unpaidLeaves} onChange={(e) => setEditing({ ...editing, entry: { ...editing.entry, unpaidLeaves: Number(e.target.value) || 0 } })} className={inputClassName} />
              </Field>
              <Field label="Overtime Hours" htmlFor="att-ot">
                <input id="att-ot" type="number" min={0} value={editing.entry.overtimeHours} onChange={(e) => setEditing({ ...editing, entry: { ...editing.entry, overtimeHours: Number(e.target.value) || 0 } })} className={inputClassName} />
              </Field>
              <Field label="Late Arrivals" htmlFor="att-late">
                <input id="att-late" type="number" min={0} value={editing.entry.lateArrivals} onChange={(e) => setEditing({ ...editing, entry: { ...editing.entry, lateArrivals: Number(e.target.value) || 0 } })} className={inputClassName} />
              </Field>
              <Field label="Notes" htmlFor="att-notes">
                <input id="att-notes" type="text" value={editing.entry.notes || ''} onChange={(e) => setEditing({ ...editing, entry: { ...editing.entry, notes: e.target.value } })} className={inputClassName} />
              </Field>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" variant="primary">{editing.isNew ? 'Save Attendance' : 'Update Record'}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={deleteId !== null}
        title="Delete attendance record?"
        message="This will remove the attendance record from this month's sheet."
        confirmLabel="Delete"
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) onDeleteAttendance(deleteId);
          setDeleteId(null);
        }}
      />
    </div>
  );
}
