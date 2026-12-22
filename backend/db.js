import { DatabaseSync } from 'node:sqlite';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { statSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const dbPath = resolve(__dirname, 'chat.db');

export const db = new DatabaseSync(dbPath);

// Initialize tables
db.exec(`
  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    is_demo INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    ip TEXT DEFAULT '127.0.0.1',
    country TEXT DEFAULT 'Local',
    user_agent TEXT DEFAULT '',
    device_name TEXT DEFAULT 'Unknown Device',
    last_active INTEGER DEFAULT 0,
    is_demo INTEGER DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at);
`);

// Safe column migrations for existing databases
try { db.exec("ALTER TABLE sessions ADD COLUMN ip TEXT DEFAULT '127.0.0.1'"); } catch {}
try { db.exec("ALTER TABLE sessions ADD COLUMN country TEXT DEFAULT 'Local'"); } catch {}
try { db.exec("ALTER TABLE sessions ADD COLUMN user_agent TEXT DEFAULT ''"); } catch {}
try { db.exec("ALTER TABLE sessions ADD COLUMN device_name TEXT DEFAULT 'Unknown Device'"); } catch {}
try { db.exec("ALTER TABLE sessions ADD COLUMN last_active INTEGER DEFAULT 0"); } catch {}
try { db.exec("ALTER TABLE sessions ADD COLUMN is_demo INTEGER DEFAULT 0"); } catch {}
try { db.exec("ALTER TABLE conversations ADD COLUMN is_demo INTEGER DEFAULT 0"); } catch {}

// --- Device Parser Helper ---
export function parseDevice(ua = '') {
  let os = 'Unknown OS';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Macintosh|Mac OS X/i.test(ua)) os = 'Mac';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg/i.test(ua)) browser = 'Edge';
  else if (/Chrome/i.test(ua) && !/Edg/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';
  else if (/Firefox/i.test(ua)) browser = 'Firefox';

  return `${os} (${browser})`;
}

// --- Conversation & Message Operations ---

export function getConversations(isDemo = false) {
  return db.prepare('SELECT * FROM conversations WHERE COALESCE(is_demo, 0) = ? ORDER BY updated_at DESC').all(isDemo ? 1 : 0);
}

export function getConversation(id, isDemo = false) {
  return db.prepare('SELECT * FROM conversations WHERE id = ? AND COALESCE(is_demo, 0) = ?').get(id, isDemo ? 1 : 0);
}

export function conversationExists(id) {
  return !!db.prepare('SELECT 1 FROM conversations WHERE id = ?').get(id);
}

export function createConversation(id, title = 'New Chat', isDemo = false) {
  const now = Date.now();
  db.prepare(`
    INSERT INTO conversations (id, title, created_at, updated_at, is_demo)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, title, now, now, isDemo ? 1 : 0);
  return { id, title, created_at: now, updated_at: now, is_demo: isDemo ? 1 : 0 };
}

export function updateConversationTitle(id, title, isDemo = false) {
  const now = Date.now();
  const res = db.prepare(`
    UPDATE conversations
    SET title = ?, updated_at = ?
    WHERE id = ? AND COALESCE(is_demo, 0) = ?
  `).run(title, now, id, isDemo ? 1 : 0);
  return res.changes > 0;
}

export function deleteConversation(id, isDemo = false) {
  const conv = getConversation(id, isDemo);
  if (!conv) return false;
  db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(id);
  const res = db.prepare('DELETE FROM conversations WHERE id = ? AND COALESCE(is_demo, 0) = ?').run(id, isDemo ? 1 : 0);
  return res.changes > 0;
}

export function getMessages(conversationId, isDemo = false) {
  return db.prepare(`
    SELECT m.* FROM messages m
    INNER JOIN conversations c ON c.id = m.conversation_id
    WHERE m.conversation_id = ? AND COALESCE(c.is_demo, 0) = ?
    ORDER BY m.created_at ASC
  `).all(conversationId, isDemo ? 1 : 0);
}

export function formatConversationTitle(text, maxLength = 48) {
  const normalized = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!normalized) return 'New Chat';
  if (normalized.length <= maxLength) return normalized;

  const slice = normalized.slice(0, maxLength);
  if (normalized[maxLength] === ' ') return slice.trimEnd();

  const lastSpace = slice.lastIndexOf(' ');
  return lastSpace > 0 ? slice.slice(0, lastSpace).trimEnd() : slice;
}

export function addMessage(id, conversationId, role, content, isDemo = false) {
  const now = Date.now();
  const conv = getConversation(conversationId, isDemo);
  if (!conv) {
    createConversation(conversationId, formatConversationTitle(content), isDemo);
  }

  db.prepare(`
    INSERT INTO messages (id, conversation_id, role, content, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, conversationId, role, content, now);

  db.prepare(`
    UPDATE conversations
    SET updated_at = ?
    WHERE id = ?
  `).run(now, conversationId);

  return { id, conversation_id: conversationId, role, content, created_at: now };
}

// --- Authentication & Security Operations ---

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const check = scryptSync(password, salt, 64).toString('hex');
  return timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(check, 'hex'));
}

