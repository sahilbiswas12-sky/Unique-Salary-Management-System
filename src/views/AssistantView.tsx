import React, { useRef, useState } from 'react';
import { Send, Loader2 } from 'lucide-react';
import {
  ChatMessage,
  CompanyProfile,
  ExpenseEntry,
  LoanRecord,
  SalaryCalculationResult,
  SalaryStructure,
} from '../types';
import { getLoanSummary } from '../utils/payroll';
import { generateSafeId } from '../utils/validation';
import { Button, PageHeader, Panel } from '../components/ui';

const SUGGESTIONS = [
  'Break down my monthly deductions and explain each component',
  'Should I choose New or Old Tax Regime for FY 2025–26?',
  'How can I optimize my monthly savings rate based on my expenses?',
  'How is HRA exemption calculated under Indian payroll rules?',
];

export function AssistantView({
  company,
  draft,
  calc,
  expenses,
  loans,
}: {
  company: CompanyProfile;
  draft: SalaryStructure;
  calc: SalaryCalculationResult;
  expenses: ExpenseEntry[];
  loans: LoanRecord[];
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      content:
        'Hello! I am your Wagebook financial assistant. I can explain your salary structure, PF/ESI/PT/TDS deductions, tax regime options, loan EMI schedules, and savings habits.\n\nNote: Responses are educational estimates and do not replace official tax or legal advice.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const monthlyExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const activeLoanBalance = loans.reduce((s, l) => s + getLoanSummary(l).outstandingBalance, 0);

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    const userMsg: ChatMessage = {
      id: generateSafeId('msg'),
      role: 'user',
      content: question,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          context: {
            currency: company.currency,
            financialYear: draft.financialYear,
            taxRegime: draft.taxRegime,
            monthlyGross: calc.grossSalary,
            monthlyDeductions: calc.totalDeductions,
            monthlyNet: calc.netPayable,
            pfEmployee: calc.pfEmployee,
            esiEmployee: calc.esiEmployee,
            professionalTax: calc.professionalTax,
            monthlyTds: calc.monthlyTds,
            annualGross: calc.annualGross,
            annualTax: calc.annualIncomeTax,
            monthlyExpenses,
            activeLoanBalance,
          },
        }),
      });

      const data = (await response.json().catch(() => ({}))) as { answer?: string; error?: string };
      if (!response.ok || !data.answer) {
        setMessages((prev) => [
          ...prev,
          {
            id: generateSafeId('err'),
            role: 'assistant',
            content: data.error || 'Could not reach the assistant right now. Please try again.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isError: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: generateSafeId('bot'),
            role: 'assistant',
            content: data.answer!,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: generateSafeId('err'),
          role: 'assistant',
          content: 'Network error while reaching the financial assistant. Please verify the server is running.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Assistant"
        description="Ask questions about your salary breakdown, deductions, tax regimes, payslips, and savings. Only aggregated non-sensitive figures are shared."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Panel className="lg:col-span-8 flex flex-col h-[min(68dvh,560px)] sm:h-[580px] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-teal-700 text-white'
                      : m.isError
                        ? 'bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                        : 'bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {m.content}
                  <div
                    className={`mt-1.5 text-[10px] ${
                      m.role === 'user' ? 'text-teal-100/80' : 'text-slate-400'
                    }`}
                  >
                    {m.timestamp}
                  </div>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs bg-slate-100 dark:bg-slate-800 text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="p-4 border-t border-slate-200 dark:border-slate-800 flex gap-2"
          >
            <input
              type="text"
              aria-label="Ask a payroll or finance question"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about PF, HRA, TDS, savings, or loan EMIs..."
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            />
            <Button type="submit" variant="primary" disabled={loading || !input.trim()} ariaLabel="Send question">
              <Send className="w-4 h-4" />
            </Button>
          </form>
        </Panel>

        <div className="lg:col-span-4 space-y-4">
          <Panel className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Suggested Questions
            </h2>
            <div className="space-y-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => sendQuestion(s)}
                  disabled={loading}
                  className="w-full text-left text-xs p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </Panel>

          <Panel className="p-5 space-y-2 text-xs text-slate-500 dark:text-slate-400">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Privacy & Estimate Notice
            </h3>
            <p className="leading-relaxed">
              Bank numbers, PAN, passwords, and employee contact details are never sent to the assistant. Explanations distinguish indicative calculations from official statutory filings.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
