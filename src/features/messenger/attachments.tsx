import { useQuery } from '@tanstack/react-query'
import { Download, FileText, ImageOff } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { queryKeys } from '@/lib/queryKeys'
import { messengerService } from '@/services/messenger.service'
import type { Attachment } from '@/types/messenger'
import { formatDuration, formatFileSize } from './format'

/** Временная ссылка на файл переписки; живёт час, обновляем заранее */
function useFileUrl(path: string, downloadName?: string) {
  return useQuery({
    queryKey: [...queryKeys.chatFile(path), downloadName ?? ''],
    queryFn: () => messengerService.fileUrl(path, downloadName),
    staleTime: 50 * 60 * 1000,
    gcTime: 55 * 60 * 1000,
    retry: 1,
  })
}

export function ChatImage({ attachment }: { attachment: Attachment }) {
  const { data: url, isPending, isError } = useFileUrl(attachment.path)
  if (isPending) return <Skeleton className="h-48 w-64 max-w-full rounded-xl" />
  if (isError || !url)
    return (
      <span className="inline-flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-[13px] text-muted">
        <ImageOff className="size-4" /> Фото недоступно
      </span>
    )
  return (
    <a href={url} target="_blank" rel="noreferrer noopener" className="block">
      <img
        src={url}
        alt={attachment.name}
        loading="lazy"
        className="max-h-80 w-auto max-w-full rounded-xl object-contain"
      />
    </a>
  )
}

export function ChatVoice({ attachment, mine }: { attachment: Attachment; mine: boolean }) {
  const { data: url, isPending, isError } = useFileUrl(attachment.path)
  return (
    <div className="flex items-center gap-2">
      {isPending ? (
        <Skeleton className="h-10 w-60 rounded-full" />
      ) : isError || !url ? (
        <span className="text-[13px] opacity-80">Запись недоступна</span>
      ) : (
        <audio controls preload="metadata" src={url} className={cn('h-10 w-60 max-w-full', mine && '[color-scheme:dark]')}>
          <track kind="captions" />
        </audio>
      )}
      {attachment.duration_ms ? <span className="text-[12px] tabular-nums opacity-80">{formatDuration(attachment.duration_ms)}</span> : null}
    </div>
  )
}

export function ChatFile({ attachment, mine }: { attachment: Attachment; mine: boolean }) {
  const { data: url } = useFileUrl(attachment.path, attachment.name)
  return (
    <a
      href={url}
      aria-disabled={!url}
      className={cn(
        'flex max-w-72 items-center gap-3 rounded-xl px-3 py-2.5 transition-colors',
        mine ? 'bg-white/15 hover:bg-white/25' : 'bg-surface-2 hover:bg-border',
        !url && 'pointer-events-none opacity-70',
      )}
    >
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', mine ? 'bg-white/20' : 'bg-primary-soft text-primary')}>
        <FileText className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium">{attachment.name}</span>
        <span className="block text-[12px] opacity-75">{formatFileSize(attachment.size)}</span>
      </span>
      <Download className="size-4 shrink-0 opacity-80" aria-label="Скачать" />
    </a>
  )
}
