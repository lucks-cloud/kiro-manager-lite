import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/admin/',
  publicDir: false,
  plugins: [react()],
  // 「关于」页和侧栏显示的构建时间，用来区分同一版本号的不同镜像
  define: { __KIRO_BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  build: {
    manifest: true,
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: {
        login: 'web/login/index.jsx',
        overview: 'web/console/Overview.jsx',
        records: 'web/console/Records.jsx',
        proxy: 'web/console/Proxy.jsx',
        audit: 'web/console/Audit.jsx',
        about: 'web/console/About.jsx'
      }
    }
  }
})
