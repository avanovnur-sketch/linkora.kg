import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Download } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { Checkbox } from '@/components/ui/inputs'
import { FullPageSpinner } from '@/components/ui/display'
import { LINK_KEYS, type LinkKey } from '@/constants/options'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { developerService } from '@/services/developer.service'
import { formatMoney } from '@/utils/format'
import { INTL_LOCALE } from '@/i18n/locale'

const monthFmt = new Intl.DateTimeFormat(INTL_LOCALE, { month: 'short', year: 'numeric' })
const month = (d: string | null) => (d ? monthFmt.format(new Date(d)).replace(' г.', '') : '')
const period = (start: string | null, end: string | null, current?: boolean) =>
  [month(start), current ? 'по наст. время' : month(end)].filter(Boolean).join(' — ')

/** Резюме специалиста для печати и сохранения в PDF (через печать браузера) */
export default function ResumePage() {
  const { user, profile } = useAuth()
  const { t } = useI18n()
  const uid = user!.id
  const [showEmail, setShowEmail] = useState(true)
  const [showSalary, setShowSalary] = useState(false)

  const data = useQuery({
    queryKey: ['resume', uid],
    queryFn: async () => {
      const [dev, skills, work, edu, portfolio, certs] = await Promise.all([
        developerService.getProfile(uid),
        developerService.listMySkills(uid),
        developerService.list('work_experience', uid),
        developerService.list('education', uid),
        developerService.list('portfolio_projects', uid),
        developerService.list('certificates', uid),
      ])
      return { dev, skills, work, edu, portfolio, certs }
    },
  })

  const name =
    profile?.display_name?.trim() || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') || profile?.username || ''
  usePageTitle(name ? `Резюме — ${name}` : 'Резюме')

  if (data.isPending) return <FullPageSpinner />
  if (data.isError) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <ErrorState description={getErrorMessage(data.error)} onRetry={() => data.refetch()} />
      </div>
    )
  }

  const { dev, skills, work, edu, portfolio, certs } = data.data
  const place = [profile?.city, profile?.country].filter(Boolean).join(', ')
  const links = (dev?.links ?? {}) as Partial<Record<LinkKey, string>>
  const linkItems = LINK_KEYS.filter((k) => links[k]).map((k) => ({ key: k, label: t.options.links[k], value: links[k]! }))
  const salary = formatMoney(dev?.salary_min, dev?.salary_max, dev?.salary_currency)
  const specs = (dev?.specializations ?? []).map((s) =>
    s === 'other' && dev?.other_specialization
      ? dev.other_specialization
      : ((t.options.specializations as Record<string, string>)[s] ?? s),
  )
  const formats = (dev?.work_formats ?? []).map((f) => (t.options.workFormat as Record<string, string>)[f] ?? f)
  const sortedWork = [...work].sort((a, b) => (b.start_date ?? '').localeCompare(a.start_date ?? ''))
  const sortedEdu = [...edu].sort((a, b) => (b.start_date ?? '').localeCompare(a.start_date ?? ''))

  return (
    <div className="min-h-screen bg-bg print:bg-white">
      {/* Панель управления — не печатается */}
      <div className="sticky top-0 z-10 border-b border-border bg-surface/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[860px] flex-wrap items-center gap-3 px-4 py-3">
          <Link to={ROUTES.developerProfile} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
            <ArrowLeft className="size-4" /> К анкете
          </Link>
          <div className="ml-auto flex flex-wrap items-center gap-4">
            <Checkbox checked={showEmail} onChange={(e) => setShowEmail(e.target.checked)} label="Email" />
            <Checkbox checked={showSalary} onChange={(e) => setShowSalary(e.target.checked)} label="Зарплата" />
            <Button onClick={() => window.print()}>
              <Download className="size-4" /> Скачать PDF
            </Button>
          </div>
        </div>
        <p className="mx-auto max-w-[860px] px-4 pb-3 text-[12.5px] text-subtle">
          В окне печати выберите «Сохранить как PDF». Резюме собирается из вашей анкеты — чтобы что-то изменить, отредактируйте анкету.
        </p>
      </div>

      {/* Лист резюме: всегда светлый, независимо от темы */}
      <article className="resume-sheet mx-auto my-6 max-w-[860px] bg-white px-8 py-9 text-[13.5px] leading-relaxed text-[#1d1d1f] shadow-card sm:px-12 print:my-0 print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-start gap-5 border-b border-[#e5e5ea] pb-5">
          {profile?.avatar_url && (
            <img src={profile.avatar_url} alt="" className="size-20 shrink-0 rounded-xl object-cover" />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-[26px] font-bold leading-tight text-[#111]">{name}</h1>
            {(dev?.desired_position || dev?.headline) && (
              <p className="mt-1 text-[15px] font-medium text-[#3b55f0]">{dev?.desired_position || dev?.headline}</p>
            )}
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#555]">
              {place && <span>{place}</span>}
              {showEmail && user?.email && <span>{user.email}</span>}
              {formats.length > 0 && <span>{formats.join(', ')}</span>}
              {dev?.open_to_relocation && <span>Готов к переезду</span>}
              {showSalary && salary && <span>Ожидания: {salary}</span>}
            </div>
            {linkItems.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#555]">
                {linkItems.map((l) => (
                  <span key={l.key}>
                    {l.label}: <span className="text-[#3b55f0]">{l.value.replace(/^https?:\/\/(www\.)?/, '')}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </header>

        {(dev?.about || dev?.short_bio) && (
          <Section title="О себе">
            <p className="whitespace-pre-line">{dev?.about || dev?.short_bio}</p>
          </Section>
        )}

        {(specs.length > 0 || skills.length > 0) && (
          <Section title="Навыки">
            {specs.length > 0 && <p className="mb-2 font-medium">{specs.join(' · ')}</p>}
            {skills.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {skills.map((s) => (
                  <li key={s.id} className="rounded-md border border-[#e5e5ea] px-2 py-0.5 text-[12.5px]">
                    {s.skill.name}
                    <span className="text-[#888]"> · {(t.options.skillLevel as Record<string, string>)[s.level] ?? s.level}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}

        {sortedWork.length > 0 && (
          <Section title="Опыт">
            {sortedWork.map((w) => (
              <Entry
                key={w.id}
                title={[w.position, w.company].filter(Boolean).join(' — ')}
                meta={[period(w.start_date, w.end_date, w.is_current), (t.options.experienceType as Record<string, string>)[w.experience_type]]
                  .filter(Boolean)
                  .join(' · ')}
              >
                {w.description && <p className="whitespace-pre-line">{w.description}</p>}
                {w.achievements && <p className="mt-1 whitespace-pre-line text-[#444]">{w.achievements}</p>}
                {w.technologies?.length ? <p className="mt-1 text-[12.5px] text-[#666]">{w.technologies.join(', ')}</p> : null}
              </Entry>
            ))}
          </Section>
        )}

        {portfolio.length > 0 && (
          <Section title="Проекты">
            {portfolio.slice(0, 6).map((p) => (
              <Entry key={p.id} title={p.title} meta={[p.role, month(p.created_on)].filter(Boolean).join(' · ')}>
                {p.description && <p className="line-clamp-4 whitespace-pre-line">{p.description}</p>}
                {p.technologies?.length ? <p className="mt-1 text-[12.5px] text-[#666]">{p.technologies.join(', ')}</p> : null}
                {(p.demo_url || p.github_url) && (
                  <p className="mt-1 text-[12.5px] text-[#3b55f0]">
                    {[p.demo_url, p.github_url].filter(Boolean).map((u) => u!.replace(/^https?:\/\/(www\.)?/, '')).join(' · ')}
                  </p>
                )}
              </Entry>
            ))}
          </Section>
        )}

        {sortedEdu.length > 0 && (
          <Section title="Образование">
            {sortedEdu.map((e) => (
              <Entry
                key={e.id}
                title={e.institution}
                meta={[e.specialization, e.degree_level, period(e.start_date, e.end_date, e.status === 'studying')].filter(Boolean).join(' · ')}
              >
                {e.description && <p className="whitespace-pre-line">{e.description}</p>}
              </Entry>
            ))}
          </Section>
        )}

        {certs.length > 0 && (
          <Section title="Сертификаты">
            <ul className="space-y-1">
              {certs.map((c) => (
                <li key={c.id}>
                  <span className="font-medium">{c.title}</span>
                  <span className="text-[#666]">{[c.issuer, month(c.issue_date)].filter(Boolean).map((x) => ` · ${x}`).join('')}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {dev?.languages?.length ? (
          <Section title="Языки">
            <p>{dev.languages.join(', ')}</p>
          </Section>
        ) : null}

        <footer className="mt-8 border-t border-[#e5e5ea] pt-3 text-[11px] text-[#999]">
          {profile?.username ? `Профиль на Linkora: linkora-kg.vercel.app/u/${profile.username}` : 'Linkora'}
        </footer>
      </article>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 break-inside-avoid-page">
      <h2 className="mb-2.5 text-[12px] font-bold uppercase tracking-[0.08em] text-[#3b55f0]">{title}</h2>
      <div className="space-y-3.5">{children}</div>
    </section>
  )
}

function Entry({ title, meta, children }: { title: string; meta?: string; children?: ReactNode }) {
  return (
    <div className="break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="font-semibold text-[#111]">{title}</h3>
        {meta && <span className="text-[12.5px] text-[#777]">{meta}</span>}
      </div>
      {children && <div className="mt-1">{children}</div>}
    </div>
  )
}
