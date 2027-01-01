import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import express, { NextFunction, Request, Response } from 'express';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const RUNNER_PATH = path.resolve(__dirname, 'backend', 'runner.py');
const IS_PROD = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;
const MAX_GEMINI_PROMPT_CHARS = 2000;
const MAX_JINA_QUERY_CHARS = 500;
const AI_RATE_WINDOW_MS = 60_000;
const AI_RATE_LIMIT = 10;
const AI_RATE_BUCKET_LIMIT = 1000;
const aiRateBuckets = new Map<string, { startedAt: number; count: number }>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function limitAiCalls(req: Request, res: Response, next: NextFunction): void {
  const now = Date.now();
  for (const [ip, bucket] of aiRateBuckets) {
    if (now - bucket.startedAt >= AI_RATE_WINDOW_MS) aiRateBuckets.delete(ip);
  }

  const ip = req.socket.remoteAddress ?? 'unknown';
  const bucket = aiRateBuckets.get(ip);
  if (!bucket) {
    if (aiRateBuckets.size >= AI_RATE_BUCKET_LIMIT) {
      res.status(429).json({ error: 'AI request capacity is temporarily full. Try again shortly.' });
      return;
    }
    aiRateBuckets.set(ip, { startedAt: now, count: 1 });
    next();
    return;
  }
  if (bucket.count >= AI_RATE_LIMIT) {
    res.setHeader('Retry-After', String(Math.ceil((AI_RATE_WINDOW_MS - (now - bucket.startedAt)) / 1000)));
    res.status(429).json({ error: 'AI request limit reached. Try again in a minute.' });
    return;
  }
  bucket.count += 1;
  next();
}

interface PythonResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  status?: number;
}

function runPython(action: string, payload: Record<string, unknown> = {}): Promise<PythonResponse> {
  return new Promise((resolve, reject) => {
    const pythonExecutable = process.platform === 'win32' ? 'python' : 'python3';
    const child = spawn(pythonExecutable, [RUNNER_PATH], {
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const chunks: Buffer[] = [];
    const errChunks: Buffer[] = [];
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGKILL');
        reject(new Error('Mathematical computation timed out.'));
      }
    }, 10_000);

    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => errChunks.push(chunk));

    child.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    child.on('close', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const out = Buffer.concat(chunks).toString('utf-8').trim();
      const errOut = Buffer.concat(errChunks).toString('utf-8').trim();
      if (!out) {
        reject(new Error(errOut || 'Empty response from Python computation engine.'));
        return;
      }
      try {
        resolve(JSON.parse(out) as PythonResponse);
      } catch {
        reject(new Error(`Malformed JSON from computation engine: ${out.slice(0, 200)}`));
      }
    });

    child.stdin.write(JSON.stringify({ action, payload }));
    child.stdin.end();
  });
}

