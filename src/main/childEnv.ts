// 清除 ELECTRON_RUN_AS_NODE 等会改变子进程启动方式的变量。

const LEAKY = /^(ELECTRON_|VITE_|NODE_ENV)/

export function cleanChildEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (!LEAKY.test(key)) env[key] = value
  }
  return { ...env, ...extra }
}
