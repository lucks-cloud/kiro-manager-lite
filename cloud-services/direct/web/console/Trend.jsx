import { useEffect, useRef, useState } from 'react'
import { fmt, time } from './api'

const colors = { total: 'var(--chart)', failures: 'var(--coral)' }
const labels = { total: '连接总数', failures: '异常连接' }
const metrics = Object.keys(colors)

function tickSize(peak) {
  const rough = Math.max(1, peak / 4)
  const unit = 10 ** Math.floor(Math.log10(rough))
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(n => Math.ceil(n * unit)).find(n => n >= rough)
}

function period(series, index, now) {
  const start = time(series[index].time)
  const end = time(series[index + 1]?.time ?? now)
  return start + ' – ' + (end.slice(0, 5) === start.slice(0, 5) ? end.slice(6) : end)
}

export default function Trend({ series, now }) {
  const box = useRef(null)
  const [width, resize] = useState(0)
  const [focus, select] = useState(null)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(entry.contentRect.width))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])
  const step = tickSize(Math.max(...series.map(row => row.total)))
  const last = series.length - 1
  const left = 20 + String(step * 4).length * 7
  const right = width - 23
  const base = 212
  const x = i => left + (right - left) * i / last
  const y = n => base - (base - 13) * n / (4 * step)
  const limit = i => Math.max(0, Math.min(last, i))
  const index = focus == null ? null : limit(focus)
  const row = series[index]
  const xCount = Math.max(2, Math.min(7, Math.floor((right - left) / 80)))
  const stamp = row && period(series, index, now)

  function point(e) {
    const offset = e.clientX - box.current.getBoundingClientRect().left
    select(limit(Math.round((offset - left) / (right - left) * last)))
  }
  function keyboard(e) {
    const current = index ?? last
    const keys = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: last, Escape: null }
    if (!Object.hasOwn(keys, e.key)) return
    e.preventDefault()
    select(keys[e.key] == null ? null : limit(keys[e.key]))
  }

  return <section className="panel">
    <div className="section-head">
      <h2>连接趋势</h2>
      <div className="legend">{metrics.map(key =>
        <span key={key}><i style={{ color: colors[key] }}/>{labels[key]}</span>)}</div>
    </div>
    <div className="trend" ref={box} tabIndex={0} role="slider" aria-label="连接趋势，左右方向键查看不同时段"
      aria-valuemin={1} aria-valuemax={series.length} aria-valuenow={(index ?? last) + 1}
      aria-valuetext={row && stamp + '，连接 ' + row.total + '，异常 ' + row.failures}
      onPointerMove={point} onPointerDown={point} onPointerLeave={e => e.pointerType !== 'touch' && select(null)}
      onFocus={() => select(n => n ?? last)} onBlur={() => select(null)} onKeyDown={keyboard}>
      {width > 0 && <svg width="100%" height="246" aria-hidden="true">
        <defs>
          <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor={colors.total} stopOpacity=".20"/>
            <stop offset="1" stopColor={colors.total} stopOpacity=".015"/>
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map(i => <g key={i}>
          <line x1={left} x2={right} y1={y(i * step)} y2={y(i * step)} stroke="var(--line)" strokeDasharray={i ? '4 4' : undefined}/>
          <text textAnchor="end" x={left - 12} y={y(i * step) + 4}>{fmt(i * step)}</text>
        </g>)}
        {Array.from({ length: xCount + 1 }, (_, k) => {
          const i = Math.round(k * last / xCount)
          const label = time(series[i].time)
          return <text textAnchor="middle" key={i} x={x(i)} y={240}>
            {series.length === 24 ? label.slice(6, 11) : label.slice(0, 5)}
          </text>
        })}
        {metrics.map(key => {
          const line = series.map((r, i) => x(i) + ',' + y(r[key])).join(' ')
          return <g key={key}>
            {key === 'total' && <polygon points={left + ',' + base + ' ' + line + ' ' + right + ',' + base} fill="url(#area)"/>}
            <polyline points={line} fill="none" stroke={colors[key]} strokeWidth={key === 'total' ? 2.5 : 2}
              strokeLinejoin="round" strokeLinecap="round"/>
          </g>
        })}
        {row && <g>
          <line x1={x(index)} x2={x(index)} y1={8} y2={base} stroke="var(--muted)" strokeDasharray="3 4"/>
          {metrics.map(key => <circle key={key} cx={x(index)} cy={y(row[key])} r="5"
            fill={colors[key]} stroke="var(--surface)" strokeWidth="2"/>)}
        </g>}
      </svg>}
      {row && <div role="tooltip" className="tip" style={{
        left: Math.max(0, Math.min(width - 230, x(index) + (x(index) < width / 2 ? 15 : -245))),
        top: width < 490 && y(row.total) < 116 ? 105 : 10
      }}>
        <small>{stamp}</small>
        {metrics.map(key => <div key={key}><i style={{ color: colors[key] }}/>{labels[key]}<strong>{fmt(row[key])}</strong></div>)}
      </div>}
    </div>
  </section>
}
