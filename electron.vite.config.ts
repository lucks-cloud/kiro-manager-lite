import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import dayjs from 'dayjs'

// 构建时间与文件名使用同一时间点，便于定位用户反馈的版本。
const builtAt = dayjs()
const buildStamp = builtAt.format('YYYYMMDDHHmmss')

// electron-store 为 ESM，随主进程打包。运行时外置依赖由 electron-builder 一同分发。
export default defineConfig({
  main: {
    build: {
      minify: 'oxc',
      rolldownOptions: {
        input: { index: resolve(__dirname, 'src/main/index.ts') }
      }
    }
  },
  preload: {
    build: {
      minify: 'oxc',
      rolldownOptions: {
        input: {
          index: resolve(__dirname, 'src/preload/index.ts'),
          trayPanel: resolve(__dirname, 'src/preload/trayPanel.ts'),
          // 内置浏览器工具条与主窗口的预加载脚本隔离。
          portalBar: resolve(__dirname, 'src/preload/portalBar.ts')
        }
      }
    }
  },
  renderer: {
    resolve: {
      alias: {
        '@': resolve('src/renderer/src'),
        '@shared': resolve('src/shared')
      }
    },
    plugins: [
      react(),
      {
        name: 'build-time',
        transformIndexHtml() {
          return [{ tag: 'meta', attrs: { name: 'build-time', content: builtAt.format('YYYY-MM-DD HH:mm:ss') } }]
        }
      }
    ],
    base: './',
    build: {
      minify: 'oxc',
      rolldownOptions: {
        // 调试输出可以移除，保留供主进程采集的 info、warn 和 error。
        treeshake: { manualPureFunctions: ['console.log', 'console.debug', 'console.trace'] },
        output: {
          // 按首屏静态依赖合并碎片。大小按压缩前的模块估算，路由和弹窗继续按需加载。
          codeSplitting: {
            groups: [{ name: 'shell', test: /[\\/]src[\\/]renderer[\\/]src[\\/]main\.tsx$/, maxSize: 1_500_000 }]
          },
          entryFileNames: `assets/[name]-[hash]-${buildStamp}.js`,
          chunkFileNames: `assets/[name]-[hash]-${buildStamp}.js`,
          assetFileNames: `assets/[name]-[hash]-${buildStamp}.[ext]`
        }
      }
    }
  }
})
