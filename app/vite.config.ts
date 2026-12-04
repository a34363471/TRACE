import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev: Vite serves the UI on 5321 and forwards /api, /files and /export to the TRACE server on 5320.
export default defineConfig({
  plugins: [react()],
  server: { port: 5321, strictPort: true, proxy: { '/api': 'http://127.0.0.1:5320', '/files': 'http://127.0.0.1:5320', '/export': 'http://127.0.0.1:5320', '/archive/': 'http://127.0.0.1:5320' } },
})
