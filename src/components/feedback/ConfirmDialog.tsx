import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'

type ConfirmOptions = {
  title: string
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** danger — для необратимых действий (удаление) */
  tone?: 'danger' | 'primary'
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

/**
 * Подтверждение опасных действий в едином стиле приложения.
 * Использование: const confirm = useConfirm(); if (await confirm({ title: 'Удалить?' })) …
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((v: boolean) => void) | null>(null)

  const confirm = useCallback<ConfirmFn>((opts) => {
    resolver.current?.(false)
    setOptions(opts)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const close = (value: boolean) => {
    resolver.current?.(value)
    resolver.current = null
    setOptions(null)
  }

  const danger = (options?.tone ?? 'danger') === 'danger'

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={!!options}
        onClose={() => close(false)}
        size="sm"
        title={
          <span className="flex items-center gap-2.5">
            {danger && (
              <span className="grid size-8 place-items-center rounded-lg bg-danger-soft text-danger">
                <TriangleAlert className="size-4" />
              </span>
            )}
            {options?.title}
          </span>
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => close(false)}>
              {options?.cancelLabel ?? 'Отмена'}
            </Button>
            <Button variant={danger ? 'danger' : 'primary'} onClick={() => close(true)}>
              {options?.confirmLabel ?? (danger ? 'Удалить' : 'Подтвердить')}
            </Button>
          </>
        }
      >
        <div className="text-sm text-muted">{options?.description ?? 'Это действие нельзя отменить.'}</div>
      </Modal>
    </ConfirmContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useConfirm() {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm должен использоваться внутри ConfirmProvider')
  return ctx
}
