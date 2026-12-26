import { execFile } from 'node:child_process'
import { watch, type FSWatcher } from 'node:fs'
import { mkdtemp, realpath, stat, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'

const execute = promisify(execFile)
const macRequirement = 'anchor apple generic and identifier "com.amazon.kiro.crew" and certificate leaf[subject.OU] = "94KV3E626L"'
const pipCache = /^Contents\/Resources\/backend-dist\/kirocrew-backend(?:-arm64|-x64)?\/lib\/python3\.\d+\/site-packages\/pip\/(?:[\w-]+\/)*__pycache__\/[\w-]+\.cpython-\d+(?:\.opt-\d+)?\.pyc$/

/** 只有系统验签通过的目录才能运行。诊断信息仅用于识别可在临时副本内清理的 pip 缓存。 */
function inspectBundle(file: string): Promise<'valid' | string[] | null> {
  return new Promise(resolve => {
    execFile('/usr/bin/codesign', ['--verify', '--strict', '--verbose=1', '-R=' + macRequirement, file], {
      encoding: 'utf8', timeout: 60_000, maxBuffer: 512 * 1024, env: { PATH: '/usr/bin:/bin', LC_ALL: 'C' }
    }, (error, stdout, stderr) => {
      if (!error) return resolve('valid')
      if (error.code !== 1 || !stderr) return resolve(null)
      const [reason, ...lines] = (stderr + stdout).trimEnd().split('\n')
      if (reason !== file + ': a sealed resource is missing or invalid' || !lines.length) return resolve(null)
      const prefix = 'file added: ' + file + '/'
      const caches: string[] = []
      for (const line of lines) {
        const relative = line.slice(prefix.length)
        if (!line.startsWith(prefix) || !pipCache.test(relative)) return resolve(null)
        caches.push(relative)
      }
      resolve(caches)
    })
  })
}

let current: { file: string; task: Promise<string | null>; touch: () => void; clear: () => void } | undefined

export function clearCrewVerification(): void {
  current?.clear()
}

/** 检测、登录和退出共用校验结果，安装包或临时副本变更时失效。 */
export function verifiedCrewBundle(file: string): Promise<string | null> {
  if (current?.file === file) {
    current.touch()
    return current.task
  }
  clearCrewVerification()
  const watchers: FSWatcher[] = []
  const stopWatching = (): void => {
    for (const watcher of watchers.splice(0)) watcher.close()
  }
  const controller = new AbortController()
  let closed = false
  let checkingCopy = false
  let copyChanged = false
  let scratch: string | undefined
  let expiry: NodeJS.Timeout | undefined
  const touch = (): void => { expiry?.refresh() }
  const clear = (): void => {
    closed = true
    if (current?.clear === clear) current = undefined
    clearTimeout(expiry)
    stopWatching()
    controller.abort()
    if (scratch) {
      // 仅删除本次 mkdtemp 创建的私有目录，退出时也不阻塞主进程。
      execFile('/bin/rm', ['-rf', scratch], () => {})
      scratch = undefined
    }
  }
  const observe = (path: string, onChange = clear): void => {
    const watcher = watch(path, { recursive: true, persistent: false }, onChange)
    watchers.push(watcher)
    watcher.on('error', clear)
  }
  const verify = async (): Promise<string | null> => {
    observe(file)
    const result = await inspectBundle(file)
    if (closed || !result) return null
    if (result === 'valid') return file

    // APFS 克隆会向源目录发送元数据变更通知。克隆完成后同时监听两个目录。
    stopWatching()
    // Crew 运行 pip 时可生成未签入资源清单的字节码。只在同卷克隆中排除，随后重新完整验签。
    const temp = await realpath(tmpdir())
    if ((await stat(temp)).dev !== (await stat(file)).dev || closed) return null
    scratch = await mkdtemp(join(temp, 'kml-crew-verify-'))
    if (closed) return null
    const copy = join(scratch, 'KiroCrew.app')
    await execute('/bin/cp', ['-cRPx', file, copy], {
      timeout: 90_000, maxBuffer: 16_384, signal: controller.signal
    })
    for (const relative of result) {
      const path = join(copy, relative)
      if (closed || await realpath(path) !== path) return null
      await unlink(path)
    }
    // 等待本轮文件系统通知送达，再监听并完整校验。验签期间发生的变化仍需重新校验。
    await delay(100, undefined, { signal: controller.signal })
    observe(file)
    checkingCopy = true
    observe(copy, () => {
      if (checkingCopy) copyChanged = true
      else clear()
    })
    // FSEvents 会延迟送达缓存清理通知。验签期间有变化时必须再通过一次完整的稳定校验。
    if (await inspectBundle(copy) !== 'valid' || closed) return null
    if (copyChanged) {
      copyChanged = false
      if (await inspectBundle(copy) !== 'valid' || closed || copyChanged) return null
    }
    checkingCopy = false
    return copy
  }
  const task = verify().catch(() => null).then(bundle => {
    if (!bundle || closed) {
      clear()
      return null
    }
    // 只复用经校验的程序目录，不缓存登录凭据。
    expiry = setTimeout(clear, (scratch ? 30 : 5) * 60_000).unref()
    return bundle
  })
  current = { file, task, touch, clear }
  return task
}
