import { useMemo, useRef, useState, type ReactNode } from 'react'
import { ReportDialog, type ReportTargetState } from '@/features/messenger/dialogs'
import { CommunityContext, type CommunityActions, type ComposerRequest } from './context'
import { PostComposer } from './PostComposer'

/** Окно публикации и жалобы — одно на страницу, открывается из любой карточки */
export function CommunityProvider({ children }: { children: ReactNode }) {
  const [composer, setComposer] = useState<ComposerRequest | null>(null)
  const [report, setReport] = useState<ReportTargetState>(null)
  const openCount = useRef(0)
  const [composerKey, setComposerKey] = useState(0)

  const actions = useMemo<CommunityActions>(
    () => ({
      compose: (r) => {
        openCount.current += 1
        setComposerKey(openCount.current)
        setComposer(r)
      },
      report: (t) => setReport(t),
    }),
    [],
  )

  return (
    <CommunityContext.Provider value={actions}>
      {children}
      {composer && <PostComposer key={composerKey} request={composer} onClose={() => setComposer(null)} />}
      <ReportDialog target={report} onClose={() => setReport(null)} />
    </CommunityContext.Provider>
  )
}