export function isAuthSetup() {
  const row = db.prepare("SELECT value FROM config WHERE key = 'admin_password'").get();
  return !!row;
}

export function setupPassword(password, metadata = {}) {
  if (isAuthSetup()) {
    throw new Error('Password has already been configured');
  }
  const hashed = hashPassword(password);
  db.prepare("INSERT INTO config (key, value) VALUES ('admin_password', ?)").run(hashed);
  return createSession(metadata);
}

export function loginWithPassword(password, metadata = {}) {
  const row = db.prepare("SELECT value FROM config WHERE key = 'admin_password'").get();
  if (!row) {
    throw new Error('No password set up yet');
  }
  if (!verifyPassword(password, row.value)) {
    return null;
  }
  return createSession(metadata);
}

export function changePassword(currentPassword, newPassword) {
  const row = db.prepare("SELECT value FROM config WHERE key = 'admin_password'").get();
  if (!row || !verifyPassword(currentPassword, row.value)) {
    throw new Error('Current password is incorrect');
  }
  const newHashed = hashPassword(newPassword);
  db.prepare("UPDATE config SET value = ? WHERE key = 'admin_password'").run(newHashed);
}

export function createSession(metadata = {}) {
  const token = randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAt = now + 30 * 24 * 60 * 60 * 1000; // 30 days
  const ip = metadata.ip || '127.0.0.1';
  const country = metadata.country || 'Local';
  const ua = metadata.userAgent || '';
  const deviceName = parseDevice(ua);

  db.prepare(`
    INSERT INTO sessions (token, created_at, expires_at, ip, country, user_agent, device_name, last_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(token, now, expiresAt, ip, country, ua, deviceName, now);

  return { token, expiresAt, deviceName, ip, country };
}

export function createDemoSession(metadata = {}) {
  const token = randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAt = now + 2 * 60 * 60 * 1000; // 2-hour sandboxed demo session
  const ip = metadata.ip || '127.0.0.1';
  const country = metadata.country || 'Demo';
  const ua = metadata.userAgent || '';
  const deviceName = `Recruiter Demo (${parseDevice(ua)})`;

  db.prepare(`
    INSERT INTO sessions (token, created_at, expires_at, ip, country, user_agent, device_name, last_active, is_demo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(token, now, expiresAt, ip, country, ua, deviceName, now);

  return { token, expiresAt, deviceName, ip, country, isDemo: true };
}

export function getSessionInfo(token, metadata = {}) {
  if (!token) return { valid: false, isDemo: false };
  const row = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
  if (!row) return { valid: false, isDemo: false };
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return { valid: false, isDemo: false };
  }

  // Update last_active
  const now = Date.now();
  if (metadata.ip || metadata.userAgent) {
    const ip = metadata.ip || row.ip;
    const country = metadata.country || row.country;
    const ua = metadata.userAgent || row.user_agent;
    const deviceName = row.is_demo ? `Recruiter Demo (${parseDevice(ua)})` : parseDevice(ua);
    db.prepare(`
      UPDATE sessions
      SET last_active = ?, ip = ?, country = ?, device_name = ?
      WHERE token = ?
    `).run(now, ip, country, deviceName, token);
  } else {
    db.prepare('UPDATE sessions SET last_active = ? WHERE token = ?').run(now, token);
  }

  return { valid: true, isDemo: !!row.is_demo };
}

export function validateSession(token, metadata = {}) {
  return getSessionInfo(token, metadata).valid;
}

export function getAllSessions() {
  return db.prepare('SELECT token, created_at, expires_at, ip, country, device_name, last_active FROM sessions ORDER BY last_active DESC').all();
}

export function deleteSession(token) {
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
}

export function revokeOtherSessions(currentToken) {
  if (currentToken) {
    db.prepare('DELETE FROM sessions WHERE token != ?').run(currentToken);
  }
}

export function getConfig(key) {
  const row = db.prepare('SELECT value FROM config WHERE key = ?').get(key);
  return row ? row.value : null;
}

export function setConfig(key, value) {
  db.prepare(`
    INSERT INTO config (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, value);
}

export function getStats() {
  const convCount = db.prepare('SELECT COUNT(*) as count FROM conversations').get().count;
  const msgCount = db.prepare('SELECT COUNT(*) as count FROM messages').get().count;
  const sessionCount = db.prepare('SELECT COUNT(*) as count FROM sessions').get().count;
  
  let dbSize = 0;
  try {
    const stats = statSync(dbPath);
    dbSize = (stats.size / 1024).toFixed(1); // KB
  } catch {}

  return {
    conversations: convCount,
    messages: msgCount,
    activeSessions: sessionCount,
    databaseSizeKB: dbSize,
    databasePath: dbPath
  };
}

export function exportBackup() {
  const conversations = db.prepare('SELECT id, title, created_at, updated_at FROM conversations WHERE COALESCE(is_demo, 0) = 0 ORDER BY created_at ASC').all();
  const convIds = new Set(conversations.map(c => c.id));
  const messages = db.prepare('SELECT id, conversation_id, role, content, created_at FROM messages ORDER BY created_at ASC').all()
    .filter(m => convIds.has(m.conversation_id));
  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    conversations,
    messages
  };
}

export function importBackup(payload) {
  const conversations = Array.isArray(payload?.conversations) ? payload.conversations : [];
  const messages = Array.isArray(payload?.messages) ? payload.messages : [];
  const insertConv = db.prepare(`
    INSERT OR IGNORE INTO conversations (id, title, created_at, updated_at, is_demo)
    VALUES (?, ?, ?, ?, 0)
  `);
  const insertMsg = db.prepare(`
    INSERT OR IGNORE INTO messages (id, conversation_id, role, content, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  let importedConversations = 0;
  let importedMessages = 0;

  db.exec('BEGIN');
  try {
    for (const c of conversations) {
      if (!c?.id || !c?.title) continue;
      const res = insertConv.run(c.id, String(c.title).slice(0, 120), Number(c.created_at) || Date.now(), Number(c.updated_at) || Date.now());
      importedConversations += res.changes || 0;
    }
    for (const m of messages) {
      if (!m?.id || !m?.conversation_id || !m?.role || typeof m?.content !== 'string') continue;
      const res = insertMsg.run(m.id, m.conversation_id, m.role, m.content, Number(m.created_at) || Date.now());
      importedMessages += res.changes || 0;
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { importedConversations, importedMessages };
}

// Seed admin password on fresh database initialization (set ADMIN_PASSWORD in Render env vars)
if (!isAuthSetup()) {
  const defaultPass = process.env.ADMIN_PASSWORD || '12345';
  const hashed = hashPassword(defaultPass);
  db.prepare("INSERT INTO config (key, value) VALUES ('admin_password', ?)").run(hashed);
}

// Seed Groq API key from environment variable only (never hardcode secrets in git)
if (!getConfig('groq_api_key') && process.env.GROQ_API_KEY) {
  setConfig('groq_api_key', process.env.GROQ_API_KEY);
}
