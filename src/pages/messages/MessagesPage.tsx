import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { MessagesSquare } from 'lucide-react'
import { Spinner } from '@/components/ui/display'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { ChatList } from '@/features/messenger/ChatList'
import { ChatView } from '@/features/messenger/ChatView'
import { NewChatDialog } from '@/features/messenger/dialogs'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { messengerService } from '@/services/messenger.service'

/** Высота окна мессенджера: экран минус шапка, отступы страницы и мобильная навигация */
const PANEL_H =
  'h-[calc(100dvh-var(--header-h)-var(--content-bottom)-6.5rem)] sm:h-[calc(100dvh-var(--header-h)-var(--content-bottom)-7.5rem)] lg:h-[calc(100dvh-var(--header-h)-4rem)]'

export default function MessagesPage() {
  const { chatId } = useParams()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [newOpen, setNewOpen] = useState(false)
  const view = pathname.startsWith(ROUTES.messagesArchive) ? 'archive' : 'all'

  // «Написать» из профиля: /messages?to=username → открыть или создать личный чат
  const to = params.get('to')
  const opened = useRef<string | null>(null)
  useEffect(() => {
    if (!to || opened.current === to) return
    opened.current = to
    messengerService.openDirect(to.trim().replace(/^@/, '').toLowerCase()).then(
      (id) => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.messengerAll() })
        navigate(ROUTES.chat(id), { replace: true })
      },
      (err) => {
        toast.error(getErrorMessage(err))
        navigate(ROUTES.messages, { replace: true })
      },
    )
  }, [to, navigate, queryClient, toast])

  return (
    <div className={cn('flex min-h-[420px] overflow-hidden rounded-2xl border border-border bg-surface shadow-card', PANEL_H)}>
      <aside
        className={cn(
          'w-full shrink-0 border-border md:w-[300px] md:border-r lg:w-[320px]',
          chatId || to ? 'hidden md:block' : 'block',
        )}
      >
        <ChatList view={view} activeId={chatId} onNewChat={() => setNewOpen(true)} />
      </aside>

      <section className={cn('min-w-0 flex-1 bg-bg', chatId || to ? 'block' : 'hidden md:block')}>
        {chatId ? (
          <ChatView key={chatId} chatId={chatId} />
        ) : to ? (
          <div className="grid h-full place-items-center">
            <Spinner label="Открываем чат" />
          </div>
        ) : (
          <div className="grid h-full place-items-center p-6 text-center">
            <div>
              <span className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
                <MessagesSquare className="size-6" />
              </span>
              <p className="font-semibold">Выберите чат</p>
              <p className="mt-1 max-w-xs text-sm text-muted">
                Или начните новый — по имени пользователя либо кнопкой «Написать на Linkora» в профиле.
              </p>
            </div>
          </div>
        )}
      </section>

      <NewChatDialog open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  )
}
