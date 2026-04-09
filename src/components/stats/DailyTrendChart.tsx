import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts'
import { useTags, buildTagTree } from '@/hooks/useTags'
import { formatDuration } from '@/hooks/useRecords'
import { getTagDisplayColor } from '@/lib/color'
import type { Record, Tag } from '@/types'

interface DailyTrendChartProps {
  records: Record[]
  expandedTags: Set<string>
}

interface TagWithDuration {
  tag: Tag
  children: TagWithDuration[]
}

function formatDateKey(date: Date): string {
  return date.toISOString().split('T')[0]
}

function formatDateLabel(dateStr: string): string {
  const date = new Date(dateStr)
  const month = date.getMonth() + 1
  const day = date.getDate()
  return `${month}/${day}`
}

function getDatesInRange(start: Date, end: Date): string[] {
  const dates: string[] = []
  const current = new Date(start)

  while (current <= end) {
    dates.push(formatDateKey(current))
    current.setDate(current.getDate() + 1)
  }

  return dates
}

export function DailyTrendChart({ records, expandedTags }: DailyTrendChartProps) {
  const { data: tags } = useTags()

  if (!tags || records.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        データがありません
      </div>
    )
  }

  // Get date range from records
  const dates = records.map(r => new Date(r.start_time))
  const minDate = new Date(Math.min(...dates.map(d => d.getTime())))
  const maxDate = new Date()

  minDate.setHours(0, 0, 0, 0)
  maxDate.setHours(23, 59, 59, 999)

  const allDates = getDatesInRange(minDate, maxDate)

  // Build tag tree to determine parent/child relationships
  const tagTree = buildTagTree(tags)

  function buildDurationTree(treeNode: Tag & { children: Tag[] }): TagWithDuration | null {
    const children: TagWithDuration[] = []
    for (const child of treeNode.children) {
      const childNode = buildDurationTree(child as Tag & { children: Tag[] })
      if (childNode) children.push(childNode)
    }
    // Check if this tag has any records
    const hasRecords = records.some(r => r.tag_id === treeNode.id)
    if (!hasRecords && children.length === 0) return null
    return { tag: treeNode, children }
  }

  const durationTree: TagWithDuration[] = []
  for (const root of tagTree) {
    const node = buildDurationTree(root as Tag & { children: Tag[] })
    if (node) durationTree.push(node)
  }

  // Determine which tag keys to show in bars (same logic as pie chart)
  interface BarTagInfo {
    key: string
    name: string
    color: string
    tagIds: string[] // which tag_ids contribute to this bar segment
  }

  const barTags: BarTagInfo[] = []

  function collectChildTagIds(node: TagWithDuration): string[] {
    const ids = [node.tag.id]
    for (const child of node.children) {
      ids.push(...collectChildTagIds(child))
    }
    return ids
  }

  for (const node of durationTree) {
    if (expandedTags.has(node.tag.id) && node.children.length > 0) {
      for (const child of node.children) {
        barTags.push({
          key: child.tag.id,
          name: child.tag.name,
          color: getTagDisplayColor(child.tag, tags),
          tagIds: collectChildTagIds(child),
        })
      }
      // Direct records on parent
      const hasDirectRecords = records.some(r => r.tag_id === node.tag.id)
      if (hasDirectRecords) {
        barTags.push({
          key: node.tag.id + '-direct',
          name: node.tag.name + '（直接）',
          color: getTagDisplayColor(node.tag, tags),
          tagIds: [node.tag.id],
        })
      }
    } else {
      barTags.push({
        key: node.tag.id,
        name: node.tag.name,
        color: getTagDisplayColor(node.tag, tags),
        tagIds: collectChildTagIds(node),
      })
    }
  }

  // Build chart data: cumulative values per tag up to each date
  const cumulatives = new Map<string, number>()
  for (const bt of barTags) {
    cumulatives.set(bt.key, 0)
  }

  const chartData = allDates.map(dateStr => {
    const dayRecords = records.filter(
      r => formatDateKey(new Date(r.start_time)) === dateStr
    )
    const entry: { [key: string]: string | number } = { date: dateStr }
    for (const bt of barTags) {
      const daily = dayRecords
        .filter(r => bt.tagIds.includes(r.tag_id))
        .reduce((sum, r) => sum + (r.duration ?? 0), 0)
      cumulatives.set(bt.key, (cumulatives.get(bt.key) ?? 0) + daily)
      entry[bt.key] = cumulatives.get(bt.key)!
    }
    return entry
  })

  // Calculate stats
  const daysWithRecords = chartData.filter(d => {
    return barTags.some(bt => (d[bt.key] as number) > 0)
  }).length
  const totalDuration = records.reduce((sum, r) => sum + (r.duration ?? 0), 0)
  const avgDuration = daysWithRecords > 0 ? Math.round(totalDuration / daysWithRecords) : 0

  // Show fewer labels for readability
  const tickInterval = Math.max(1, Math.floor(chartData.length / 6))

  // Compute daily durations for tooltip
  const dailyDurations = new Map<string, Map<string, number>>()
  for (const dateStr of allDates) {
    const dayRecords = records.filter(
      r => formatDateKey(new Date(r.start_time)) === dateStr
    )
    const tagDurations = new Map<string, number>()
    for (const bt of barTags) {
      const daily = dayRecords
        .filter(r => bt.tagIds.includes(r.tag_id))
        .reduce((sum, r) => sum + (r.duration ?? 0), 0)
      if (daily > 0) tagDurations.set(bt.key, daily)
    }
    if (tagDurations.size > 0) dailyDurations.set(dateStr, tagDurations)
  }

  const CustomTooltip = ({
    active,
    payload,
    label,
  }: {
    active?: boolean
    payload?: { value: number; dataKey: string; color: string; name: string }[]
    label?: string
  }) => {
    if (active && payload && payload.length && label) {
      const date = new Date(label)
      const month = date.getMonth() + 1
      const day = date.getDate()
      const weekday = ['日', '月', '火', '水', '木', '金', '土'][date.getDay()]
      const total = payload.reduce((sum, p) => sum + (p.value ?? 0), 0)
      const dayDurations = dailyDurations.get(label)

      return (
        <div className="bg-popover border rounded-lg px-3 py-2 shadow-lg">
          <p className="font-medium">
            {month}月{day}日 ({weekday})
          </p>
          <p className="text-sm text-primary font-medium">
            累計: {formatDuration(total)}
          </p>
          {dayDurations && dayDurations.size > 0 && (
            <div className="mt-1 border-t pt-1">
              <p className="text-xs text-muted-foreground mb-0.5">この日:</p>
              {payload.filter(p => dayDurations.has(p.dataKey)).map(p => (
                <p key={p.dataKey} className="text-sm text-muted-foreground">
                  <span style={{ color: p.color }}>●</span> {p.name}: {formatDuration(dayDurations.get(p.dataKey)!)}
                </p>
              ))}
            </div>
          )}
        </div>
      )
    }
    return null
  }

  return (
    <div>
      <div className="flex justify-center gap-8 mb-4 text-sm">
        <div className="text-center">
          <div className="font-mono font-medium">{formatDuration(totalDuration)}</div>
          <div className="text-muted-foreground">累計</div>
        </div>
        <div className="text-center">
          <div className="font-mono font-medium">{formatDuration(avgDuration)}</div>
          <div className="text-muted-foreground">1日平均</div>
        </div>
        <div className="text-center">
          <div className="font-mono font-medium">{daysWithRecords}日</div>
          <div className="text-muted-foreground">記録日数</div>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickFormatter={formatDateLabel}
            interval={tickInterval}
            tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
            axisLine={{ stroke: 'var(--border)' }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(value: number) => {
              const hours = Math.floor(value / 3600)
              const minutes = Math.floor((value % 3600) / 60)
              if (hours > 0) return `${hours}h`
              return `${minutes}m`
            }}
            tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          {barTags.map(bt => (
            <Bar
              key={bt.key}
              dataKey={bt.key}
              name={bt.name}
              stackId="stack"
              fill={bt.color}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