async function handleEngineRoute(
  res: Response,
  action: string,
  payload: Record<string, unknown>
): Promise<void> {
  try {
    const result = await runPython(action, payload);
    if (!result.ok) {
      res.status(result.status || 400).json({ error: result.error || 'Computation failed.' });
      return;
    }
    res.json(result.data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server computation error.';
    res.status(500).json({ error: message });
  }
}

async function createServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.post('/api/ai/explain', limitAiCalls, async (req: Request, res: Response) => {
    const prompt = req.body?.prompt;
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > MAX_GEMINI_PROMPT_CHARS) {
      res.status(400).json({ error: `Enter a prompt of 1–${MAX_GEMINI_PROMPT_CHARS} characters.` });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({ error: 'Gemini is not configured. Set GEMINI_API_KEY in .env and restart the server.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt.trim(),
        system_instruction: 'Explain mathematical concepts for an educational linear algebra workbench. Do not diagnose medical conditions or make clinical recommendations. If the prompt contains patient-specific information, do not draw medical conclusions.',
        store: false,
      });
      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({ error: 'Gemini returned no text. Try a more specific prompt.' });
        return;
      }
      res.json({ text });
    } catch (err) {
      console.error('Gemini explanation request failed:', err);
      res.status(502).json({ error: 'Gemini request failed. Check the API key, model availability, and quota.' });
    }
  });

  app.post('/api/ai/search', limitAiCalls, async (req: Request, res: Response) => {
    const query = req.body?.query;
    if (typeof query !== 'string' || !query.trim() || query.length > MAX_JINA_QUERY_CHARS) {
      res.status(400).json({ error: `Enter a search query of 1–${MAX_JINA_QUERY_CHARS} characters.` });
      return;
    }

    const apiKey = process.env.JINA_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({ error: 'Jina Search is not configured. Set JINA_API_KEY in .env and restart the server.' });
      return;
    }

    try {
      const response = await fetch('https://s.jina.ai/search', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ q: query.trim(), num: 5 }),
        signal: AbortSignal.timeout(20_000),
      });

      if (!response.ok) {
        console.error(`Jina Search request failed with HTTP ${response.status}.`);
        res.status(502).json({ error: `Jina Search request failed (HTTP ${response.status}). Check the API key and quota.` });
        return;
      }

      const body: unknown = await response.json();
      const rows = isRecord(body) && Array.isArray(body.data) ? body.data : null;
      if (!rows) {
        res.status(502).json({ error: 'Jina Search returned an unexpected response.' });
        return;
      }

      const results = rows.slice(0, 5).flatMap((row) => {
        if (!isRecord(row) || typeof row.url !== 'string') return [];
        let url: URL;
        try {
          url = new URL(row.url);
        } catch {
          return [];
        }
        if (url.protocol !== 'https:' && url.protocol !== 'http:') return [];
        const title = typeof row.title === 'string' && row.title.trim() ? row.title.trim() : url.href;
        const snippet = [
          typeof row.description === 'string' ? row.description : '',
          typeof row.content === 'string' ? row.content : '',
        ].find((text) => text.trim())?.trim().slice(0, 1000) ?? '';
        return [{ title, url: url.href, snippet }];
      });
      res.json({ results });
    } catch (err) {
      console.error('Jina Search request failed:', err);
      res.status(502).json({ error: 'Jina Search could not complete the request. Check your connection and API key.' });
    }
  });

  app.get('/api/health', async (_req: Request, res: Response) => {
    await handleEngineRoute(res, 'health', {});
  });

  app.get('/api/dataset/default', async (req: Request, res: Response) => {
    const normalization = typeof req.query.normalization === 'string' ? req.query.normalization : 'zscore';
    const imputation = typeof req.query.imputation === 'string' ? req.query.imputation : 'mean';
    const patientIndex = Number(req.query.patient_index ?? 0) || 0;
    await handleEngineRoute(res, 'dataset_default', {
      n_patients: 60,
      normalization,
      imputation,
      patient_index: patientIndex,
    });
  });

  app.post('/api/dataset/csv', async (req: Request, res: Response) => {
    await handleEngineRoute(res, 'dataset_parse_csv', {
      csv_text: req.body?.csv_text,
      normalization: req.body?.normalization ?? 'zscore',
      imputation: req.body?.imputation ?? 'mean',
    });
  });

  app.post('/api/dataset/analyze', async (req: Request, res: Response) => {
    await handleEngineRoute(res, 'dataset_analyze', req.body || {});
  });

  app.post('/api/vectors/compute', async (req: Request, res: Response) => {
    await handleEngineRoute(res, 'vectors', req.body || {});
  });

  app.post('/api/matrix/operate', async (req: Request, res: Response) => {
    await handleEngineRoute(res, 'matrix_op', req.body || {});
  });

  app.post('/api/solver/linear', async (req: Request, res: Response) => {
    await handleEngineRoute(res, 'solve_linear', req.body || {});
  });

  app.post('/api/transform/compute', async (req: Request, res: Response) => {
    await handleEngineRoute(res, 'transform', req.body || {});
  });

  app.post('/api/eigen/compute', async (req: Request, res: Response) => {
    await handleEngineRoute(res, 'eigen', req.body || {});
  });

  app.post('/api/svd/compute', async (req: Request, res: Response) => {
    await handleEngineRoute(res, 'svd', req.body || {});
  });

  app.post('/api/modelling/regression', async (req: Request, res: Response) => {
    await handleEngineRoute(res, 'poly_regression', req.body || {});
  });

  app.post('/api/modelling/roots', async (req: Request, res: Response) => {
    await handleEngineRoute(res, 'poly_roots', req.body || {});
  });

  app.post('/api/verify/run', async (_req: Request, res: Response) => {
    await handleEngineRoute(res, 'verify_run', {});
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MEDIATRIX running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start MEDIATRIX server:', err);
  process.exit(1);
});
