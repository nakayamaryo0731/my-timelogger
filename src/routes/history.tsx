import { useState, useMemo } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DateNavigation, getWeekRange, getMonthRange } from '@/components/records/DateNavigation'
import { RecordCard } from '@/components/records/RecordCard'
import { RecordEditModal } from '@/components/records/RecordEditModal'
import { useRecordsByPeriod, formatDuration } from '@/hooks/useRecords'
import type { Record, ViewMode } from '@/types'

function formatGroupDate(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00')
  const month = date.getMonth() + 1
  const day = date.getDate()
  const weekday = ['日', '月', '火', '水', '木', '金', '土'][date.getDay()]
  return `${month}月${day}日 (${weekday})`
}

export function HistoryPage() {
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [viewMode, setViewMode] = useState<ViewMode>('day')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<Record | null>(null)

  const { startDate, endDate } = useMemo(() => {
    if (viewMode === 'week') {
      const { start, end } = getWeekRange(selectedDate)
      return { startDate: start, endDate: end }
    }
    if (viewMode === 'month') {
      const { start, end } = getMonthRange(selectedDate)
      return { startDate: start, endDate: end }
    }
    return { startDate: selectedDate, endDate: selectedDate }
  }, [viewMode, selectedDate])

  const { data: records, isLoading } = useRecordsByPeriod(startDate, endDate)

  const totalDuration = records?.reduce((sum, r) => sum + (r.duration ?? 0), 0) ?? 0

  const groupedRecords = useMemo(() => {
    if (!records || viewMode === 'day') return null
    const groups = new Map<string, Record[]>()
    for (const record of records) {
      const dateKey = new Date(record.start_time).toLocaleDateString('sv-SE') // YYYY-MM-DD format
      if (!groups.has(dateKey)) groups.set(dateKey, [])
      groups.get(dateKey)!.push(record)
    }
    return groups
  }, [records, viewMode])

  const emptyMessage = {
    day: 'この日の記録はありません',
    week: 'この週の記録はありません',
    month: 'この月の記録はありません',
  }[viewMode]

  const handleCreate = () => {
    setEditingRecord(null)
    setModalOpen(true)
  }

  const handleEdit = (record: Record) => {
    setEditingRecord(record)
    setModalOpen(true)
  }

  const handleClose = () => {
    setModalOpen(false)
    setEditingRecord(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">記録一覧</h2>
        <Button size="icon" onClick={handleCreate}>
          <Plus className="w-5 h-5" />
        </Button>
      </div>

      <DateNavigation
        date={selectedDate}
        onChange={setSelectedDate}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">
          読み込み中...
        </div>
      ) : records && records.length > 0 ? (
        <>
          <div className="text-sm text-muted-foreground text-center">
            合計: {formatDuration(totalDuration)}
          </div>

          {viewMode === 'day' ? (
            <div className="space-y-3">
              {records.map(record => (
                <RecordCard
                  key={record.id}
                  record={record}
                  onClick={() => handleEdit(record)}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {groupedRecords && [...groupedRecords.entries()].map(([dateKey, dayRecords]) => {
                const dayTotal = dayRecords.reduce((sum, r) => sum + (r.duration ?? 0), 0)
                return (
                  <div key={dateKey} className="space-y-2">
                    <div className="flex justify-between items-center text-sm font-medium text-muted-foreground pt-3 border-t">
                      <span>{formatGroupDate(dateKey)}</span>
                      <span>{formatDuration(dayTotal)}</span>
                    </div>
                    {dayRecords.map(record => (
                      <RecordCard
                        key={record.id}
                        record={record}
                        onClick={() => handleEdit(record)}
                      />
                    ))}
                  </div>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-8 text-muted-foreground">
          {emptyMessage}
        </div>
      )}

      <RecordEditModal
        open={modalOpen}
        onClose={handleClose}
        record={editingRecord}
        defaultDate={selectedDate}
      />
    </div>
  )
}
