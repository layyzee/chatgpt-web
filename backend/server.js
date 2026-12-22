import express from 'express';
import cors from 'cors';
import { randomUUID } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import * as db from './db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const distPath = resolve(__dirname, '../frontend/dist');

const app = express();
const PORT = process.env.PORT || 3001;

function getActiveGroqKey() {
  return (process.env.GROQ_API_KEY || db.getConfig('groq_api_key') || '').trim();
}

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Helper to extract client metadata (IP, Country, User Agent)
function getClientMeta(req) {
  const ip = req.headers['cf-connecting-ip'] || 
             req.headers['x-forwarded-for']?.split(',')[0].trim() || 
             req.socket.remoteAddress || 
             '127.0.0.1';
  const country = req.headers['cf-ipcountry'] || 'Local';
  const userAgent = req.headers['user-agent'] || '';
  return { ip, country, userAgent };
}

function decodeHtmlText(raw) {
  return String(raw || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeDuckDuckGoUrl(rawHref) {
  if (!rawHref) return '';
  let href = decodeHtmlText(rawHref);
  if (href.startsWith('//')) href = `https:${href}`;
  try {
    const parsed = new URL(href);
    if (parsed.hostname.includes('duckduckgo.com') && parsed.pathname.startsWith('/l/')) {
      const target = parsed.searchParams.get('uddg');
      if (target) href = target;
    }
    return /^https?:\/\//i.test(href) ? href : '';
  } catch {
    return '';
  }
}

function formatGroqError(status, errText) {
  let detail = '';
  try {
    const parsed = JSON.parse(errText);
    detail = parsed?.error?.message || '';
  } catch {
    detail = String(errText || '').trim();
  }

  if (status === 429) {
    return `Groq rate limit reached (429). Please wait a few seconds and retry, or switch models.${detail ? ` (${detail})` : ''}`;
  }
  if (status === 401) {
    return 'Groq API key is invalid or expired (401). Please update your Groq API key in the Admin Portal.';
  }
  if (status === 413) {
    return `Request too large for this Groq model (413). Try a shorter message or start a new chat.${detail ? ` (${detail})` : ''}`;
  }
  return `Groq API Error (${status}): ${detail || 'Unexpected upstream error'}`;
}

// Zero-cost DuckDuckGo Web Search Scraper
async function searchWeb(query) {
  try {
    const url = 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query);
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    if (!res.ok) return [];
    const html = await res.text();
    const sources = [];
    const titleRegex = /<a([^>]*class="[^"]*result__a[^"]*"[^>]*)>([\s\S]*?)<\/a>/g;
    const matches = [];
    let match;
    while ((match = titleRegex.exec(html)) !== null) {
      matches.push({
        attrs: match[1],
        titleHtml: match[2],
        start: match.index,
        end: match.index + match[0].length
      });
    }

    for (let i = 0; i < matches.length && sources.length < 4; i++) {
      const curr = matches[i];
      const nextStart = i + 1 < matches.length ? matches[i + 1].start : curr.end + 1500;
      const block = html.slice(curr.end, Math.min(nextStart, curr.end + 1500));
      const hrefMatch = curr.attrs.match(/href="([^"]*)"/i);
      const resultUrl = normalizeDuckDuckGoUrl(hrefMatch?.[1] || '');
      const title = decodeHtmlText(curr.titleHtml);
      const snippetMatch = block.match(/<(?:a|div|span)[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|span)>/i);
      const snippet = decodeHtmlText(snippetMatch?.[1] || '');

      if (resultUrl && (title || snippet)) {
        sources.push({
          title: title || resultUrl,
          url: resultUrl,
          snippet
        });
      }
    }
    return sources;
  } catch (err) {
    console.error('Web search error:', err);
    return [];
  }
}

