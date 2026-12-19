import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './ClientIcon.css'
import chatgptSvg from '@/assets/agents/chatgpt.svg?raw'
import claudeSvg from '@/assets/agents/claude.svg?raw'
import cursorSvg from '@/assets/agents/cursor.svg?raw'
import kiroSvg from '@/assets/agents/kiro.svg?raw'
import vscodeSvg from '@/assets/agents/vscode.svg?raw'
import deepseekSvg from '@/assets/agents/deepseek.svg?raw'
// WorkBuddy 取自它 app.asar 里的官方图标，内部 id 加了 wb- 前缀：
// 多个 SVG 内联进同一页面时 id 是全局的，撞名会让渐变、裁剪串到别的图标上
import workbuddySvg from '@/assets/agents/workbuddy.svg?raw'
// Qoder 是单色图标，写的 currentColor，跟随主题明暗
import qoderSvg from '@/assets/agents/qoder.svg?raw'
// ZCode 同样是单色 currentColor
import zcodeSvg from '@/assets/agents/zcode.svg?raw'
// Kimi Code 官网的字标「KIMI ‹Code›」是横幅，缩到卡片尺寸看不清；取其中的 K 和蓝色尖括号拼成方形，K 用 currentColor
import kimiSvg from '@/assets/agents/kimi.svg?raw'
import type { ProxyClientTarget } from '@shared/types'

type Props = {
  target: ProxyClientTarget
  size?: number
}

/** 一个产品一个图标：两个 Codex 共用 ChatGPT 的标志，两个 Claude、两个 DeepSeek 同理 */
const ICONS: Record<ProxyClientTarget, string> = {
  claudeCode: claudeSvg,
  claudeApp: claudeSvg,
  codex: chatgptSvg,
  codexApp: chatgptSvg,
  cursor: cursorSvg,
  kiroIde: kiroSvg,
  vscode: vscodeSvg,
  deepseek: deepseekSvg,
  deepseekApp: deepseekSvg,
  workbuddy: workbuddySvg,
  qoder: qoderSvg,
  zcode: zcodeSvg,
  kimi: kimiSvg
}

export default observer(function ClientIcon(props: Props) {
  const svg = useDerived(() => ICONS[props.target], [props.target])
  const px = useDerived(() => `${props.size ?? 18}px`, [props.size])
  return (
    <span
      dangerouslySetInnerHTML={{ __html: svg.value }}
      className="client-icon"
      style={{
        width: px.value,
        height: px.value
      }}
    />
  )
})
