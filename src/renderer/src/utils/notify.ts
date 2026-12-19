import { message } from 'ant-design-vue'
import { t } from '@/i18n'

/** store 里各操作统一返回的结果形状 */
interface ActionResult {
  ok: boolean
  error?: string
}

/**
 * 统一处理「成功提示 / 失败提示」。
 * failPrefix 为空时直接展示后端错误原文。
 */
export function notifyResult(
  res: ActionResult,
  options: { success: string; failPrefix?: string }
): boolean {
  if (!res.ok) {
    const { failPrefix } = options
    message.error(failPrefix ? t('app.labelValue', { label: failPrefix, value: String(res.error) }) : String(res.error))
    return false
  }
  message.success(options.success)
  return true
}
