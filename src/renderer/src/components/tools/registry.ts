/**
 * 常用工具清单：工具首页的卡片网格与各工具的二级页面路由都从这里生成。
 *
 * 加一个工具只需在 TOOLS 里加一项：卡片、路由（/tools/<id>）、标题栏标题、导航高亮都会跟着有。
 * 工具正文按需加载：进入二级页面才挂载，像出站域名统计的轮询、网络检测的测速，
 * 只在打开那个工具时才运行，离开即停。
 */
import type { AsyncComponentLoader, Component } from 'vue'
import {
  CalculatorOutlined,
  GlobalOutlined,
  IdcardOutlined,
  TagsOutlined,
  ThunderboltOutlined,
  WifiOutlined
} from '@ant-design/icons-vue'
import { t } from '@/i18n'

interface ToolEntry {
  /** 路由段：/tools/<id>；路由名见 toolRouteName */
  id: string
  /** 卡片标题，也是二级页面的标题栏标题 */
  title: string
  /** 卡片上的一行简介，放不下时省略号截断，悬停看全文 */
  desc: string
  icon: Component
  /** 图标圆底的颜色，明暗主题下都用白色图标 */
  color: string
  /** 二级页面的正文（工具卡片本体） */
  load: AsyncComponentLoader
}

export const TOOLS: readonly ToolEntry[] = [
  {
    id: 'auto-approve',
    get title() {
      return t('tools.autoApproveTitle')
    },
    get desc() {
      return t('tools.autoApproveDesc')
    },
    icon: ThunderboltOutlined,
    color: '#fa8c16',
    load: () => import('@/components/tools/ShellAutoApproveCard.vue')
  },
  {
    id: 'machine-id',
    get title() {
      return t('tools.machineIdTitle')
    },
    get desc() {
      return t('tools.machineIdDesc')
    },
    icon: IdcardOutlined,
    color: '#1677ff',
    load: () => import('@/components/tools/MachineIdCard.vue')
  },
  {
    id: 'kiro-version',
    get title() {
      return t('tools.kiroVersionTitle')
    },
    get desc() {
      return t('tools.kiroVersionDesc')
    },
    icon: TagsOutlined,
    color: '#722ed1',
    load: () => import('@/components/tools/KiroVersionCard.vue')
  },
  {
    id: 'outbound-domains',
    get title() {
      return t('tools.outboundTitle')
    },
    get desc() {
      return t('tools.outboundDesc')
    },
    icon: GlobalOutlined,
    color: '#13c2c2',
    load: () => import('@/components/tools/OutboundDomainsCard.vue')
  },
  {
    id: 'network-check',
    get title() {
      return t('tools.networkTitle')
    },
    get desc() {
      return t('tools.networkDesc')
    },
    icon: WifiOutlined,
    color: '#52c41a',
    load: () => import('@/components/tools/NetworkCheckCard.vue')
  },
  {
    id: 'kiro-credits',
    get title() {
      return t('tools.creditsTitle')
    },
    get desc() {
      return t('tools.creditsDesc')
    },
    icon: CalculatorOutlined,
    color: '#eb2f96',
    load: () => import('@/components/tools/KiroCreditsCard.vue')
  }
]

/** 二级页面的路由名，也可用于协议唤起（kiro-manager-lite://tools-machine-id 之类） */
export function toolRouteName(id: string): string {
  return `tools-${id}`
}

export function findTool(id: unknown): ToolEntry | undefined {
  return TOOLS.find((tool) => tool.id === id)
}
