// TRACE local database (built-in node:sqlite, no native addon to build).
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

// Data lives outside OneDrive (a synced folder can lock SQLite files). After the user has run the move script
// (scripts/move-app-data.ps1) the data sits in the repo's data/ (not in a synced folder), so the app and AI sessions see the same files:
// Windows gives apps like Claude desktop a private copy of AppData, which made the two disagree.
const LOCAL = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TRACE')
const MOVED = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data')
export const DATA_DIR = process.env.TRACE_DATA_DIR || (fs.existsSync(path.join(MOVED, 'trace.db')) ? MOVED : LOCAL)
// Machine-private things stay out of the repo: AI account logins, and the AI work folder (inside the repo the
// AI CLIs would load this project's rulebook and spend extra tokens on every call).
export const LOCAL_DIR = process.env.TRACE_DATA_DIR || LOCAL
export const ACCOUNTS_DIR = path.join(LOCAL_DIR, 'accounts')
export const FILES_DIR = path.join(DATA_DIR, 'files')
export const TRASH_DIR = path.join(DATA_DIR, 'trash')
export const WORK_DIR = path.join(LOCAL_DIR, 'work') // empty folder the AI CLIs run in: no rulebook, no memory, no project settings
for (const d of [DATA_DIR, FILES_DIR, TRASH_DIR, WORK_DIR]) fs.mkdirSync(d, { recursive: true })

export const db = new DatabaseSync(path.join(DATA_DIR, 'trace.db'))
db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS calls (
  id INTEGER PRIMARY KEY, task TEXT, provider TEXT, account TEXT, model TEXT,
  input_tokens INTEGER, output_tokens INTEGER, cache_read INTEGER, cache_write INTEGER,
  cost_reported REAL, duration_ms INTEGER, status TEXT, error TEXT, prompt_hash TEXT, files TEXT,
  flags TEXT, created_at TEXT DEFAULT (datetime('now','localtime')));
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT, status TEXT DEFAULT '進行中',
  created_at TEXT DEFAULT (datetime('now','localtime')), updated_at TEXT DEFAULT (datetime('now','localtime')));
CREATE TABLE IF NOT EXISTS refs (
  id INTEGER PRIMARY KEY, name TEXT, type TEXT, stored TEXT, hash TEXT UNIQUE, size INTEGER, project_id INTEGER,
  analysis TEXT, analyzed_at TEXT, deleted INTEGER DEFAULT 0, added_at TEXT DEFAULT (datetime('now','localtime')));
CREATE TABLE IF NOT EXISTS knowledge (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, category TEXT, rule TEXT, observed TEXT, inferred TEXT, unknown TEXT,
  notes TEXT, source_ref INTEGER, source_where TEXT,
  created_at TEXT DEFAULT (datetime('now','localtime')), updated_at TEXT DEFAULT (datetime('now','localtime')));
CREATE TABLE IF NOT EXISTS outputs (
  id INTEGER PRIMARY KEY, project_id INTEGER, title TEXT, kind TEXT, brief TEXT, content TEXT, knowledge_ids TEXT,
  evaluation TEXT, call_id INTEGER, created_at TEXT DEFAULT (datetime('now','localtime')));
CREATE TABLE IF NOT EXISTS analysis_cache (
  key TEXT PRIMARY KEY, ref_hash TEXT, provider TEXT, model TEXT, analysis TEXT, call_id INTEGER,
  created_at TEXT DEFAULT (datetime('now','localtime')));
CREATE TABLE IF NOT EXISTS chat (
  id INTEGER PRIMARY KEY, role TEXT, text TEXT, call_id INTEGER, created_at TEXT DEFAULT (datetime('now','localtime')));
`)

// per-step model: model_<provider>_<step>, e.g. model_claude_deck_content (empty = the provider's default model)
export const STEP_MODEL_KEY = /^model_(claude|codex)_(analyze|deck_outline|deck_content|deck_directions|deck_fix|video_script)$/
// accounts: JSON list of extra logins kept in their own folders (CLAUDE_CONFIG_DIR / CODEX_HOME); account_<provider> = active id ('' = the CLI's default login)
export const ACCOUNT_KEYS = new Set(['accounts', 'account_claude', 'account_codex'])
const DEFAULTS = { provider: 'claude', model_claude: '', model_codex: '', chat_provider: '', model_ollama: '', theme: 'auto', motion: 'on' }
try { db.exec('ALTER TABLE calls ADD COLUMN pid INTEGER') } catch { /* already there */ }
for (const col of ['conv INTEGER DEFAULT 1', 'items TEXT', 'plan TEXT']) { try { db.exec(`ALTER TABLE chat ADD COLUMN ${col}`) } catch { /* already there */ } }
for (const col of ['skeleton', 'outline']) { try { db.exec(`ALTER TABLE outputs ADD COLUMN ${col} TEXT`) } catch { /* already there */ } }

export function getSettings() {
  const out = { ...DEFAULTS }
  for (const r of db.prepare('SELECT key, value FROM settings').all()) out[r.key] = r.value
  return out
}
export function setSettings(obj) {
  const st = db.prepare('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
  for (const [k, v] of Object.entries(obj)) if (k in DEFAULTS || STEP_MODEL_KEY.test(k) || ACCOUNT_KEYS.has(k)) st.run(k, String(v ?? '').trim().slice(0, k === 'accounts' ? 20000 : 80))
  return getSettings()
}
export const all = (sql, ...a) => db.prepare(sql).all(...a)
export const get = (sql, ...a) => db.prepare(sql).get(...a)
export const run = (sql, ...a) => db.prepare(sql).run(...a)
