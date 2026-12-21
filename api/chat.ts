// api/chat.ts (Vercel Node.js function)
import OpenAI from 'openai';
import { buildSystemPrompt, MANUALS } from '../lib/knowledge.js';

// ---- Settings (override with Vercel environment variables) ----
// One vision-capable model handles both text and photos.
// Check console.x.ai for the current model IDs and their prices.
const MODEL = process.env.XAI_MODEL || 'grok-4-1-fast-non-reasoning';
const MAX_OUTPUT_TOKENS = Number(process.env.XAI_MAX_TOKENS) || 1500;
// Comma-separated extra origins allowed to call this endpoint, e.g. "https://reeferguru.com".
// The deployment's own domain is always allowed.
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(o => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

const MAX_HISTORY_MESSAGES = 10; // last 5 exchanges
const MAX_TEXT_CHARS = 8000;     // per message
const RATE_LIMIT = 20;           // requests ...
const RATE_WINDOW_MS = 60_000;   // ... per minute, per IP

// Best-effort rate limiter. It lives in memory, so each serverless instance
// counts separately; for a hard limit use Vercel's firewall rate limiting.
const hits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [key, times] of hits) {
      if (times.every(t => now - t >= RATE_WINDOW_MS)) hits.delete(key);
    }
  }
  return recent.length > RATE_LIMIT;
}

function isAllowedOrigin(origin: string | undefined, host: string | undefined): boolean {
  if (!origin) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  if (host && originHost === host) return true;
  return ALLOWED_ORIGINS.includes(origin.replace(/\/$/, ''));
}

type ChatPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
type ChatMessage = { role: 'user' | 'assistant'; content: string | ChatPart[] };

// Keeps only user/assistant turns (the system prompt is built here, never taken from
// the browser), trims history, caps text length and keeps only the newest photo.
function sanitizeMessages(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const turns = raw
    .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant'))
    .slice(-MAX_HISTORY_MESSAGES);

  const lastImageIndex = turns.map((m: any) => Array.isArray(m.content) && m.content.some((p: any) => p?.type === 'image_url')).lastIndexOf(true);

  return turns.map((m: any, i: number): ChatMessage => {
    if (typeof m.content === 'string') {
      return { role: m.role, content: m.content.slice(0, MAX_TEXT_CHARS) };
    }
    const parts: ChatPart[] = [];
    for (const p of Array.isArray(m.content) ? m.content : []) {
      if (p?.type === 'text' && typeof p.text === 'string') {
        parts.push({ type: 'text', text: p.text.slice(0, MAX_TEXT_CHARS) });
      } else if (p?.type === 'image_url' && typeof p.image_url?.url === 'string') {
        if (i === lastImageIndex && p.image_url.url.startsWith('data:image/')) {
          parts.push({ type: 'image_url', image_url: { url: p.image_url.url } });
        } else {
          parts.push({ type: 'text', text: '[Photo sent earlier in the conversation]' });
        }
      }
    }
    return { role: m.role, content: parts };
  });
}

const textOf = (m: ChatMessage) =>
  typeof m.content === 'string'
    ? m.content
    : m.content.map(p => (p.type === 'text' ? p.text : '')).join(' ');

export default async function handler(req: any, res: any) {
  const origin: string | undefined = req.headers.origin;
  const host: string | undefined = req.headers['x-forwarded-host'] || req.headers.host;
  const allowed = isAllowedOrigin(origin, host);

  if (allowed && origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') {
    return res.status(allowed ? 204 : 403).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!allowed) {
    return res.status(403).json({ error: 'Origin not allowed.' });
  }

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  if (isRateLimited(ip)) {
    return res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
  }

  try {
    const messages = sanitizeMessages(req.body?.messages);
    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
      return res.status(400).json({ error: 'The request must end with a user message.' });
    }

    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) {
      console.error('Server configuration error: XAI_API_KEY is missing.');
      return res.status(500).json({ error: 'Server configuration error.' });
    }

    const { prompt, manualIds } = buildSystemPrompt(messages.filter(m => m.role === 'user').map(textOf));

    const client = new OpenAI({ apiKey, baseURL: 'https://api.x.ai/v1' });
    const completion = await client.chat.completions.create({
      model: MODEL,
      messages: [{ role: 'system', content: prompt }, ...messages] as any,
      temperature: 0.4,
      max_tokens: MAX_OUTPUT_TOKENS,
    });

    // Visible in Vercel logs: what was billed for this request.
    console.log(JSON.stringify({
      model: completion.model,
      manuals: manualIds.length === MANUALS.length ? 'all' : manualIds.join(','),
      prompt_tokens: completion.usage?.prompt_tokens,
      completion_tokens: completion.usage?.completion_tokens,
    }));

    const reply = completion.choices[0]?.message?.content || 'No response.';
    return res.status(200).json({ reply });
  } catch (error: any) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'The AI service returned an error. Please try again.' });
  }
}
