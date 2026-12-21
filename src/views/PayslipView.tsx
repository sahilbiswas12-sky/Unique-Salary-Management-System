import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { CompanyProfile, Employee, PayslipTemplate } from '../types';
import { calculateSalary, formatCurrency } from '../utils/payroll';
import { downloadPayslipPdf } from '../utils/exports';
import { isSafeImageSrc } from '../utils/validation';
import { Button, EmptyState, Field, inputClassName, PageHeader, Panel } from '../components/ui';

export function PayslipView({
  company,
  employees,
}: {
  company: CompanyProfile;
  employees: Employee[];
}) {
  const [selectedEmpId, setSelectedEmpId] = useState(employees[0]?.id || '');
  const [month, setMonth] = useState('2026-12');
  const [paymentDate, setPaymentDate] = useState('2026-12-28');
  const [template, setTemplate] = useState<PayslipTemplate>('executive');

  const employee = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) || employees[0],
    [employees, selectedEmpId]
  );

  const monthLabel = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    if (!y || !m) return month;
    return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
  }, [month]);

  if (!employee) {
    return (
      <div className="space-y-6">
        <PageHeader title="Salary Slip Generator" description="Generate, customize, and export branded employee salary slips in PDF format." />
        <Panel>
          <EmptyState
            illustration="docs"
            title="No employees available for payslips"
            description="Add an employee profile with a salary structure first to preview, print, and download official monthly payslips."
          />
        </Panel>
      </div>
    );
  }

  const calc = calculateSalary(employee.structure);
  const s = employee.structure;

  const accentBorder =
    template === 'executive'
      ? 'border-t-4 border-t-teal-700'
      : template === 'classic'
        ? 'border-t-4 border-t-slate-900 dark:border-t-slate-100'
        : 'border-t-2 border-t-slate-500';

  const handleDownloadPdf = () => {
    downloadPayslipPdf({
      company,
      employee,
      monthLabel,
      paymentDate,
      calc,
      workingDays: s.workingDaysPerMonth,
      paidLeaves: s.paidLeaves,
      unpaidLeaves: s.unpaidLeaves,
      overtimeHours: s.overtimeHours,
      template,
    });
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Salary Slip Generator"
          description="Preview, customize, print, and download branded monthly payslips in PDF format."
          actions={
            <>
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                <span>Print Payslip</span>
              </Button>
              <Button variant="primary" onClick={handleDownloadPdf}>
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </Button>
            </>
          }
        />
      </div>

      {/* Controls Toolbar */}
      <Panel className="no-print p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Field label="Employee" htmlFor="slip-employee">
          <select
            id="slip-employee"
            value={employee.id}
            onChange={(e) => setSelectedEmpId(e.target.value)}
            className={inputClassName}
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.fullName} ({emp.employeeCode})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Pay Month" htmlFor="slip-month">
          <input
            id="slip-month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className={inputClassName}
          />
        </Field>
        <Field label="Payment Date" htmlFor="slip-date">
          <input
            id="slip-date"
            type="date"
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            className={inputClassName}
          />
        </Field>
        <Field label="Payslip Template" htmlFor="slip-template">
          <select
            id="slip-template"
            value={template}
            onChange={(e) => setTemplate(e.target.value as PayslipTemplate)}
            className={inputClassName}
          >
            <option value="executive">Executive Teal</option>
            <option value="classic">Classic Corporate</option>
            <option value="compact">Compact Ledger</option>
          </select>
        </Field>
      </Panel>

      {/* Earnings vs Deductions Split Bar */}
      {calc.grossSalary > 0 && (
        <Panel className="no-print max-w-4xl mx-auto p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Take-Home vs. Total Deductions Split
            </span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {Math.round((calc.netPayable / calc.grossSalary) * 100)}% Net ·{' '}
              {Math.round(((calc.totalDeductions + calc.attendanceDeduction) / calc.grossSalary) * 100)}% Deducted
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
            <div
              className="wb-bar-grow h-full bg-teal-600 dark:bg-teal-500"
              style={{ width: `${Math.min(100, (calc.netPayable / calc.grossSalary) * 100)}%` }}
            />
            <div
              className="wb-bar-grow h-full bg-amber-500"
              style={{ width: `${Math.min(100, ((calc.totalDeductions + calc.attendanceDeduction) / calc.grossSalary) * 100)}%` }}
            />
          </div>
        </Panel>
      )}

      {/* Branded A4 Live Payslip Preview */}
      <div
        className={`print-only-area max-w-4xl mx-auto bg-white text-slate-900 border border-slate-200 rounded-xl shadow-sm overflow-hidden ${accentBorder}`}
      >
        <div className="p-8 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-200">
            <div className="flex items-start gap-3.5">
              {isSafeImageSrc(company.logoDataUrl) ? (
                <img
                  src={company.logoDataUrl}
                  alt={`${company.name} logo`}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 object-contain rounded-lg border border-slate-200 p-1 bg-white"
                />
              ) : (
                <div className="w-12 h-12 rounded-lg bg-slate-900 text-white flex items-center justify-center font-display font-bold text-lg shrink-0">
                  {company.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">{company.name}</h2>
                <p className="text-xs text-slate-500">{company.legalName}</p>
                {(company.address || company.city || company.taxId) && (
                  <p className="text-xs text-slate-500">
                    {[
                      [company.address, company.city].filter(Boolean).join(', '),
                      company.taxId ? `Tax ID: ${company.taxId}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>
            </div>
            <div className="sm:text-right">
              <div className="text-xs font-semibold tracking-wider text-teal-700 uppercase">
                Salary Statement
              </div>
              <div className="mt-1 font-display text-lg font-semibold text-slate-900">
                {monthLabel}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                Pay Date: {paymentDate} · {employee.currency}
              </div>
            </div>
          </div>

          {/* Employee Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-3 sm:gap-y-4 text-xs pb-6 border-b border-slate-200">
            <div className="min-w-0 break-words">
              <div className="text-slate-400">Employee Name</div>
              <div className="mt-0.5 font-semibold text-slate-900">{employee.fullName}</div>
            </div>
            <div className="min-w-0 break-words">
              <div className="text-slate-400">Employee ID</div>
              <div className="mt-0.5 font-mono font-medium text-slate-900">{employee.employeeCode}</div>
            </div>
            <div className="min-w-0 break-words">
              <div className="text-slate-400">Department</div>
              <div className="mt-0.5 font-medium text-slate-900">{employee.department}</div>
            </div>
            <div className="min-w-0 break-words">
              <div className="text-slate-400">Designation</div>
              <div className="mt-0.5 font-medium text-slate-900">{employee.designation}</div>
            </div>
            <div className="min-w-0 break-words">
              <div className="text-slate-400">Joining Date</div>
              <div className="mt-0.5 font-mono text-slate-900">{employee.joiningDate}</div>
            </div>
            <div className="min-w-0 break-words">
              <div className="text-slate-400">Bank Account</div>
              <div className="mt-0.5 font-mono text-slate-900">
                {employee.bankName} · ••••{employee.bankAccountLast4}
              </div>
            </div>
            <div className="min-w-0 break-words">
              <div className="text-slate-400">PAN / UAN</div>
              <div className="mt-0.5 font-mono text-slate-900">
                {employee.panMasked} · {employee.uanMasked}
              </div>
            </div>
            <div className="min-w-0 break-words">
              <div className="text-slate-400">Attendance Summary</div>
              <div className="mt-0.5 font-mono text-slate-900 tabular-nums">
                {calc.payableDays}/{s.workingDaysPerMonth}d · {s.paidLeaves}P · {s.unpaidLeaves}U · {s.overtimeHours}h OT
              </div>
            </div>
          </div>

          {/* Earnings & Deductions Side by Side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="pb-2 border-b border-slate-200 flex justify-between text-xs font-semibold text-slate-700">
                <span>Earnings</span>
                <span>Amount</span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {[
                  ['Basic Salary', s.basic],
                  ['House Rent Allowance (HRA)', s.hra],
                  ['Dearness Allowance (DA)', s.da],
                  ['Special Allowance', s.specialAllowance],
                  ['Conveyance Allowance', s.conveyance],
                  ['Medical Allowance', s.medical],
                  ['Performance Incentive', s.performanceIncentive],
                  ['Bonus / Variable Pay', s.bonus],
                  ['Overtime Pay', calc.overtimePay],
                  ['Other Earnings', s.otherEarnings],
                ].map(([label, amount]) => (
                  <div key={label as string} className="py-2 flex justify-between">
                    <span className="text-slate-600">{label}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatCurrency(Number(amount), employee.currency)}
                    </span>
                  </div>
                ))}
                <div className="pt-2.5 flex justify-between font-semibold text-slate-900 border-t border-slate-300">
                  <span>Gross Earnings</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(calc.grossSalary, employee.currency)}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <div className="pb-2 border-b border-slate-200 flex justify-between text-xs font-semibold text-slate-700">
                <span>Deductions</span>
                <span>Amount</span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {[
                  ['Provident Fund (EPF)', calc.pfEmployee],
                  ['ESI Contribution', calc.esiEmployee],
                  ['Professional Tax (PT)', calc.professionalTax],
                  ['Income Tax (TDS)', calc.monthlyTds],
                  ['Unpaid Leave Adjustment', calc.attendanceDeduction],
                  ['Loan / Advance EMI', calc.loanEmiDeduction],
                  ['Other Deductions', calc.otherDeductions],
                ].map(([label, amount]) => (
                  <div key={label as string} className="py-2 flex justify-between">
                    <span className="text-slate-600">{label}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatCurrency(Number(amount), employee.currency)}
                    </span>
                  </div>
                ))}
                <div className="pt-2.5 flex justify-between font-semibold text-slate-900 border-t border-slate-300">
                  <span>Total Deductions</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(calc.totalDeductions + calc.attendanceDeduction, employee.currency)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Net Payable Box */}
          <div className="p-5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-600">Net Payable Salary</div>
              <div className="text-xs text-slate-500 mt-0.5">
                Tax Regime: {s.taxRegime.toUpperCase()} ({s.financialYear}) · Employer PF:{' '}
                {formatCurrency(calc.pfEmployer, employee.currency)}
              </div>
            </div>
            <div className="font-mono text-2xl font-bold text-teal-700 tabular-nums">
              {formatCurrency(calc.netPayable, employee.currency)}
            </div>
          </div>

          <p className="text-[11px] text-slate-400 text-center pt-2">
            System-generated payslip issued via Wagebook. Tax calculations shown are indicative estimates for payroll planning.
          </p>
        </div>
      </div>
    </div>
  );
}
