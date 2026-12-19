import type { LogLevel } from '../shared/types'

// ============ 接管 console ============

type ConsoleMethod = 'debug' | 'log' | 'info' | 'warn' | 'error'

/** console 方法到日志级别的映射 */
const METHOD_LEVEL: Record<ConsoleMethod, LogLevel> = {
  debug: 'debug',
  log: 'info',
  info: 'info',
  warn: 'warn',
  error: 'error'
}

/** 把参数拼成一行文本，Error 取 message，对象走 JSON */
function stringify(args: unknown[]): string {
  return args
    .map((arg) => {
      if (typeof arg === 'string') return arg
      if (arg instanceof Error) return arg.message
      try {
        return JSON.stringify(arg)
      } catch {
        return String(arg)
      }
    })
    .join(' ')
}

let consoleInstalled = false

/**
 * 接管主进程 console：原样输出到终端，同时写入日志中心。
 * 现有代码里的 console.log('[Net] ...') 因此自动进入日志页，无需改调用点。
 */
export function installConsoleBridge(log: (level: LogLevel, text: string) => void): void {
  if (consoleInstalled) return
  consoleInstalled = true

  for (const method of Object.keys(METHOD_LEVEL) as ConsoleMethod[]) {
    const original = console[method].bind(console)
    console[method] = (...args: unknown[]): void => {
      original(...args)
      try {
        log(METHOD_LEVEL[method], stringify(args))
      } catch {
        // 记录失败绝不能影响业务，也不要再打日志避免递归
      }
    }
  }
}
