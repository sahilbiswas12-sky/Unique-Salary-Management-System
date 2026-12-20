import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);

const PORT = Number(process.env.PORT) || 3000;

// Security headers (preserve iframe embedding inside AI Studio preview and Firebase OAuth popups)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(express.json({ limit: '120kb' }));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a moment and try again.' },
});

app.use('/api/', apiLimiter);

// Shared Gemini SDK client (server-only)
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const assistantRequestSchema = z.object({
  question: z.string().trim().min(1).max(1500),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(3000),
      })
    )
    .max(12)
    .optional(),
  context: z
    .object({
      currency: z.string().max(10).optional(),
      financialYear: z.string().max(12).optional(),
      taxRegime: z.string().max(12).optional(),
      monthlyGross: z.number().finite().nonnegative().max(1e9).optional(),
      monthlyDeductions: z.number().finite().nonnegative().max(1e9).optional(),
      monthlyNet: z.number().finite().nonnegative().max(1e9).optional(),
      pfEmployee: z.number().finite().nonnegative().max(1e8).optional(),
      esiEmployee: z.number().finite().nonnegative().max(1e8).optional(),
      professionalTax: z.number().finite().nonnegative().max(1e6).optional(),
      monthlyTds: z.number().finite().nonnegative().max(1e8).optional(),
      annualGross: z.number().finite().nonnegative().max(1e10).optional(),
      annualTax: z.number().finite().nonnegative().max(1e9).optional(),
      monthlyExpenses: z.number().finite().nonnegative().max(1e9).optional(),
      activeLoanBalance: z.number().finite().nonnegative().max(1e10).optional(),
    })
    .optional(),
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'payledger-api' });
});

app.post('/api/assistant', async (req: Request, res: Response) => {
  const parsed = assistantRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid request payload. Please enter a concise payroll or finance question.',
    });
  }

  const { question, history = [], context } = parsed.data;

  const safeContextSummary = context
    ? `Active User Snapshot (non-sensitive aggregated numbers only):
- Currency: ${context.currency ?? 'INR'}
- Financial Year: ${context.financialYear ?? '2025-26'} (${context.taxRegime ?? 'new'} regime)
- Monthly Gross: ${context.monthlyGross ?? 'N/A'}
- Monthly Total Deductions: ${context.monthlyDeductions ?? 'N/A'}
- Monthly Net Take-Home: ${context.monthlyNet ?? 'N/A'}
- PF (Employee): ${context.pfEmployee ?? 'N/A'}
- ESI (Employee): ${context.esiEmployee ?? 'N/A'}
- Professional Tax: ${context.professionalTax ?? 'N/A'}
- Monthly TDS: ${context.monthlyTds ?? 'N/A'}
- Annual Gross: ${context.annualGross ?? 'N/A'}
- Estimated Annual Income Tax: ${context.annualTax ?? 'N/A'}
- Monthly Expenses Logged: ${context.monthlyExpenses ?? 'N/A'}
- Active Loan Outstanding Balance: ${context.activeLoanBalance ?? 'N/A'}`
    : 'No active salary snapshot attached.';

  const systemInstruction = `You are the Wagebook Financial & Payroll Assistant.
Help users understand salary calculations, gross vs. net pay, HRA, DA, PF (EPF/EPS), ESI, Professional Tax, TDS, Indian Income Tax New vs. Old Regimes (including FY 2025-26 / 2026-27 updated slabs), loan EMI amortization, payslips, and personal savings strategies.
Rules:
1. Keep responses clear, practical, structured with concise headings or short bullet points, and easy for non-technical users to read.
2. Reference the user's non-sensitive salary snapshot figures accurately when relevant.
3. Never ask for passwords, full bank account numbers, OTPs, PAN numbers, or API keys.
4. Always briefly distinguish indicative educational estimates from official statutory tax or legal advice (especially for final ITR filing).`;

  const conversationTranscript = history
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n');

  const promptInput = `${safeContextSummary}

${conversationTranscript ? `Recent Conversation:\n${conversationTranscript}\n\n` : ''}User Question: ${question}`;

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: promptInput,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      return res.status(502).json({
        error: 'The assistant returned an empty response. Please try rephrasing your question.',
      });
    }

    return res.json({ answer });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected assistant error.';
    if (message.includes('GEMINI_API_KEY')) {
      return res.status(503).json({
        error: 'The financial assistant service is not configured yet. Please check your server settings.',
      });
    }
    return res.status(502).json({
      error: 'Unable to reach the financial assistant right now. Please try again shortly.',
    });
  }
});

// Mount Vite in dev or serve built assets in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Wagebook server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
