// Build-time metadata contains no paths from the current user's machine.
import type { ProxyClientTarget, RelayProtocol } from '../shared/types'
import type { t as translate } from './i18n'

export const CLIENT_SPECS = {
  claudeCode: { binary: 'claude' },
  codex: { binary: 'codex' },
  claudeApp: { exe: ['claude.exe'], app: 'Claude.app', bundleId: 'com.anthropic.claudefordesktop' },
  codexApp: { exe: ['Codex.exe'], app: 'ChatGPT.app', bundleId: 'com.openai.codex' },
  cursor: { exe: ['Cursor.exe'], app: 'Cursor.app', bundleId: 'com.todesktop.230313mzl4w4u92' },
  deepseek: { binary: 'dsh' },
  deepseekApp: { exe: ['DeepSeek Harness.exe', 'deepseek-harness.exe'], app: 'DeepSeek Harness.app' },
  kiroIde: { exe: ['Kiro.exe'], app: 'Kiro.app' },
  vscode: { exe: ['Code.exe'], app: 'Visual Studio Code.app', bundleId: 'com.microsoft.VSCode' },
  workbuddy: { exe: ['WorkBuddy.exe'], app: 'WorkBuddy.app', bundleId: 'com.tencent.workbuddy.mac' },
  qoder: { exe: ['Qoder CN.exe', 'QoderCN.exe'], app: 'Qoder CN.app', bundleId: 'com.qodercn.app' },
  zcode: { exe: ['ZCode.exe'], app: 'ZCode.app', bundleId: 'dev.zcode.app' },
  kimi: { exe: ['Kimi Code.exe'], app: 'Kimi Code.app', bundleId: 'com.kimi.code.desktop' }
} satisfies Record<ProxyClientTarget, { binary: string } | { app: string; bundleId?: string; exe: [string, ...string[]] }>

export const CLIENT_ORDER = Object.keys(CLIENT_SPECS) as ProxyClientTarget[]

/**
 * 各客户端能走的协议，按优先顺序。接供应商时取供应商支持的第一个：
 *  - Claude Code、Claude 桌面版、ZCode 只会说 Anthropic Messages；
 *  - 两个 Codex 只剩 Responses（0.158 起去掉了 chat）；
 *  - VS Code、WorkBuddy、DeepSeek Harness 写的是 Chat Completions；
 *  - Qoder 两种都能配，Anthropic 优先（工具调用、思考这条路最完整）；
 *  - Kimi Code 三种都能配；Cursor++ 也支持三种协议，Chat Completions 最成熟，排第一。
 */
export const TARGET_PROTOCOLS: Record<ProxyClientTarget, RelayProtocol[]> = {
  claudeCode: ['anthropic'],
  claudeApp: ['anthropic'],
  zcode: ['anthropic'],
  codex: ['responses'],
  codexApp: ['responses'],
  kiroIde: ['anthropic', 'responses', 'openai'],
  vscode: ['openai'],
  workbuddy: ['openai'],
  deepseek: ['openai'],
  deepseekApp: ['openai'],
  qoder: ['anthropic', 'openai'],
  kimi: ['anthropic', 'responses', 'openai'],
  cursor: ['openai', 'anthropic', 'responses']
}

/** 找不到时的安装指引；手动指定的位置失效（被卸载或挪走）也会走到这里 */
export function installHints(t: typeof translate): Record<ProxyClientTarget, string> {
  return {
    // getter：每次取都按当前界面语言生成
    get claudeCode() {
      return t('proxy.installHintCli', { binary: 'claude', command: 'npm i -g @anthropic-ai/claude-code' })
    },
    get codex() {
      return t('proxy.installHintCli', { binary: 'codex', command: 'npm i -g @openai/codex' })
    },
    get claudeApp() {
      return t('proxy.installHintClaudeApp')
    },
    get codexApp() {
      return t('proxy.installHintCodexApp')
    },
    get cursor() {
      return t('proxy.installHintApp', { name: 'Cursor' })
    },
    get kiroIde() {
      return t('proxy.installHintApp', { name: 'Kiro IDE' })
    },
    get vscode() {
      return t('proxy.installHintApp', { name: 'VS Code' })
    },
    get workbuddy() {
      return t('proxy.installHintApp', { name: 'WorkBuddy' })
    },
    get qoder() {
      return t('proxy.installHintApp', { name: 'Qoder CN' })
    },
    get zcode() {
      return t('proxy.installHintApp', { name: 'ZCode' })
    },
    get kimi() {
      return t('proxy.installHintApp', { name: 'Kimi Code' })
    },
    get deepseek() {
      return t('proxy.installHintDeepseek')
    },
    get deepseekApp() {
      return t('proxy.installHintDeepseekApp')
    }
  }
}
