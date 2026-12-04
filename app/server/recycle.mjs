// Every delete button sends files to the Windows Recycle Bin, so the user can take them back until they empty it.
import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'

const SCRIPT = `$ErrorActionPreference='Stop'
Add-Type -AssemblyName Microsoft.VisualBasic
$p=$env:TRACE_RECYCLE
if(Test-Path -LiteralPath $p -PathType Container){[Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($p,'OnlyErrorDialogs','SendToRecycleBin')}
else{[Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($p,'OnlyErrorDialogs','SendToRecycleBin')}`

/** Move a file or folder to the Recycle Bin. Throws (and keeps the file) when that fails. */
export async function recycle(target) {
  const full = path.resolve(target)
  if (!fs.existsSync(full)) return
  for (let n = 0; ; n++) { // a player that just stopped may hold the file for a moment: try again a few times
    try { return await once(full) } catch (e) { if (n >= 3) throw e; await new Promise((r) => setTimeout(r, 500)) }
  }
}

function once(full) {
  return new Promise((ok, fail) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SCRIPT],
    { windowsHide: true, timeout: 60000, env: { ...process.env, TRACE_RECYCLE: full } },
    (e) => (e || fs.existsSync(full) ? fail(new Error('丟到資源回收筒沒有成功，檔案還在原處。')) : ok())))
}
