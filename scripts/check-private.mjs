// GitHub guard: stops a commit that would put private things on the public repository.
// Runs as the pre-commit hook (scripts/githooks/pre-commit) on the staged files; `node scripts/check-private.mjs --all`
// checks every tracked file instead (use it before switching a repository to public or pushing a big change).
// Blocks: the user's own files, app data (database, voice samples, logins), and anything that looks like a key or token.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const all = process.argv.includes('--all')
const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
const files = (all ? git('ls-files') : git('diff', '--cached', '--name-only', '--diff-filter=ACMR')).split('\n').filter(Boolean)

// paths that are private no matter what is inside
const PRIVATE_PATHS = [
  [/^我的檔案\//, '你自己的檔案（我的檔案）'],
  [/^data\//, 'App 資料（資料庫、聲音、作品）'],
  [/(^|\/)(accounts|edge-profile)\//, '登入資料或瀏覽器資料'],
  [/(^|\/)(voice|voices)\/.*\.(wav|mp3|m4a|flac)$/i, '聲音樣本'],
  [/(^|\/)ref\.wav$/i, '聲音樣本'],
  [/\.(db|sqlite|db-wal|db-shm)$/i, '資料庫'],
  [/(^|\/)(\.env(\..*)?|auth\.json|credentials?\.json|\.credentials\.json|settings\.local\.json)$/i, '金鑰或登入檔'],
  [/\.(pem|key|pfx|p12)$/i, '金鑰檔'],
]
// text that looks like a secret (checked only in text files under 2 MB)
const SECRETS = [
  [/sk-ant-[A-Za-z0-9_-]{20,}/, 'Anthropic API Key'],
  [/sk-(proj-)?[A-Za-z0-9_-]{32,}/, 'OpenAI API Key'],
  [/gh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub Token'],
  [/AIza[0-9A-Za-z_-]{35}/, 'Google API Key'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, '私密金鑰'],
  [/"(refresh_token|access_token|id_token)"\s*:\s*"[^"]{20,}"/, '登入 Token'],
]
const TEXT = /\.(m?js|cjs|ts|tsx|json|md|txt|html|css|ps1|cmd|bat|py|toml|ya?ml|env|ini|cfg|csv)$/i
const MAX_MB = 95 // GitHub refuses files over 100 MB

const problems = []
for (const f of files) {
  const hit = PRIVATE_PATHS.find(([re]) => re.test(f))
  if (hit) { problems.push(`${f}  ←  ${hit[1]}`); continue }
  if (!fs.existsSync(f)) continue
  const size = fs.statSync(f).size
  if (size > MAX_MB * 1024 * 1024) problems.push(`${f}  ←  檔案太大（${Math.round(size / 1048576)} MB，GitHub 上限 100 MB）`)
  if (!TEXT.test(f) || size > 2 * 1024 * 1024) continue
  const text = all ? fs.readFileSync(f, 'utf8') : git('show', ':' + f)
  for (const [re, what] of SECRETS) if (re.test(text)) problems.push(`${f}  ←  看起來有 ${what}`)
}

if (problems.length) {
  console.error('\n[TRACE 防護] 這些檔案不能放上公開的 GitHub：')
  for (const p of problems) console.error('  ✗ ' + p)
  console.error('\n請把它們移出這次提交（git restore --staged <檔名>），或加進 .gitignore。\n如果確定是誤判（例如文件裡的假範例），請跟 AI 說明，不要直接跳過檢查。\n')
  process.exit(1)
}
if (all) console.log(`[TRACE 防護] 檢查了 ${files.length} 個檔案，沒有發現私人檔案或金鑰。`)
