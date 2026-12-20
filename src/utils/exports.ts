import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  AttendanceEntry,
  CompanyProfile,
  CurrencyCode,
  Employee,
  HrLetterType,
  PayrollRun,
  PayslipTemplate,
  SalaryCalculationResult,
  SalaryRecord,
} from '../types';
import { formatHrLetterContent } from './company';
import { formatCurrency } from './payroll';
import { sanitizeCsvCell } from './validation';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportToCsv(headers: string[], rows: unknown[][], filename: string) {
  const csvLines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportToExcel(
  sheets: { name: string; rows: Record<string, unknown>[] }[],
  filename: string
) {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const safeName = sheet.name.slice(0, 31).replace(/[\\/?*[\]:]/g, ' ');
    const ws = XLSX.utils.json_to_sheet(sheet.rows);
    XLSX.utils.book_append_sheet(wb, ws, safeName || 'Sheet');
  }
  const safeFile = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, safeFile);
}

function numberToWordsSimple(amount: number, currency: CurrencyCode): string {
  const n = Math.round(Math.abs(amount));
  if (n === 0) return `Zero ${currency}`;
  const formatted = new Intl.NumberFormat('en-IN').format(n);
  return `${currency} ${formatted} Only`;
}

export function downloadPayslipPdf(params: {
  company: CompanyProfile;
  employee: Employee;
  monthLabel: string;
  paymentDate: string;
  calc: SalaryCalculationResult;
  workingDays: number;
  paidLeaves: number;
  unpaidLeaves: number;
  overtimeHours: number;
  template: PayslipTemplate;
}) {
  const {
    company,
    employee,
    monthLabel,
    paymentDate,
    calc,
    workingDays,
    paidLeaves,
    unpaidLeaves,
    overtimeHours,
    template,
  } = params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const accentColor: [number, number, number] =
    template === 'executive'
      ? [15, 118, 110] // Deep teal
      : template === 'classic'
        ? [15, 23, 42] // Deep slate
        : [51, 65, 85]; // Steel slate

  // Top Header band
  doc.setFillColor(...accentColor);
  doc.rect(0, 0, 210, 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(company.name, 14, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`${company.legalName} · ${company.address}, ${company.city}`, 14, 24);
  doc.text(`Tax ID: ${company.taxId} · ${company.email}`, 14, 29);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...accentColor);
  doc.text(`PAYSLIP — ${monthLabel.toUpperCase()}`, 196, 18, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Pay Date: ${paymentDate}`, 196, 24, { align: 'right' });
  doc.text(`Currency: ${employee.currency}`, 196, 29, { align: 'right' });

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.line(14, 34, 196, 34);

  // Employee summary grid
  autoTable(doc, {
    startY: 38,
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 2, textColor: [15, 23, 42] },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [100, 116, 139], cellWidth: 34 },
      1: { cellWidth: 58 },
      2: { fontStyle: 'bold', textColor: [100, 116, 139], cellWidth: 34 },
      3: { cellWidth: 56 },
    },
    body: [
      ['Employee Name', employee.fullName, 'Employee ID', employee.employeeCode],
      ['Department', employee.department, 'Designation', employee.designation],
      ['Date of Joining', employee.joiningDate, 'PAN (Masked)', employee.panMasked],
      ['Bank Account', `${employee.bankName} · ••••${employee.bankAccountLast4}`, 'UAN (Masked)', employee.uanMasked],
      ['Working Days', `${workingDays} (Payable: ${calc.payableDays})`, 'Leaves / OT', `${paidLeaves} Paid · ${unpaidLeaves} Unpaid · ${overtimeHours}h OT`],
    ],
  });

  const s = employee.structure;
  const earningsRows = [
    ['Basic Salary', formatCurrency(s.basic, employee.currency)],
    ['House Rent Allowance (HRA)', formatCurrency(s.hra, employee.currency)],
    ['Dearness Allowance (DA)', formatCurrency(s.da, employee.currency)],
    ['Special Allowance', formatCurrency(s.specialAllowance, employee.currency)],
    ['Conveyance Allowance', formatCurrency(s.conveyance, employee.currency)],
    ['Medical Allowance', formatCurrency(s.medical, employee.currency)],
    ['Performance Incentive', formatCurrency(s.performanceIncentive, employee.currency)],
    ['Bonus / Variable Pay', formatCurrency(s.bonus, employee.currency)],
    ['Overtime Pay', formatCurrency(calc.overtimePay, employee.currency)],
    ['Other Earnings', formatCurrency(s.otherEarnings, employee.currency)],
  ];

  const deductionRows = [
    ['Provident Fund (EPF)', formatCurrency(calc.pfEmployee, employee.currency)],
    ['ESI Contribution', formatCurrency(calc.esiEmployee, employee.currency)],
    ['Professional Tax (PT)', formatCurrency(calc.professionalTax, employee.currency)],
    ['Income Tax (TDS)', formatCurrency(calc.monthlyTds, employee.currency)],
    ['Attendance / LOP Adj.', formatCurrency(calc.attendanceDeduction, employee.currency)],
    ['Loan / Advance EMI', formatCurrency(calc.loanEmiDeduction, employee.currency)],
    ['Other Deductions', formatCurrency(calc.otherDeductions, employee.currency)],
    ['', ''],
    ['', ''],
    ['', ''],
  ];

  const combinedBody = earningsRows.map((eRow, idx) => [
    eRow[0],
    eRow[1],
    deductionRows[idx]?.[0] ?? '',
    deductionRows[idx]?.[1] ?? '',
  ]);

  const afterInfoY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 76;

  autoTable(doc, {
    startY: afterInfoY + 6,
    head: [['Earnings', 'Amount', 'Deductions', 'Amount']],
    body: [
      ...combinedBody,
      [
        'Gross Earnings',
        formatCurrency(calc.grossSalary, employee.currency),
        'Total Deductions',
        formatCurrency(calc.totalDeductions + calc.attendanceDeduction, employee.currency),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: accentColor, textColor: [255, 255, 255], fontSize: 9, fontStyle: 'bold' },
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
    columnStyles: {
      1: { halign: 'right' },
      3: { halign: 'right' },
    },
    didParseCell: (data) => {
      if (data.row.index === combinedBody.length && data.section === 'body') {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
      }
    },
  });

  const afterTableY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 170;

  // Net Payable Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(...accentColor);
  doc.setLineWidth(0.5);
  doc.roundedRect(14, afterTableY + 8, 182, 24, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text('NET PAYABLE SALARY', 20, afterTableY + 17);

  doc.setFontSize(17);
  doc.setTextColor(...accentColor);
  doc.text(formatCurrency(calc.netPayable, employee.currency), 190, afterTableY + 19, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Amount in words: ${numberToWordsSimple(calc.netPayable, employee.currency)}`, 20, afterTableY + 26);

  // Tax Summary note
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Tax Regime: ${employee.structure.taxRegime.toUpperCase()} (${employee.structure.financialYear})  ·  Employer PF Contribution: ${formatCurrency(calc.pfEmployer, employee.currency)}  ·  Annual Projected CTC: ${formatCurrency(calc.annualCtc, employee.currency)}`,
    14,
    afterTableY + 40
  );

  doc.text(
    'This is a computer-generated payslip issued via Wagebook and does not require a physical signature. Tax estimates are indicative.',
    14,
    280
  );

  doc.save(`Payslip_${employee.employeeCode}_${monthLabel.replace(/\s+/g, '_')}.pdf`);
}

export function downloadPayrollReportPdf(
  company: CompanyProfile,
  records: SalaryRecord[],
  attendance: AttendanceEntry[],
  title: string
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(`${company.name} — ${title}`, 14, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated on ${new Date().toISOString().slice(0, 10)} · ${records.length} salary records`, 14, 22);

  autoTable(doc, {
    startY: 28,
    head: [['Month', 'Employee', 'Gross', 'PF', 'PT', 'TDS', 'Loan EMI', 'Total Ded.', 'Net Pay', 'Status']],
    body: records.map((r) => [
      r.month,
      r.employeeName,
      formatCurrency(r.grossSalary, r.currency),
      formatCurrency(r.pfEmployee, r.currency),
      formatCurrency(r.professionalTax, r.currency),
      formatCurrency(r.tds, r.currency),
      formatCurrency(r.loanEmi, r.currency),
      formatCurrency(r.totalDeductions, r.currency),
      formatCurrency(r.netPayable, r.currency),
      r.status.toUpperCase(),
    ]),
    headStyles: { fillColor: [15, 118, 110], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8, cellPadding: 2.2 },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right' },
    },
  });

  if (attendance.length > 0) {
    const afterY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
    autoTable(doc, {
      startY: afterY + 8,
      head: [['Month', 'Employee', 'Working Days', 'Present', 'Paid Leave', 'Unpaid Leave', 'Late Arrivals', 'OT Hours']],
      body: attendance.map((a) => [
        a.month,
        a.employeeName,
        String(a.totalWorkingDays),
        String(a.presentDays),
        String(a.paidLeaves),
        String(a.unpaidLeaves),
        String(a.lateArrivals),
        String(a.overtimeHours),
      ]),
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 2.2 },
    });
  }

  doc.save(`${title.replace(/\s+/g, '_')}.pdf`);
}

