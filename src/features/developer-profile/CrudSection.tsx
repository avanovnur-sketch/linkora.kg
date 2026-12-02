import { useCallback, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { Modal } from '@/components/ui/Modal'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { useToast } from '@/components/ui/Toast'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { developerService } from '@/services/developer.service'
import type { Database } from '@/types/database'

type Tables = Database['public']['Tables']
export type CrudTable = 'education' | 'work_experience' | 'portfolio_projects' | 'certificates' | 'achievements'
type Row<T extends CrudTable> = Tables[T]['Row']
export type CrudPayload<T extends CrudTable> = Omit<Tables[T]['Insert'], 'user_id' | 'id'>

export type CrudFormProps<T extends CrudTable> = {
  initial: Row<T> | null
  pending: boolean
  onSubmit: (payload: CrudPayload<T>) => Promise<void>
  onCancel: () => void
  /** Форма может зарегистрировать свою отмену (например, удаление несохранённых файлов) — вызовется при закрытии окна крестиком */
  registerCancel?: (fn: (() => void) | null) => void
}

/**
 * Универсальный раздел «список записей + модальная форма».
 * Все изменения сразу сохраняются в Supabase (RLS гарантирует доступ только к своим записям).
 */
export function CrudSection<T extends CrudTable>({
  table,
  userId,
  title,
  description,
  addLabel,
  emptyTitle,
  emptyIcon,
  Form,
  renderItem,
  modalSize = 'md',
}: {
  table: T
  userId: string
  title?: ReactNode
  description?: ReactNode
  addLabel: string
  emptyTitle: string
  emptyIcon?: ReactNode
  Form: ComponentType<CrudFormProps<T>>
  renderItem: (item: Row<T>) => ReactNode
  modalSize?: 'sm' | 'md' | 'lg'
}) {
  const toast = useToast()
  const confirm = useConfirm()
  const cancelRef = useRef<(() => void) | null>(null)
  const [editing, setEditing] = useState<Row<T> | null | 'new'>(null)
  const [pending, setPending] = useState(false)
  const queryClient = useQueryClient()
  const listKey = useMemo(() => queryKeys.developerSection(table, userId), [table, userId])
  const listQuery = useQuery({ queryKey: listKey, queryFn: () => developerService.list(table, userId) })
  const items = listQuery.data ?? null

  const registerCancel = useCallback((fn: (() => void) | null) => {
    cancelRef.current = fn
  }, [])

  const load = useCallback(() => queryClient.invalidateQueries({ queryKey: listKey }), [queryClient, listKey])

  const submit = async (payload: CrudPayload<T>) => {
    if (pending) return
    setPending(true)
    try {
      if (editing && editing !== 'new') {
        await developerService.update(table, (editing as { id: string }).id, payload as Tables[T]['Update'])
      } else {
        await developerService.insert(table, { ...payload, user_id: userId } as Tables[T]['Insert'])
      }
      cancelRef.current = null
      setEditing(null)
      toast.success('Сохранено')
      await load()
    } catch (e) {
      toast.error(getErrorMessage(e))
      throw e
    } finally {
      setPending(false)
    }
  }

  const remove = async (item: Row<T>) => {
    const ok = await confirm({ title: 'Удалить запись?', description: 'Запись будет удалена без возможности восстановления.' })
    if (!ok) return
    try {
      await developerService.remove(table, (item as { id: string }).id)
      await load()
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  return (
    <section className="space-y-3">
      {(title || description) && (
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            {title && <h3 className="text-[15px] font-semibold">{title}</h3>}
            {description && <p className="text-[13px] text-muted">{description}</p>}
          </div>
          {items && items.length > 0 && (
            <Button size="sm" variant="outline" onClick={() => setEditing('new')}>
              <Plus className="size-4" /> {addLabel}
            </Button>
          )}
        </div>
      )}

      {listQuery.isError ? (
        <ErrorState description={getErrorMessage(listQuery.error)} onRetry={() => listQuery.refetch()} />
      ) : !items ? (
        <SkeletonCard />
      ) : items.length === 0 ? (
        <EmptyState
          icon={emptyIcon}
          title={emptyTitle}
          action={
            <Button size="sm" onClick={() => setEditing('new')}>
              <Plus className="size-4" /> {addLabel}
            </Button>
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => (
            <li
              key={(item as { id: string }).id}
              className="group flex gap-3 rounded-xl border border-border bg-surface px-4 py-3.5 transition-colors hover:border-border-strong"
            >
              <div className="min-w-0 flex-1">{renderItem(item)}</div>
              <div className="flex shrink-0 gap-0.5">
                <Button variant="ghost" size="icon" onClick={() => setEditing(item)} aria-label="Изменить">
                  <Pencil className="size-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => remove(item)} aria-label="Удалить">
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={editing !== null} onClose={() => {
          if (pending) return
          if (cancelRef.current) cancelRef.current()
          else setEditing(null)
        }} title={editing === 'new' ? addLabel : 'Редактирование'} size={modalSize}>
        {editing !== null && (
          <Form
            key={editing === 'new' ? 'new' : (editing as { id: string }).id}
            initial={editing === 'new' ? null : editing}
            pending={pending}
            onSubmit={submit}
            onCancel={() => setEditing(null)}
            registerCancel={registerCancel}
          />
        )}
      </Modal>
    </section>
  )
}

export function FormFooter({ pending, onCancel }: { pending: boolean; onCancel: () => void }) {
  return (
    <div className="-mx-5 -mb-5 mt-6 flex justify-end gap-2 border-t border-border bg-surface px-5 py-3.5 sm:-mx-6 sm:px-6">
      <Button variant="ghost" onClick={onCancel} disabled={pending}>
        Отмена
      </Button>
      <Button type="submit" loading={pending}>
        Сохранить
      </Button>
    </div>
  )
}
