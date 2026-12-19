import { useState } from 'react'
import { Button, Card, Descriptions, Empty, Modal, Tag, Timeline, message } from 'antd'
import { CircleArrowUp, History, Info, Power, PowerOff } from 'lucide-react'
import { GithubMark, mount } from '../shared/Theme'
import Console from './Console'
import { api } from './api'
import { build } from './build'
import changelog from '../../CHANGELOG.md?raw'
import './about.css'

// 只解析 CHANGELOG.md 用到的写法：## [版本] - 日期、### 分组、- 列表（缩进两格为子项）、续行、
// **粗体**、`代码`、[文字](https://…)。生成 React 元素，不用 innerHTML，符合后台的 CSP。
function join(text, more) {
  return /[\u3000-\u9fff\uff00-\uffef]$/.test(text) ? text + more : text + ' ' + more
}

function parseChangelog(source) {
  const releases = []
  let release, group, item
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trimEnd()
    let m
    if ((m = /^## \[?([^\]\s]+)\]?(?:\s+-\s+(\S+))?/.exec(line))) {
      release = { version: m[1], date: m[2], intro: '', groups: [] }
      releases.push(release)
      group = item = undefined
    } else if (!release || !line.trim()) {
      continue
    } else if ((m = /^### (.+)/.exec(line))) {
      group = { title: m[1].trim(), items: [] }
      release.groups.push(group)
      item = undefined
    } else if ((m = /^(\s*)- (.+)/.exec(line))) {
      const entry = { text: m[2].trim(), children: [] }
      if (!group) release.groups.push(group = { title: '', items: [] })
      const parent = group.items.at(-1)
      if (m[1].length >= 2 && parent) parent.children.push(entry)
      else group.items.push(entry)
      item = entry
    } else if (item) {
      item.text = join(item.text, line.trim())
    } else if (!group) {
      release.intro = release.intro ? join(release.intro, line.trim()) : line.trim()
    }
  }
  return releases
}

function Inline({ text }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https:\/\/[^)\s]+\))/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>
    const link = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/.exec(part)
    if (link) return <a key={i} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>
    return part
  })
}

function Items({ items }) {
  return <ul>
    {items.map((item, i) => <li key={i}>
      <Inline text={item.text}/>
      {item.children.length > 0 && <Items items={item.children}/>}
    </li>)}
  </ul>
}

function Release({ release, latest }) {
  const current = release.version === build.version
  return <article className="release">
    <header>
      <h3>v{release.version}</h3>
      {current && <Tag color="success" variant="filled">当前版本</Tag>}
      {latest && !current && <Tag variant="filled">最新</Tag>}
      {release.date && <time dateTime={release.date}>{release.date}</time>}
    </header>
    {release.intro && <p className="intro"><Inline text={release.intro}/></p>}
    {release.groups.map((group, j) => <div key={j} className="release-group">
      {group.title && <h4>{group.title}</h4>}
      <Items items={group.items}/>
    </div>)}
  </article>
}

const releases = parseChangelog(changelog)
const heading = (Icon, text) => <span className="card-title"><Icon/>{text}</span>

// 与服务端 update.mjs 的比较规则一致：只比较 x.y.z
function isNewer(a, b) {
  const parse = v => /^(\d+)\.(\d+)\.(\d+)$/.exec(v || '')?.slice(1).map(Number)
  const x = parse(a), y = parse(b)
  if (!x || !y) return false
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]
  return false
}

/** 发现新版本时的弹窗：列出比当前版本新的更新日志，底部前往 GitHub 上本服务的目录 */
function UpdateModal({ update, close }) {
  const newer = parseChangelog(update.changelog || '').filter(release => isNewer(release.version, build.version))
  return <Modal getContainer="#root" open width={680} title={'发现新版本 v' + update.latest} onCancel={close}
    footer={[
      <Button key="later" onClick={close}>稍后再说</Button>,
      <Button key="github" type="primary" icon={<GithubMark size={16}/>} href={build.repository} target="_blank" rel="noreferrer"
        onClick={close}>前往 GitHub 查看</Button>
    ]}>
    <p className="modal-copy">当前运行 v{update.current}，GitHub 上的最新版本是 v{update.latest}。
      按部署文档「更新」一节上传新源码并重建容器即可升级，数据卷和管理密钥保持不变。</p>
    {newer.length
      ? <div className="update-releases">{newer.map((release, i) => <Release key={release.version} release={release} latest={i === 0}/>)}</div>
      : <p className="hint">GitHub 上暂未找到这些版本的更新日志。</p>}
  </Modal>
}

function VersionActions({ service, switching, switchService, requestStop }) {
  const [checking, setChecking] = useState(false)
  const [update, setUpdate] = useState(null)
  const [notice, holder] = message.useMessage()
  const stopped = service?.running === false
  async function check() {
    setChecking(true)
    try {
      const result = await api('update')
      if (result.available) setUpdate(result)
      else if (result.latest) notice.success('已是最新版本 v' + result.current)
      else notice.info('GitHub 上还没有可比较的版本号，暂时无法判断是否有更新')
    } catch (e) {
      notice.error(e.status === 502 ? '无法连接 GitHub，请稍后再试' : e.message)
    } finally {
      setChecking(false)
    }
  }
  return <div className="about-actions">
    {holder}
    <Button icon={<CircleArrowUp/>} loading={checking} onClick={check} title="检查 GitHub 上是否有新版本">
      <span className="label">检查更新</span>
    </Button>
    {service && <Button className="service-switch" danger={!stopped} type={stopped ? 'primary' : 'default'}
      icon={stopped ? <Power/> : <PowerOff/>} loading={switching} title={stopped ? '启动服务' : '停止服务'}
      onClick={() => stopped ? switchService('start') : requestStop()}>
      <span className="label">{stopped ? '启动服务' : '停止服务'}</span>
    </Button>}
    {update && <UpdateModal update={update} close={() => setUpdate(null)}/>}
  </div>
}

function About(props) {
  const built = new Date(build.time)
  const fields = [
    { key: 'service', label: '服务', children: build.service },
    { key: 'version', label: '版本', children: 'v' + build.version },
    { key: 'built', label: '构建时间', children: Number.isNaN(built.getTime()) ? '—' : built.toLocaleString('zh-CN', { hour12: false }) },
    { key: 'protocol', label: '隧道协议', children: build.protocol }
  ]
  return <div className="about">
    <Card className="version-card" title={heading(Info, '版本信息')} extra={<VersionActions {...props}/>}>
      <Descriptions className="about-fields" layout="vertical" colon={false} column={{ xs: 1, sm: 2, lg: 4 }} items={fields}/>
    </Card>
    <Card title={heading(History, '更新日志')} extra={<span className="hint">共 {releases.length} 个版本</span>}>
      {releases.length === 0
        ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无更新记录"/>
        : <Timeline className="changelog" items={releases.map((release, i) => ({
          key: release.version,
          color: release.version === build.version ? 'green' : 'gray',
          content: <Release release={release} latest={i === 0}/>
        }))}/>}
    </Card>
  </div>
}

mount(<Console page="about" stats={false}>{props => <About {...props}/>}</Console>)
