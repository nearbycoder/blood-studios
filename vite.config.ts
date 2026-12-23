import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      ignored: [
        '**/.studio/**',
        '**/.models/**',
        '**/.tools/**',
        '**/exports/**',
        '**/dist/**',
        '**/.blood/**',
      ],
    },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 760 },
})
