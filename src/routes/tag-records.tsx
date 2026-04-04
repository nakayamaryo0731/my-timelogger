import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { RecordCard } from '@/components/records/RecordCard'
import { RecordEditModal } from '@/components/records/RecordEditModal'
import { useRecordsByTagIds, formatDuration } from '@/hooks/useRecords'
import { useTags, getDescendantTagIds } from '@/hooks/useTags'
import { getTagDisplayColor } from '@/lib/color'
import type { Record } from '@/types'

function formatGroupDate(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00')
  const month = date.getMonth() + 1
  const day = date.getDate()
  const weekday = ['日', '月', '火', '水', '木', '金', '土'][date.getDay()]
  return `${month}月${day}日 (${weekday})`
}

export function TagRecordsPage() {
  const { tagId } = useParams<{ tagId: string }>()
  const navigate = useNavigate()
  const { data: tags } = useTags()
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<Record | null>(null)

  const tag = tags?.find(t => t.id === tagId)

  const allTagIds = useMemo(() => {
    if (!tagId || !tags) return []
    return getDescendantTagIds(tagId, tags)
  }, [tagId, tags])

  const { data: records, isLoading } = useRecordsByTagIds(allTagIds)

  const totalDuration = records?.reduce((sum, r) => sum + (r.duration ?? 0), 0) ?? 0

  const groupedRecords = useMemo(() => {
    if (!records) return null
    const groups = new Map<string, Record[]>()
    for (const record of records) {
      const dateKey = new Date(record.start_time).toLocaleDateString('sv-SE')
      if (!groups.has(dateKey)) groups.set(dateKey, [])
      groups.get(dateKey)!.push(record)
    }
    return groups
  }, [records])

  const handleEdit = (record: Record) => {
    setEditingRecord(record)
    setModalOpen(true)
  }

  const handleClose = () => {
    setModalOpen(false)
    setEditingRecord(null)
  }

  if (!tags) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        読み込み中...
      </div>
    )
  }

  if (!tag) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => navigate('/stats')}>
          <ArrowLeft className="w-4 h-4 mr-1" />
          統計に戻る
        </Button>
        <div className="text-center py-8 text-muted-foreground">
          タグが見つかりません
        </div>
      </div>
    )
  }

  const displayColor = getTagDisplayColor(tag, tags)

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/stats')}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <span
          className="w-3 h-3 rounded-full flex-shrink-0"
          style={{ backgroundColor: displayColor }}
        />
        <h2 className="text-xl font-semibold flex-1">{tag.name}</h2>
        {records && (
          <span className="text-sm text-muted-foreground">{records.length}件</span>
        )}
      </div>

      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">
          読み込み中...
        </div>
      ) : records && records.length > 0 ? (
        <>
          <div className="text-sm text-muted-foreground text-center">
            合計: {formatDuration(totalDuration)}
          </div>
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
        </>
      ) : (
        <div className="text-center py-8 text-muted-foreground">
          このタグの記録はありません
        </div>
      )}

      <RecordEditModal
        open={modalOpen}
        onClose={handleClose}
        record={editingRecord}
      />
    </div>
  )
}
