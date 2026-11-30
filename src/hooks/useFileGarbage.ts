import { useCallback, useRef } from 'react'
import { storageService, type Bucket } from '@/services/storage.service'

/**
 * Следит за файлами, загруженными в форме: при отмене удаляет новые,
 * при сохранении — те, что пользователь убрал. Так в Storage не остаётся «сирот».
 */
export function useFileGarbage(bucket: Bucket, userId: string, initial: string[]) {
  const initialRef = useRef(new Set(initial))

  const reset = useCallback((urls: string[]) => {
    initialRef.current = new Set(urls)
  }, [])

  const onSaved = useCallback(
    (finalUrls: string[]) => {
      const keep = new Set(finalUrls)
      for (const url of initialRef.current) {
        if (!keep.has(url)) void storageService.removeByUrl(bucket, userId, url).catch(() => undefined)
      }
      initialRef.current = keep
    },
    [bucket, userId],
  )

  const onCancel = useCallback(
    (currentUrls: string[]) => {
      for (const url of currentUrls) {
        if (!initialRef.current.has(url)) void storageService.removeByUrl(bucket, userId, url).catch(() => undefined)
      }
    },
    [bucket, userId],
  )

  return { reset, onSaved, onCancel }
}
