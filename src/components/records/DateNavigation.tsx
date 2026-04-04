import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { ViewMode } from '@/types'

interface DateNavigationProps {
  date: Date
  onChange: (date: Date) => void
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
}

export function getWeekRange(date: Date): { start: Date; end: Date } {
  const day = date.getDay()
  const diffToMonday = day === 0 ? -6 : 1 - day
  const start = new Date(date)
  start.setDate(start.getDate() + diffToMonday)
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

export function getMonthRange(date: Date): { start: Date; end: Date } {
  const start = new Date(date.getFullYear(), date.getMonth(), 1)
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999)
  return { start, end }
}

function formatDate(date: Date): string {
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const day = date.getDate()
  const weekday = ['日', '月', '火', '水', '木', '金', '土'][date.getDay()]
  return `${year}年${month}月${day}日 (${weekday})`
}

function formatWeekRange(date: Date): string {
  const { start, end } = getWeekRange(date)
  const sY = start.getFullYear()
  const sM = start.getMonth() + 1
  const sD = start.getDate()
  const eM = end.getMonth() + 1
  const eD = end.getDate()
  if (start.getMonth() === end.getMonth()) {
    return `${sY}年${sM}月${sD}日 - ${eD}日`
  }
  return `${sY}年${sM}月${sD}日 - ${eM}月${eD}日`
}

function formatMonth(date: Date): string {
  return `${date.getFullYear()}年${date.getMonth() + 1}月`
}

function periodContainsToday(date: Date, viewMode: ViewMode): boolean {
  const today = new Date()
  if (viewMode === 'day') {
    return (
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate()
    )
  }
  if (viewMode === 'week') {
    const { start, end } = getWeekRange(date)
    return today >= start && today <= end
  }
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth()
  )
}

const VIEW_MODE_LABELS: { mode: ViewMode; label: string }[] = [
  { mode: 'day', label: '日' },
  { mode: 'week', label: '週' },
  { mode: 'month', label: '月' },
]

export function DateNavigation({ date, onChange, viewMode, onViewModeChange }: DateNavigationProps) {
  const isCurrentPeriod = periodContainsToday(date, viewMode)

  const goToPrev = () => {
    const prev = new Date(date)
    if (viewMode === 'day') {
      prev.setDate(prev.getDate() - 1)
    } else if (viewMode === 'week') {
      prev.setDate(prev.getDate() - 7)
    } else {
      prev.setMonth(prev.getMonth() - 1)
    }
    onChange(prev)
  }

  const goToNext = () => {
    const next = new Date(date)
    if (viewMode === 'day') {
      next.setDate(next.getDate() + 1)
    } else if (viewMode === 'week') {
      next.setDate(next.getDate() + 7)
    } else {
      next.setMonth(next.getMonth() + 1)
    }
    onChange(next)
  }

  const goToToday = () => {
    onChange(new Date())
  }

  const displayLabel =
    viewMode === 'day'
      ? formatDate(date)
      : viewMode === 'week'
        ? formatWeekRange(date)
        : formatMonth(date)

  return (
    <div className="space-y-3">
      <div className="flex justify-center gap-1">
        {VIEW_MODE_LABELS.map(({ mode, label }) => (
          <button
            key={mode}
            className={`px-4 py-1.5 text-sm rounded-md transition-colors ${
              viewMode === mode
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted hover:bg-accent'
            }`}
            onClick={() => onViewModeChange(mode)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon" onClick={goToPrev}>
          <ChevronLeft className="w-5 h-5" />
        </Button>

        <button
          className="flex-1 text-center font-medium py-2 hover:bg-accent rounded-lg transition-colors"
          onClick={goToToday}
        >
          {displayLabel}
          {isCurrentPeriod && (
            <span className="ml-2 text-xs text-primary">(今日)</span>
          )}
        </button>

        <Button
          variant="ghost"
          size="icon"
          onClick={goToNext}
          disabled={isCurrentPeriod}
        >
          <ChevronRight className="w-5 h-5" />
        </Button>
      </div>
    </div>
  )
}
