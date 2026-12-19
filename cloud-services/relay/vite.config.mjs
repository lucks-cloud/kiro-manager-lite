import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/admin/',
  publicDir: false,
  plugins: [react()],
  build: {
    manifest: true,
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: {
        login: 'web/login/index.jsx',
        overview: 'web/console/Overview.jsx',
        records: 'web/console/Records.jsx',
        proxy: 'web/console/Proxy.jsx'
      }
    }
  }
})
