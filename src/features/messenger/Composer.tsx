import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { FileText, Mic, Paperclip, Pencil, Reply, SendHorizontal, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { CHAT_FILE_ACCEPT, CHAT_FILE_HINT, MESSAGE_MAX_LENGTH } from '@/constants/messenger'
import { useAuth } from '@/features/auth/AuthProvider'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { messengerService, normalizeMime, validateChatFile } from '@/services/messenger.service'
import type { Message } from '@/types/messenger'
import { formatDuration, formatFileSize, messagePreview } from './format'
import { useVoiceRecorder } from './useVoiceRecorder'

/** Черновики по чатам живут, пока открыта вкладка */
const drafts = new Map<string, string>()

export function Composer({
  chatId,
  replyTo,
  editing,
  nameOf,
  onCancelReply,
  onCancelEdit,
  onSent,
  onEdited,
}: {
  chatId: string
  replyTo: Message | null
  editing: Message | null
  nameOf: (userId: string | null) => string
  onCancelReply: () => void
  onCancelEdit: () => void
  onSent: (m: Message) => void
  onEdited: (m: Message) => void
}) {
  const { user } = useAuth()
  const toast = useToast()
  const [text, setText] = useState(() => drafts.get(chatId) ?? '')
  const [file, setFile] = useState<File | null>(null)
  const { run, pending } = useSubmitLock()
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const voice = useVoiceRecorder()

  // Высота поля под текст (до 6 строк)
  useEffect(() => {
    const el = areaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`
  }, [text])

  // Режим правки: подставляем текст сообщения (обновление состояния во время рендера — без лишнего эффекта)
  const editingId = editing?.id
  const [shownEditId, setShownEditId] = useState(editingId)
  if (shownEditId !== editingId) {
    setShownEditId(editingId)
    if (editing) {
      setText(editing.body ?? '')
      setFile(null)
    } else {
      setText(drafts.get(chatId) ?? '')
    }
  }
  useEffect(() => {
    if (editingId) requestAnimationFrame(() => areaRef.current?.focus())
  }, [editingId])

  useEffect(() => {
    if (replyTo) areaRef.current?.focus()
  }, [replyTo])

  const updateText = (v: string) => {
    setText(v)
    if (!editing) drafts.set(chatId, v)
  }

  const pickFile = (f: File | undefined | null) => {
    if (!f) return
    const error = validateChatFile(f)
    if (error) return toast.error(`${error}. ${CHAT_FILE_HINT}.`)
    setFile(f)
    areaRef.current?.focus()
  }

  const sendWithAttachment = async (f: File, body: string | null, extra: { durationMs?: number } = {}) => {
    const path = await messengerService.upload(chatId, user!.id, f)
    try {
      return await messengerService.send(chatId, body, {
        replyTo: replyTo?.id,
        attachment: { path, name: f.name, ...(extra.durationMs ? { duration_ms: extra.durationMs } : {}) },
      })
    } catch (e) {
      await messengerService.discardUpload(path)
      throw e
    }
  }

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const body = text.trim()
    if (editing) {
      if (!body && !editing.attachment) return
      void run(async () => {
        try {
          const m = await messengerService.edit(editing.id, body)
          onEdited(m)
          setText(drafts.get(chatId) ?? '')
        } catch (err) {
          toast.error(getErrorMessage(err))
        }
      })
      return
    }
    if (!body && !file) return
    void run(async () => {
      try {
        const m = file ? await sendWithAttachment(file, body || null) : await messengerService.send(chatId, body, { replyTo: replyTo?.id })
        setText('')
        setFile(null)
        drafts.delete(chatId)
        onSent(m)
      } catch (err) {
        toast.error(getErrorMessage(err))
      }
    })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
    if (e.key === 'Escape' && (editing || replyTo)) {
      e.preventDefault()
      if (editing) onCancelEdit()
      else onCancelReply()
    }
  }

  const startVoice = async () => {
    try {
      await voice.start()
    } catch {
      toast.error('Нет доступа к микрофону. Разрешите его в настройках браузера.')
    }
  }

  const sendVoice = () =>
    void run(async () => {
      const result = await voice.stop()
      if (!result) return
      if (result.durationMs < 700) return toast.info('Слишком короткая запись')
      try {
        onSent(await sendWithAttachment(result.file, null, { durationMs: result.durationMs }))
      } catch (err) {
        toast.error(getErrorMessage(err))
      }
    })

  // Достигнут лимит длины — отправляем запись
  useEffect(() => {
    if (voice.recording && voice.limitReached && !pending) sendVoice()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.limitReached])

  const tooLong = text.length > MESSAGE_MAX_LENGTH
  const canSend = (!!text.trim() || !!file || (!!editing?.attachment && !text.trim())) && !tooLong
  const showMic = !editing && !file && !text.trim() && voice.supported

  return (
    <div className="border-t border-border bg-surface px-3 py-2.5 sm:px-4">
      {(replyTo || editing) && (
        <div className="mb-2 flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-1.5 text-[13px]">
          {editing ? <Pencil className="size-4 shrink-0 text-primary" /> : <Reply className="size-4 shrink-0 text-primary" />}
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-primary">
              {editing ? 'Редактирование' : `Ответ ${replyTo!.sender_id === user!.id ? 'себе' : nameOf(replyTo!.sender_id)}`}
            </p>
            <p className="truncate text-muted">{messagePreview((editing ?? replyTo)!)}</p>
          </div>
          <button
            type="button"
            onClick={editing ? onCancelEdit : onCancelReply}
            aria-label="Отменить"
            className="grid size-7 place-items-center rounded-full text-muted hover:bg-border"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {file && (
        <div className="mb-2 flex items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-[13px]">
          <FileText className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
          <span className="shrink-0 text-subtle">{formatFileSize(file.size)}</span>
          <button type="button" onClick={() => setFile(null)} aria-label="Убрать файл" className="grid size-7 place-items-center rounded-full text-muted hover:bg-surface-2">
            <X className="size-4" />
          </button>
        </div>
      )}

      {voice.recording ? (
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={voice.cancel} aria-label="Отменить запись">
            <Trash2 className="size-[18px] text-danger" />
          </Button>
          <div className="flex flex-1 items-center gap-2.5 rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm">
            <span className="size-2.5 animate-pulse rounded-full bg-danger" aria-hidden />
            <span className="tabular-nums">{formatDuration(voice.elapsed)}</span>
            <span className="text-muted">Идёт запись…</span>
          </div>
          <Button size="icon" className="size-10 rounded-full" onClick={sendVoice} loading={pending} aria-label="Отправить голосовое">
            {!pending && <SendHorizontal className="size-[18px]" />}
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex items-end gap-2">
          {!editing && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept={CHAT_FILE_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  pickFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <Button variant="ghost" size="icon" className="size-10" onClick={() => fileRef.current?.click()} aria-label="Прикрепить файл" title={CHAT_FILE_HINT}>
                <Paperclip className="size-[18px]" />
              </Button>
            </>
          )}
          <div className="relative min-w-0 flex-1">
            <textarea
              ref={areaRef}
              rows={1}
              value={text}
              onChange={(e) => updateText(e.target.value)}
              onKeyDown={onKeyDown}
              onPaste={(e) => {
                const f = e.clipboardData.files?.[0]
                if (f && !editing && normalizeMime(f).startsWith('image/')) {
                  e.preventDefault()
                  pickFile(f)
                }
              }}
              placeholder={file ? 'Подпись к файлу…' : 'Сообщение…'}
              aria-label="Текст сообщения"
              className={cn(
                'scrollbar-thin block max-h-[168px] w-full resize-none rounded-xl border border-border-strong bg-bg px-3.5 py-2.5 text-[14.5px] leading-snug outline-none transition-colors focus:border-primary',
                tooLong && 'border-danger focus:border-danger',
              )}
            />
            {text.length > MESSAGE_MAX_LENGTH - 300 && (
              <span className={cn('absolute bottom-1 right-2 text-[11px] tabular-nums', tooLong ? 'text-danger' : 'text-subtle')}>
                {text.length}/{MESSAGE_MAX_LENGTH}
              </span>
            )}
          </div>
          {showMic ? (
            <Button size="icon" variant="secondary" className="size-10 rounded-full" onClick={startVoice} aria-label="Записать голосовое">
              <Mic className="size-[18px]" />
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              className="size-10 rounded-full"
              disabled={!canSend}
              loading={pending}
              aria-label={editing ? 'Сохранить' : 'Отправить'}
            >
              {!pending && <SendHorizontal className="size-[18px]" />}
            </Button>
          )}
        </form>
      )}
    </div>
  )
}
