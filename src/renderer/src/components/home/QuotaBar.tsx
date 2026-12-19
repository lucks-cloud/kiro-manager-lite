import { Progress } from 'antd'

export default function QuotaBar({ percent, color }: { percent: number; color: string }) {
  const value = Math.min(100, Math.max(0, percent || 0))
  return (
    <Progress
      percent={value}
      aria-valuetext={`${percent}%`}
      showInfo={false}
      strokeColor={color}
      size={{ height: 10 }}
    />
  )
}
