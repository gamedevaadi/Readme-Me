import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Routes are split into their own chunks; the remaining shared shell is
    // ~517 kB (about 151 kB gzipped) because it carries React and Supabase.
    chunkSizeWarningLimit: 550,
  },
})
