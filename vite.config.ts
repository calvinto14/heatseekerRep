import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const thetaProxy = {
  '/v3': {
    target: 'http://127.0.0.1:25503',
    changeOrigin: true,
  },
} as const

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { ...thetaProxy },
  },
  /** Same proxy as dev — otherwise `vite preview` / production-like runs get no `/v3` and the grid stays empty. */
  preview: {
    proxy: { ...thetaProxy },
  },
})
