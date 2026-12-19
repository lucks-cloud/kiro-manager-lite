// 一键接入的客户端元信息：本地反代与 API反代两个页面 的接入面板共用，反代页的「重新生成 Key」确认也要用名字
//
// 名字、厂商、官网都是品牌名或网址，不翻译，所以可以是模块顶层的普通常量；
// 需要翻译的文案（重启提示等）留在 ClientSetupPanel 里按 getter 取。
import type { ProxyClientTarget, RelayProtocol } from '@shared/types'

/**
 * 客户端元信息。
 *
 * 名字、厂商、官网：卡片上只显示「提供商：厂商」，官网放在详情弹窗里点；
 * 改哪些文件在详情弹窗的「配置文件」里一目了然，不用再配一段说明。
 * 命令行版和桌面版同名时靠所在分组区分，桌面版不再挂「桌面版」后缀。
 */
export const CLIENT_META: Record<ProxyClientTarget, { name: string; vendor: string; site: string }> = {
  claudeCode: {
    name: 'Claude Code CLI',
    vendor: 'Anthropic',
    site: 'https://claude.com/product/claude-code'
  },
  codex: {
    name: 'Codex CLI',
    vendor: 'OpenAI',
    site: 'https://developers.openai.com/codex/cli'
  },
  codexApp: {
    name: 'Codex',
    vendor: 'OpenAI',
    site: 'https://openai.com/codex'
  },
  claudeApp: {
    name: 'Claude Code',
    vendor: 'Anthropic',
    site: 'https://claude.ai/download'
  },
  kiroIde: { name: 'Kiro IDE', vendor: 'AWS', site: 'https://kiro.dev/' },
  vscode: {
    name: 'VS Code',
    vendor: 'Microsoft',
    site: 'https://code.visualstudio.com'
  },
  deepseek: {
    name: 'DeepSeek Harness Web',
    vendor: 'DeepSeek',
    // Web 版就是开源仓库里的 dsh，安装和用法都在 README 里
    site: 'https://github.com/deepseek-ai/deepseek-harness'
  },
  deepseekApp: {
    name: 'DeepSeek Harness',
    vendor: 'DeepSeek',
    site: 'https://deepseek.com/harness'
  },
  workbuddy: {
    name: 'WorkBuddy',
    vendor: 'Tencent',
    site: 'https://www.workbuddy.cn'
  },
  qoder: {
    name: 'Qoder CN',
    vendor: 'Alibaba',
    site: 'https://qoder.com.cn'
  },
  cursor: {
    name: 'Cursor',
    vendor: 'Anysphere',
    site: 'https://cursor.com'
  },
  zcode: {
    name: 'ZCode',
    vendor: 'Z.ai',
    site: 'https://zcode.z.ai'
  },
  kimi: {
    name: 'Kimi Code',
    vendor: 'Moonshot AI',
    site: 'https://www.kimi.com/code'
  }
}

/** 命令行客户端：没有常驻进程，「打开」一律是开新终端跑启动命令 */
export const CLI_TARGETS: readonly ProxyClientTarget[] = ['claudeCode', 'codex', 'deepseek']

/** 能由本应用代为启动的客户端：图形界面的退出再拉起，命令行的开新终端跑启动命令 */
export const OPENABLE: readonly ProxyClientTarget[] = [
  'kiroIde',
  'vscode',
  'claudeCode',
  'deepseek',
  'codex',
  'claudeApp',
  'codexApp',
  'cursor',
  'deepseekApp',
  'workbuddy',
  'qoder',
  'zcode',
  'kimi'
]

/** 协议的显示名：都是协议名，不翻译 */
export const RELAY_PROTOCOL_LABEL: Record<RelayProtocol, string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI Chat',
  responses: 'OpenAI Responses'
}

/**
 * 每个客户端接 API反代时能用的协议，任一满足即可。
 *
 * 只用于「当前供应商不支持」时说明缺哪种协议；能不能接以主进程算出的 relaySupported 为准，
 * 这里和主进程各写一份是因为说明文字只有界面需要。客户端本身只会说这几种协议：
 * Claude 系只认 Anthropic Messages，Codex 只认 Responses，其余多是 OpenAI Chat。
 */
export const CLIENT_RELAY_PROTOCOLS: Record<ProxyClientTarget, readonly RelayProtocol[]> = {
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
  kimi: ['anthropic', 'openai', 'responses'],
  cursor: ['anthropic', 'openai', 'responses']
}