// --- Authentication Middleware ---
function requireAuth(req, res, next) {
  if (!db.isAuthSetup()) {
    return res.status(401).json({ error: 'Setup required', requiresSetup: true });
  }

  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const meta = getClientMeta(req);
  const info = db.getSessionInfo(token, meta);

  if (!token || !info.valid) {
    return res.status(401).json({ error: 'Unauthorized: Session invalid or expired' });
  }

  req.currentToken = token;
  req.isDemo = info.isDemo;
  next();
}

function requireNonDemo(req, res, next) {
  if (req.isDemo) {
    return res.status(403).json({ error: 'Demo sessions cannot access Admin settings or private backups.' });
  }
  next();
}

// --- Auth Endpoints (Public) ---

app.get('/api/auth/status', (req, res) => {
  try {
    const isSetup = db.isAuthSetup();
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const meta = getClientMeta(req);
    const info = isSetup ? db.getSessionInfo(token, meta) : { valid: false, isDemo: false };
    res.json({ isSetup, authenticated: info.valid, isDemo: info.isDemo });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/setup', (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.trim().length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters long' });
    }
    const meta = getClientMeta(req);
    const session = db.setupPassword(password.trim(), meta);
    res.json({ success: true, ...session });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ error: 'Password is required' });
    }
    const meta = getClientMeta(req);
    const session = db.loginWithPassword(password.trim(), meta);
    if (!session) {
      return res.status(401).json({ error: 'Incorrect password. Access denied.' });
    }
    res.json({ success: true, ...session });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auth/demo', (req, res) => {
  try {
    const meta = getClientMeta(req);
    const session = db.createDemoSession(meta);
    res.json({ success: true, ...session });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/logout', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    db.deleteSession(token);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Admin Portal & Session Management Endpoints (Protected) ---

app.get('/api/admin/sessions', requireAuth, requireNonDemo, (req, res) => {
  try {
    const sessions = db.getAllSessions().map(s => ({
      ...s,
      isCurrent: s.token === req.currentToken,
      displayToken: s.token.slice(-6)
    }));
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/sessions/:token', requireAuth, requireNonDemo, (req, res) => {
  try {
    db.deleteSession(req.params.token);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/sessions/revoke-others', requireAuth, requireNonDemo, (req, res) => {
  try {
    db.revokeOtherSessions(req.currentToken);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/stats', requireAuth, requireNonDemo, (req, res) => {
  try {
    const stats = db.getStats();
    const hasGroqKey = !!getActiveGroqKey();
    res.json({ ...stats, hasGroqKey, envPasswordSet: !!process.env.ADMIN_PASSWORD });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/change-password', requireAuth, requireNonDemo, (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || newPassword.trim().length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters' });
    }
    db.changePassword(currentPassword, newPassword.trim());
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/admin/groq-key', requireAuth, requireNonDemo, (req, res) => {
  try {
    const { key } = req.body;
    db.setConfig('groq_api_key', (key || '').trim());
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/backup', requireAuth, requireNonDemo, (req, res) => {
  try {
    res.json(db.exportBackup());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/restore', requireAuth, requireNonDemo, (req, res) => {
  try {
    const result = db.importBackup(req.body);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Invalid backup file' });
  }
});

// --- Protected Conversations & Chat Endpoints ---

app.get('/api/conversations', requireAuth, (req, res) => {
  try {
    const list = db.getConversations(req.isDemo);
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/conversations', requireAuth, (req, res) => {
  try {
    const id = req.body.id || randomUUID();
    const title = req.body.title || 'New Chat';
    const conv = db.createConversation(id, title, req.isDemo);
    res.status(201).json(conv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/conversations/:id/messages', requireAuth, (req, res) => {
  try {
    const conv = db.getConversation(req.params.id, req.isDemo);
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    const messages = db.getMessages(req.params.id, req.isDemo);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/conversations/:id', requireAuth, (req, res) => {
  try {
    const { title } = req.body;
    const updated = db.updateConversationTitle(req.params.id, title, req.isDemo);
    if (!updated) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    res.json({ success: true, title });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/conversations/:id', requireAuth, (req, res) => {
  try {
    const deleted = db.deleteConversation(req.params.id, req.isDemo);
    if (!deleted) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/models', requireAuth, async (req, res) => {
  let ollamaModels = [];
  let ollamaOnline = false;

  try {
    const response = await fetch('http://localhost:11434/api/tags', {
      signal: AbortSignal.timeout(800)
    });
    if (response.ok) {
      const data = await response.json();
      ollamaOnline = true;
      ollamaModels = (data.models || []).map(m => ({
        id: m.name,
        name: `${m.name} (Local 100% Offline)`,
        provider: 'ollama'
      }));
    }
  } catch {}

  const groqKey = getActiveGroqKey();
  let cloudModels = [];

  if (groqKey) {
    cloudModels = [
      { id: 'openai/gpt-oss-120b', name: 'GPT-OSS 120B (Groq Cloud 800 t/s)', provider: 'groq' },
      { id: 'qwen/qwen3.8-27b', name: 'Qwen 3.8 27B (Groq Cloud)', provider: 'groq' },
      { id: 'openai/gpt-oss-20b', name: 'GPT-OSS 20B (Groq Cloud Fast)', provider: 'groq' }
    ];
  } else if (!ollamaOnline) {
    cloudModels = [
      { id: 'cloud-setup-required', name: '⚡ Configure Free Groq Key (Admin Portal)', provider: 'cloud' }
    ];
  }

  const models = [
    ...cloudModels,
    ...ollamaModels
  ];

  res.json({ models, ollamaOnline, hasGroqKey: !!groqKey });
});

// Streaming chat endpoint with Server-Sent Events (SSE) + Live Web Search + Personas
app.post('/api/chat/stream', requireAuth, async (req, res) => {
  const { conversationId, message, model = 'openai/gpt-oss-120b', webSearch = false, systemPrompt } = req.body;

  if (!conversationId || !message) {
    return res.status(400).json({ error: 'conversationId and message are required' });
  }

  // Ensure conversation exists within the caller's demo/non-demo scope
  let conv = db.getConversation(conversationId, req.isDemo);
  if (!conv) {
    if (db.conversationExists(conversationId)) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    conv = db.createConversation(conversationId, db.formatConversationTitle(message), req.isDemo);
  }

  // Save original user message in SQLite
  const userMsgId = randomUUID();
  db.addMessage(userMsgId, conversationId, 'user', message, req.isDemo);

  // Set SSE Headers for real-time word-by-word streaming
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  // Load message history from DB for context
  let history = db.getMessages(conversationId, req.isDemo).map(m => ({
    role: m.role,
    content: m.content
  }));

  // Perform Live Web Search if enabled
  if (webSearch) {
    res.write(`data: ${JSON.stringify({ searching: true })}\n\n`);
    const cleanQuery = message.replace(/\[Attached Document:[\s\S]*?```/g, '').trim().slice(0, 100);
    const sources = await searchWeb(cleanQuery || message.slice(0, 60));
    
    if (sources.length > 0) {
      res.write(`data: ${JSON.stringify({ searchResultsCount: sources.length, searchSources: sources })}\n\n`);
      const searchContext = sources.map((s, i) => `[Source ${i + 1}] ${s.title} (${s.url}): ${s.snippet}`).join('\n\n');
      const enrichedPrompt = `${message}\n\n[Real-Time Live Web Search Information]:\n${searchContext}\n\nPlease answer the user accurately using the live search findings above.`;
      
      if (history.length > 0) {
        history[history.length - 1].content = enrichedPrompt;
      }
    }
  }

  let fullResponse = '';
  const assistantMsgId = randomUUID();
  let clientClosed = false;
  let assistantSaved = false;
  const streamAbortController = new AbortController();

  const persistAssistantResponse = (emitTitleUpdate = false) => {
    if (assistantSaved || !fullResponse.trim()) return;
    assistantSaved = true;
    db.addMessage(assistantMsgId, conversationId, 'assistant', fullResponse, req.isDemo);

    const msgCount = db.getMessages(conversationId, req.isDemo).length;
    if (msgCount <= 2) {
      const title = db.formatConversationTitle(message);
      db.updateConversationTitle(conversationId, title, req.isDemo);
      if (emitTitleUpdate && !clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify({ titleUpdated: title })}\n\n`);
      }
    }
  };

  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
      streamAbortController.abort();
      persistAssistantResponse(false);
    }
  });

  // Detect if Groq cloud should be used
  const groqKey = getActiveGroqKey();
  const isGroqModel = model.startsWith('openai/') || model.startsWith('qwen/') || (!model.includes(':') && groqKey);

  // Prepend persona system prompt if provided
  const payloadMessages = systemPrompt 
    ? [{ role: 'system', content: systemPrompt }, ...history]
    : history;

  try {
    if (clientClosed) {
      if (!res.writableEnded) res.end();
      return;
    }

    if (isGroqModel && groqKey) {
      // Stream from Groq Cloud (Free 800 tokens/sec Llama 3)
      const targetModel = model === 'cloud-setup-required' ? 'openai/gpt-oss-120b' : model;
      const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${groqKey}`
        },
        body: JSON.stringify({
          model: targetModel,
          messages: payloadMessages,
          stream: true
        }),
        signal: streamAbortController.signal
      });

      if (!groqRes.ok) {
        const errText = await groqRes.text();
        throw new Error(formatGroqError(groqRes.status, errText));
      }

      const reader = groqRes.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        if (clientClosed) break;
        const { done, value } = await reader.read();
        if (done || clientClosed) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n').filter(l => l.startsWith('data: '));

        for (const line of lines) {
          const payload = line.replace('data: ', '').trim();
          if (payload === '[DONE]') break;
          try {
            const parsed = JSON.parse(payload);
            const token = parsed.choices?.[0]?.delta?.content || '';
            if (token) {
              fullResponse += token;
              if (!clientClosed && !res.writableEnded) {
                res.write(`data: ${JSON.stringify({ chunk: token })}\n\n`);
              }
            }
          } catch {}
        }
      }
    } else {
      // Stream from local Ollama
      const ollamaRes = await fetch('http://localhost:11434/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: model,
          messages: payloadMessages,
          stream: true
        }),
        signal: streamAbortController.signal
      });

      if (!ollamaRes.ok) {
        throw new Error(`Ollama responded with status: ${ollamaRes.status}. If running in cloud, configure a free Groq API key in the Admin Portal.`);
      }

      const reader = ollamaRes.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        if (clientClosed) break;
        const { done, value } = await reader.read();
        if (done || clientClosed) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n').filter(line => line.trim());

        for (const line of lines) {
          try {
            const parsed = JSON.parse(line);
            const token = parsed.message?.content || '';
            if (token) {
              fullResponse += token;
              if (!clientClosed && !res.writableEnded) {
                res.write(`data: ${JSON.stringify({ chunk: token })}\n\n`);
              }
            }
          } catch {}
        }
      }
    }

    if (clientClosed) {
      persistAssistantResponse(false);
      if (!res.writableEnded) res.end();
      return;
    }

    // Save complete assistant message to SQLite and auto-generate title on first turn
    persistAssistantResponse(true);

    if (!res.writableEnded) {
      res.write('data: [DONE]\n\n');
      res.end();
    }
  } catch (err) {
    if (clientClosed || err?.name === 'AbortError') {
      persistAssistantResponse(false);
      if (!res.writableEnded) res.end();
      return;
    }
    console.error('Streaming error:', err);
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    }
  }
});

// Serve frontend static files in production / cloud deployment (e.g. Render)
if (existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(resolve(distPath, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`BalaGPT Backend running on http://0.0.0.0:${PORT}`);
});
