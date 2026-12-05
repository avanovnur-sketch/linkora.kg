import { useCallback, useEffect, useRef, useState } from 'react'
import { VOICE_MAX_MS } from '@/constants/messenger'

const CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg']

export type VoiceResult = { file: File; durationMs: number }

/**
 * Запись голосового сообщения через MediaRecorder.
 * stop() возвращает файл и длительность; cancel() — сбрасывает запись.
 */
export function useVoiceRecorder() {
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const startedRef = useRef(0)
  const timerRef = useRef<number | undefined>(undefined)
  const resolveRef = useRef<((r: VoiceResult | null) => void) | null>(null)
  const cancelledRef = useRef(false)

  const supported = typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices?.getUserMedia

  const cleanup = useCallback(() => {
    window.clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    recorderRef.current = null
    setRecording(false)
    setElapsed(0)
  }, [])

  const stop = useCallback(() => {
    const rec = recorderRef.current
    if (!rec) return Promise.resolve(null)
    return new Promise<VoiceResult | null>((resolve) => {
      resolveRef.current = resolve
      if (rec.state !== 'inactive') rec.stop()
    })
  }, [])

  const cancel = useCallback(() => {
    cancelledRef.current = true
    const rec = recorderRef.current
    if (rec && rec.state !== 'inactive') rec.stop()
    else cleanup()
  }, [cleanup])

  const start = useCallback(async () => {
    if (!supported || recorderRef.current) return
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const mime = CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m)) ?? ''
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
    chunksRef.current = []
    cancelledRef.current = false
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }
    rec.onstop = () => {
      const durationMs = Date.now() - startedRef.current
      const type = (rec.mimeType || mime || 'audio/webm').split(';')[0]
      const ext = type === 'audio/mp4' ? 'm4a' : type === 'audio/ogg' ? 'ogg' : 'webm'
      const blob = new Blob(chunksRef.current, { type })
      const result =
        cancelledRef.current || blob.size === 0
          ? null
          : { file: new File([blob], `voice-${Date.now()}.${ext}`, { type }), durationMs }
      cleanup()
      resolveRef.current?.(result)
      resolveRef.current = null
    }
    streamRef.current = stream
    recorderRef.current = rec
    startedRef.current = Date.now()
    rec.start(250)
    setRecording(true)
    timerRef.current = window.setInterval(() => {
      const ms = Date.now() - startedRef.current
      setElapsed(ms)
      // ограничение длины: останавливаем, запись остаётся готовой к отправке
      if (ms >= VOICE_MAX_MS && rec.state === 'recording') rec.requestData()
    }, 250)
  }, [supported, cleanup])

  // Остановить микрофон при уходе со страницы
  useEffect(() => () => {
    cancelledRef.current = true
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    window.clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
  }, [])

  return { supported, recording, elapsed, start, stop, cancel, limitReached: elapsed >= VOICE_MAX_MS }
}
