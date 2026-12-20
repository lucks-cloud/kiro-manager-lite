import type { FontMode, RadiusMode } from '@shared/types'

/** 只使用本地字体，代码与密钥保留独立的等宽字体栈。 */
export const uiFonts: Record<FontMode, string> = {
  auto: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif",
  sans: "Arial, 'Helvetica Neue', 'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei UI', sans-serif",
  serif: "Georgia, 'Times New Roman', 'Songti SC', 'Noto Serif CJK SC', 'Source Han Serif SC', SimSun, serif"
}

/** Ant Design 的基础圆角以 CSS 像素为单位。 */
export function radiusPixels(mode: RadiusMode): number {
  return mode === 'auto' ? 8 : Math.round(Number(mode) * 16)
}
