import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Award, ExternalLink, FileText, Trophy } from 'lucide-react'
import { Badge } from '@/components/ui/display'
import { FileUpload } from '@/components/ui/ImageUpload'
import { Field, Input, Select, Textarea } from '@/components/ui/inputs'
import { ACHIEVEMENT_TYPES } from '@/constants/options'
import { useFileGarbage } from '@/hooks/useFileGarbage'
import { useI18n } from '@/i18n'
import { achievementSchema, certificateSchema, type AchievementInput, type CertificateInput } from '@/schemas/developer'
import type { AchievementRow, CertificateRow } from '@/types/database'
import { formatDate } from '@/utils/format'
import { useStep } from '../context'
import { CrudSection, FormFooter, type CrudFormProps, type CrudPayload } from '../CrudSection'
import { StepActions } from '../StepActions'

function makeCertificateForm(userId: string) {
  return function CertificateForm({ initial, pending, onSubmit, onCancel, registerCancel }: CrudFormProps<'certificates'>) {
    const [file, setFile] = useState<string | null>(initial?.file_url ?? null)
    const garbage = useFileGarbage('certificates', userId, initial?.file_url ? [initial.file_url] : [])
    const {
      register,
      handleSubmit,
      formState: { errors },
    } = useForm<CertificateInput, unknown, Omit<CrudPayload<'certificates'>, 'file_url'>>({
      resolver: zodResolver(certificateSchema) as never,
      defaultValues: {
        title: initial?.title ?? '',
        issuer: initial?.issuer ?? '',
        issue_date: initial?.issue_date ?? '',
        expiry_date: initial?.expiry_date ?? '',
        credential_id: initial?.credential_id ?? '',
        credential_url: initial?.credential_url ?? '',
      },
    })
    const files = file ? [file] : []
    const cancel = () => {
      garbage.onCancel(files)
      onCancel()
    }
    const cancelLatest = useRef(cancel)
    useEffect(() => {
      cancelLatest.current = cancel
    })
    useEffect(() => {
      registerCancel?.(() => cancelLatest.current())
      return () => registerCancel?.(null)
    }, [registerCancel])
    return (
      <form
        onSubmit={handleSubmit(async (v) => {
          try {
            await onSubmit({ ...v, file_url: file })
            garbage.onSaved(files)
          } catch {
            /* ошибка уже показана */
          }
        })}
        noValidate
        className="space-y-4"
      >
        <Field label="Название сертификата" htmlFor="title" error={errors.title?.message} required>
          <Input id="title" aria-invalid={!!errors.title} {...register('title')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Кем выдан" htmlFor="issuer" error={errors.issuer?.message}>
            <Input id="issuer" placeholder="Coursera, Google, университет…" {...register('issuer')} />
          </Field>
          <Field label="ID сертификата" htmlFor="credential_id" error={errors.credential_id?.message}>
            <Input id="credential_id" {...register('credential_id')} />
          </Field>
          <Field label="Дата выдачи" htmlFor="issue_date" error={errors.issue_date?.message}>
            <Input id="issue_date" type="date" {...register('issue_date')} />
          </Field>
          <Field label="Действует до" htmlFor="expiry_date" error={errors.expiry_date?.message}>
            <Input id="expiry_date" type="date" {...register('expiry_date')} />
          </Field>
        </div>
        <Field label="Ссылка для проверки" htmlFor="credential_url" error={errors.credential_url?.message}>
          <Input id="credential_url" type="url" placeholder="https://" {...register('credential_url')} />
        </Field>
        <Field label="Файл сертификата">
          <FileUpload userId={userId} bucket="certificates" value={file} onChange={setFile} />
        </Field>
        <FormFooter
          pending={pending}
          onCancel={cancel}
        />
      </form>
    )
  }
}

function AchievementForm({ initial, pending, onSubmit, onCancel }: CrudFormProps<'achievements'>) {
  const { t } = useI18n()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AchievementInput, unknown, CrudPayload<'achievements'>>({
    resolver: zodResolver(achievementSchema) as never,
    defaultValues: {
      achievement_type: initial?.achievement_type ?? 'hackathon',
      title: initial?.title ?? '',
      description: initial?.description ?? '',
      achieved_on: initial?.achieved_on ?? '',
      url: initial?.url ?? '',
    },
  })
  return (
    <form onSubmit={handleSubmit((v) => onSubmit(v).catch(() => undefined))} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Тип" htmlFor="achievement_type">
          <Select id="achievement_type" {...register('achievement_type')}>
            {ACHIEVEMENT_TYPES.map((a) => (
              <option key={a} value={a}>
                {t.options.achievementType[a]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Дата" htmlFor="achieved_on" error={errors.achieved_on?.message}>
          <Input id="achieved_on" type="date" {...register('achieved_on')} />
        </Field>
      </div>
      <Field label="Название" htmlFor="title" error={errors.title?.message} required>
        <Input id="title" placeholder="1 место на хакатоне …" aria-invalid={!!errors.title} {...register('title')} />
      </Field>
      <Field label="Описание" htmlFor="description" error={errors.description?.message}>
        <Textarea id="description" rows={3} {...register('description')} />
      </Field>
      <Field label="Ссылка" htmlFor="url" error={errors.url?.message}>
        <Input id="url" type="url" placeholder="https://" {...register('url')} />
      </Field>
      <FormFooter pending={pending} onCancel={onCancel} />
    </form>
  )
}

export function CertificateItem({ item }: { item: Pick<CertificateRow, 'title' | 'issuer' | 'issue_date' | 'credential_url' | 'file_url'> }) {
  return (
    <div>
      <p className="font-semibold">{item.title}</p>
      <p className="mt-0.5 text-[13px] text-muted">{[item.issuer, formatDate(item.issue_date)].filter(Boolean).join(' · ')}</p>
      <div className="mt-1 flex gap-3 text-[12.5px]">
        {item.credential_url && (
          <a href={item.credential_url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-primary hover:underline">
            Проверить <ExternalLink className="size-3" />
          </a>
        )}
        {item.file_url && (
          <a href={item.file_url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-primary hover:underline">
            <FileText className="size-3" /> Файл
          </a>
        )}
      </div>
    </div>
  )
}

export function AchievementItem({ item }: { item: Pick<AchievementRow, 'achievement_type' | 'title' | 'description' | 'achieved_on' | 'url'> }) {
  const { t } = useI18n()
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold">{item.title}</p>
        <Badge>{t.options.achievementType[item.achievement_type]}</Badge>
      </div>
      {item.description && <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{item.description}</p>}
      <div className="mt-1 flex gap-3 text-[12.5px]">
        {item.achieved_on && <span className="text-subtle">{formatDate(item.achieved_on)}</span>}
        {item.url && (
          <a href={item.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-primary hover:underline">
            Подробнее <ExternalLink className="size-3" />
          </a>
        )}
      </div>
    </div>
  )
}

export function AchievementsStep() {
  const { userId } = useStep()
  const [CertForm] = useState(() => makeCertificateForm(userId))
  return (
    <div className="space-y-8">
      <CrudSection
        table="certificates"
        userId={userId}
        title="Сертификаты и дипломы"
        description="Подтверждённые сертификаты курсов, вендоров, дипломы."
        addLabel="Добавить сертификат"
        emptyTitle="Сертификатов пока нет"
        emptyIcon={<Award className="size-5" />}
        Form={CertForm}
        renderItem={(item) => <CertificateItem item={item} />}
      />
      <CrudSection
        table="achievements"
        userId={userId}
        title="Достижения"
        description="Хакатоны, конкурсы, награды, Open Source вклад, профессиональные достижения."
        addLabel="Добавить достижение"
        emptyTitle="Достижений пока нет"
        emptyIcon={<Trophy className="size-5" />}
        Form={AchievementForm}
        renderItem={(item) => <AchievementItem item={item} />}
      />
      <StepActions />
    </div>
  )
}
