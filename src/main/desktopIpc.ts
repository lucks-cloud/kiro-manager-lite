import { app, clipboard, dialog, shell, type BrowserWindow, type SaveDialogOptions } from 'electron'
import { writeFile } from 'fs/promises'
import { getLogDir, queryLogs, exportLogs } from './logger'
import { ensureBackupDir } from './store'
import { handle, ok } from './ipcCore'
import { revealExported } from './ipc'
import { buildXlsx, buildZip } from './xlsxWriter'
import { t } from './i18n'
import { setTraySnapshot } from './tray'
import type { ExportBundle, XlsxSheet, LogQuery, TraySnapshot } from '../shared/types'

export function registerDesktopIpc(getWindow: () => BrowserWindow | null): void {
  handle('tray:sync', (event, data: TraySnapshot) => {
    const win = getWindow()
    if (win && event.sender === win.webContents && event.senderFrame === event.sender.mainFrame) setTraySnapshot(data)
    return ok()
  })

  // 文件导入导出
  /** 保存对话框的类型筛选：与文件名扩展名一致的那一项排在最前 */
  function exportFilters(filename: string): { name: string; extensions: string[] }[] {
    const known = [
      { name: 'JSON', extensions: ['json'] },
      { name: t('service.filterLog'), extensions: ['log'] },
      { name: t('service.filterText'), extensions: ['txt'] },
      { name: 'CSV', extensions: ['csv'] },
      { name: t('service.filterExcel'), extensions: ['xlsx'] }
    ]
    const ext = filename.split('.').pop()?.toLowerCase() ?? ''
    const matched = known.filter((f) => f.extensions.includes(ext))
    const rest = known.filter((f) => !f.extensions.includes(ext))
    return [...matched, ...rest, { name: t('service.filterAllFiles'), extensions: ['*'] }]
  }

  /**
   * 弹保存对话框 → 写文件 → 在文件管理器里定位，返回保存路径；用户取消返回 null。
   * 内容由 build 在用户选好位置之后才生成（zip / xlsx 组装有开销，取消时不必白做）。
   * 字符串按 utf-8 写，Buffer 原样写。
   */
  async function saveViaDialog(
    options: SaveDialogOptions,
    build: () => string | Buffer
  ): Promise<string | null> {
    const result = await dialog.showSaveDialog(getWindow()!, options)
    if (result.canceled || !result.filePath) return null
    const data = build()
    if (typeof data === 'string') await writeFile(result.filePath, data, 'utf-8')
    else await writeFile(result.filePath, data)
    revealExported(result.filePath)
    return result.filePath
  }

  async function saveText(content: string, filename: string) {
    const saved = await saveViaDialog(
      {
        title: filename.endsWith('.log') ? t('service.exportLogTitle') : t('service.exportAccountsTitle'),
        defaultPath: filename,
        // 匹配文件名扩展名的类型必须排在首位，否则 macOS 会按第一项再追加一次扩展名
        filters: exportFilters(filename)
      },
      () => content
    )
    if (!saved) return ok({ saved: false })
    return ok({ saved: true, path: saved })
  }
  handle('file:export', (_e, content: string, filename: string) => saveText(content, filename))

  // 打包导出：把多个文件塞进一个 zip 再落盘
  handle('file:export-zip', async (_e, bundle: ExportBundle, filename: string) => {
    const entries = bundle.files ?? []
    if (!entries.length) throw new Error(t('service.nothingToZip'))

    const saved = await saveViaDialog(
      {
        title: t('service.exportZipTitle'),
        defaultPath: filename,
        filters: [
          { name: t('service.filterZip'), extensions: ['zip'] },
          { name: t('service.filterAllFiles'), extensions: ['*'] }
        ]
      },
      () => buildZip(entries)
    )
    if (!saved) return ok({ saved: false })
    return ok({ saved: true, path: saved, count: entries.length })
  })

  // xlsx 是二进制 zip，走不了上面的 utf-8 通道；渲染层只传结构化数据，落盘前在主进程组装
  handle('file:export-xlsx', async (_e, sheet: XlsxSheet, filename: string) => {
    const saved = await saveViaDialog(
      { title: t('service.exportSheetTitle'), defaultPath: filename, filters: exportFilters(filename) },
      () => buildXlsx(sheet)
    )
    if (!saved) return ok({ saved: false })
    return ok({ saved: true, path: saved })
  })

  /* 在主进程等待剪贴板写入完成，再向渲染进程返回结果。 */
  handle('clipboard:write', async (_e, text: string) => {
    await clipboard.writeText(typeof text === 'string' ? text : String(text ?? ''))
    return ok()
  })
  // 读剪贴板同理只能在主进程做（批量查询的「粘贴」按钮）
  handle('clipboard:read', async () => ok(await clipboard.readText()))

  handle('app:show-path', (_e, target: 'store' | 'backup' | 'logs') => {
    const paths = { store: app.getPath('userData'), backup: ensureBackupDir(), logs: getLogDir() }
    shell.openPath(paths[target] ?? paths.store)
    return ok()
  })

  handle('log:query', (_e, query: LogQuery) => ok(queryLogs(query)))

  // 在主进程保存，避免把整份日志传到界面再传回来。无文件名的旧调用仍返回文本。
  handle('log:export', async (_e, query: LogQuery, filename?: string) => {
    if (filename == null) return ok({ content: exportLogs(query) })
    if (typeof filename !== 'string' || filename.length > 255 || !/^kiro-logs-[A-Za-z0-9_-]+[.]log$/.test(filename)) {
      throw Error('Invalid log file name')
    }
    const content = exportLogs(query)
    return content ? saveText(content, filename) : ok({ saved: false, empty: true })
  })

  // 渲染进程确认退出后真正退出。before-quit 会先置位退出标记，
  // 所以窗口 close 监听里的「最小化到托盘」不会把这次退出拦下来
  handle('app:quit', () => {
    app.quit()
    return ok()
  })
}