export function downloadPayrollBatchPdf(company: CompanyProfile, run: PayrollRun) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, 297, 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text(`${company.name} — Payroll Batch Payout Sheet`, 14, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Pay Month: ${run.month} · Pay Date: ${run.paymentDate} · Status: ${run.status.toUpperCase()} · Employees: ${run.employeeCount}`,
    14,
    24
  );

  autoTable(doc, {
    startY: 30,
    head: [['Emp ID', 'Employee', 'Department', 'Gross', 'Deductions', 'Reimbursements', 'Bonus Adj.', 'Net Payable']],
    body: [
      ...run.items.map((item) => [
        item.employeeCode,
        item.employeeName,
        item.department,
        formatCurrency(item.grossSalary, run.currency),
        formatCurrency(item.deductions, run.currency),
        formatCurrency(item.reimbursements, run.currency),
        formatCurrency(item.bonusAdjustment, run.currency),
        formatCurrency(item.netPayable, run.currency),
      ]),
      [
        'TOTAL',
        `${run.employeeCount} Employees`,
        '',
        formatCurrency(run.totalGross, run.currency),
        formatCurrency(run.totalDeductions, run.currency),
        formatCurrency(run.totalReimbursements, run.currency),
        '',
        formatCurrency(run.totalNet, run.currency),
      ],
    ],
    headStyles: { fillColor: [15, 118, 110], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
    },
    didParseCell: (data) => {
      if (data.row.index === run.items.length && data.section === 'body') {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
      }
    },
  });

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Issued via Wagebook Payroll Run Center. Statutory figures should be verified prior to bank disbursement.', 14, 198);
  doc.save(`Payroll_Batch_${company.name.replace(/\s+/g, '_')}_${run.month}.pdf`);
}

export function downloadHrLetterPdf(params: {
  company: CompanyProfile;
  employee: Employee;
  letterType: HrLetterType;
  effectiveDate: string;
  lastWorkingDate?: string;
  annualCtcText: string;
  monthlyGrossText: string;
  signatoryName: string;
  signatoryTitle: string;
}) {
  const {
    company,
    employee,
    letterType,
    effectiveDate,
    lastWorkingDate,
    annualCtcText,
    monthlyGrossText,
    signatoryName,
    signatoryTitle,
  } = params;

  const content = formatHrLetterContent({
    letterType,
    companyName: company.legalName || company.name,
    employeeName: employee.fullName,
    employeeCode: employee.employeeCode,
    department: employee.department,
    designation: employee.designation,
    joiningDate: employee.joiningDate,
    effectiveDate,
    lastWorkingDate,
    annualCtcText,
    monthlyGrossText,
    signatoryName: signatoryName || 'Authorized Signatory',
    signatoryTitle: signatoryTitle || 'Human Resources',
  });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, 210, 5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(company.name, 20, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  const line2 = [company.legalName, company.address, company.city].filter(Boolean).join(' · ');
  if (line2) doc.text(line2, 20, 28);
  const line3 = [company.taxId ? `Tax ID: ${company.taxId}` : '', company.email, company.phone]
    .filter(Boolean)
    .join(' · ');
  if (line3) doc.text(line3, 20, 33);

  doc.setDrawColor(226, 232, 240);
  doc.line(20, 40, 190, 40);

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Date: ${effectiveDate}`, 20, 50);
  doc.text(`Ref: WB/${letterType.toUpperCase()}/${employee.employeeCode}`, 190, 50, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 118, 110);
  doc.text(content.subject, 20, 64);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);

  let cursorY = 78;
  for (const para of content.paragraphs) {
    const lines = doc.splitTextToSize(para, 170) as string[];
    doc.text(lines, 20, cursorY);
    cursorY += lines.length * 6 + 6;
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(20, 272, 190, 272);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Official company correspondence issued via Wagebook · ${company.name}`, 20, 279);

  doc.save(`${letterType}_${employee.employeeCode}_${effectiveDate}.pdf`);
}

