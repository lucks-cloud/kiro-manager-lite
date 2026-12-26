// 管理工具检测、平台安装方式与本次运行的 Crew 提示状态。
import { t, type MessageKey } from '@/i18n'
import type { KiroLoginMode, KiroToolsInstallInfo } from '@shared/types'

const DOWNLOADS_URL = 'https://kiro.dev/downloads/'

export interface InstallGuide {
  /** 在哪个终端里跑 */
  shell: string
  command?: string
  /** 桌面版安装步骤或命令的补充说明。 */
  note?: string
  url: string
}

/**
 * kiro-cli 安装方法。macOS / Linux 出自 kiro.dev 下载页；
 * Windows 取自官方脚本 https://cli.kiro.dev/install.ps1 头部的 Usage
 * （下载 MSI 静默安装；实测 3.1.0 落在 %LOCALAPPDATA%\kiro-cli\）。
 */
export function kiroCliGuide(platform: string): InstallGuide {
  if (platform === 'win32') {
    return {
      shell: 'PowerShell',
      command: 'irm https://cli.kiro.dev/install.ps1 | iex',
      note: t('accountIo.cliWinNote'),
      url: DOWNLOADS_URL
    }
  }
  return { shell: t('accountIo.shellTerminal'), command: 'curl -fsSL https://cli.kiro.dev/install | bash', url: DOWNLOADS_URL }
}

/** Kiro Crew 安装方法，出自 KiroCrew 安装文档 */
export function crewGuide(): InstallGuide {
  return { shell: '', note: t('accountIo.crewDesktopNote'), url: DOWNLOADS_URL }
}

/** 登录结束后在弹窗里展示的结果，排版与切号结果弹窗（SwitchResultModal）一致 */
export interface CliLoginOutcome {
  status: 'success' | 'warning' | 'error'
  title: string
  /** 标题下的一句话，账号名加粗 */
  lead?: MessageKey
  /** 色块提示条 */
  alert?: { type: 'success' | 'warning' | 'error'; message: string; description?: string }
  /** 明细里的文件路径（凭证库、原凭证备份），可复制或打开所在目录 */
  paths: { label: string; path: string }[]
  /** 底部灰色小字 */
  tip?: string
}

/** 记录用户在本次运行中已确认跳过 Crew 安装。 */
let crewSkipped = false

export function skipCrewPrompt(): void {
  crewSkipped = true
}

export function toolsReady(info: KiroToolsInstallInfo, mode: KiroLoginMode): boolean {
  if (mode === 'crew') return info.crew.installed
  return info.kiroCli.installed && info.kiroCli.dbExists && (mode === 'cli' || info.crew.installed || crewSkipped)
}

/** 调主进程检测；失败时抛出错误原文，由弹窗显示失败态 */
export async function detectKiroTools(fresh: boolean, mode: KiroLoginMode): Promise<KiroToolsInstallInfo> {
  const res = await window.api.getKiroToolsInstall(fresh, mode)
  if (!res.success || !res.data) throw new Error(res.error || t('accountIo.detectFailed'))
  return res.data
}
