import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import serviceWorker from './sw/plugin.js'

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  test: { environment: 'node' },
})
