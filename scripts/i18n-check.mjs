// 多语言残留检查：找出 src 里还写死在代码中的中文（注释、日志、各 locales 目录除外）
//
// 用法：
//   node scripts/i18n-check.mjs            检查整个 src
//   node scripts/i18n-check.mjs src/main   只检查某个目录或文件（可传多个）
//
// 跳过的内容：
//   - 各 locales/ 目录（文案本来就该在那里）
//   - 注释：// 行注释、/* */ 块注释、<!-- --> 模板注释
//   - 日志：console.* 与主进程 log() 的调用行（诊断信息不翻译，见 docs/i18n.md）
//   - 行尾带 i18n-ignore 标记的行：确实要保留中文的（如解析用户输入的中文表头、匹配中文报错的正则），
//     在该行末尾加 `// i18n-ignore：原因`
// 有残留时退出码为 1。
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const ROOT = resolve(new URL('..', import.meta.url).pathname)
const targets = process.argv.slice(2).length ? process.argv.slice(2) : ['src']
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/
const LOG_LINE = /\bconsole\.(log|debug|info|warn|error|trace)\(|(^|[^.\w])log\(\s*['"`](debug|info|warn|error)['"`]/

function* walk(path) {
  const full = resolve(ROOT, path)
  const stat = statSync(full)
  if (stat.isFile()) {
    yield full
    return
  }
  for (const name of readdirSync(full)) {
    if (name === 'node_modules' || name === 'locales') continue
    yield* walk(join(full, name))
  }
}

/** 去掉一行里的 // 注释：只认引号之外的 //（足够应付本项目的写法） */
function stripLineComment(line) {
  let quote = null
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quote) {
      if (ch === '\\') i++
      else if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') quote = ch
    else if (ch === '/' && line[i + 1] === '/' && line[i - 1] !== ':') return line.slice(0, i)
  }
  return line
}

const findings = []
for (const target of targets) {
  for (const file of walk(target)) {
    if (!/\.(tsx?|mjs|jsx?)$/.test(file) || file.endsWith('.d.ts')) continue
    const lines = readFileSync(file, 'utf8').split('\n')
    let inBlock = false
    let inHtmlComment = false
    lines.forEach((raw, index) => {
      let line = raw
      if (inHtmlComment) {
        const end = line.indexOf('-->')
        if (end === -1) return
        line = line.slice(end + 3)
        inHtmlComment = false
      }
      if (inBlock) {
        const end = line.indexOf('*/')
        if (end === -1) return
        line = line.slice(end + 2)
        inBlock = false
      }
      // 同一行里可能有多段注释，逐段剥掉
      line = line.replace(/<!--.*?-->/g, '').replace(/\/\*.*?\*\//g, '')
      const htmlStart = line.indexOf('<!--')
      if (htmlStart !== -1) {
        inHtmlComment = true
        line = line.slice(0, htmlStart)
      }
      const blockStart = line.indexOf('/*')
      if (blockStart !== -1 && !/['"`][^'"`]*\/\*/.test(line.slice(0, blockStart + 2))) {
        inBlock = true
        line = line.slice(0, blockStart)
      }
      line = stripLineComment(line)
      if (!CJK.test(line)) return
      if (raw.includes('i18n-ignore')) return
      if (LOG_LINE.test(raw)) return
      findings.push(`${relative(ROOT, file)}:${index + 1}: ${raw.trim().slice(0, 160)}`)
    })
  }
}

if (findings.length) {
  console.log(findings.join('\n'))
  console.log(`\n${findings.length} 处代码里仍有写死的中文`)
  // 用 exitCode 而不是 process.exit：输出接管道时 exit 会在 stdout 写完前退出，结果被截断
  process.exitCode = 1
} else {
  console.log('i18n check passed: 没有写死在代码里的中文')
}
