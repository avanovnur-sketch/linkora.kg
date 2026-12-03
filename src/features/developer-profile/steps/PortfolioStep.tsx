import { useEffect, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ExternalLink, FolderKanban, Tag } from 'lucide-react'
import { BrandIcon } from '@/components/ui/BrandIcon'
import { Badge } from '@/components/ui/display'
import { GalleryUpload } from '@/components/ui/ImageUpload'
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/inputs'
import { TagInput } from '@/components/ui/TagInput'
import { PROJECT_CATEGORIES, PROJECT_STATUSES, PROJECT_TYPES } from '@/constants/options'
import { useFileGarbage } from '@/hooks/useFileGarbage'
import { useI18n } from '@/i18n'
import { projectSchema, type ProjectInput } from '@/schemas/developer'
import type { PortfolioProjectRow } from '@/types/database'
import { formatMonthYear } from '@/utils/format'
import { useStep } from '../context'
import { CrudSection, FormFooter, type CrudFormProps, type CrudPayload } from '../CrudSection'
import { StepActions } from '../StepActions'

function makeProjectForm(userId: string) {
  return function ProjectForm({ initial, pending, onSubmit, onCancel, registerCancel }: CrudFormProps<'portfolio_projects'>) {
    const { t } = useI18n()
    const [screens, setScreens] = useState<string[]>(initial?.screenshots ?? [])
    const garbage = useFileGarbage('portfolio', userId, initial?.screenshots ?? [])
    const {
      register,
      handleSubmit,
      control,
      formState: { errors },
    } = useForm<ProjectInput, unknown, Omit<CrudPayload<'portfolio_projects'>, 'screenshots'>>({
      resolver: zodResolver(projectSchema) as never,
      defaultValues: {
        title: initial?.title ?? '',
        description: initial?.description ?? '',
        category: initial?.category ?? '',
        video_url: initial?.video_url ?? '',
        demo_url: initial?.demo_url ?? '',
        github_url: initial?.github_url ?? '',
        figma_url: initial?.figma_url ?? '',
        technologies: initial?.technologies ?? [],
        role: initial?.role ?? '',
        contribution: initial?.contribution ?? '',
        created_on: initial?.created_on ?? '',
        status: initial?.status ?? 'completed',
        project_type: initial?.project_type ?? 'personal',
        ready_for_sale: initial?.ready_for_sale ?? false,
      },
    })

    const cancel = () => {
      garbage.onCancel(screens)
      onCancel()
    }
    // Закрытие окна крестиком тоже должно удалить несохранённые скриншоты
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
            await onSubmit({ ...v, screenshots: screens })
            garbage.onSaved(screens)
          } catch {
            /* ошибка уже показана */
          }
        })}
        noValidate
        className="space-y-4"
      >
        <Field label="Название" htmlFor="title" error={errors.title?.message} required>
          <Input id="title" aria-invalid={!!errors.title} {...register('title')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Категория" htmlFor="category">
            <Select id="category" {...register('category')}>
              <option value="">Не выбрана</option>
              {PROJECT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Тип проекта" htmlFor="project_type">
            <Select id="project_type" {...register('project_type')}>
              {PROJECT_TYPES.map((p) => (
                <option key={p} value={p}>
                  {t.options.projectType[p]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Статус" htmlFor="status">
            <Select id="status" {...register('status')}>
              {PROJECT_STATUSES.map((p) => (
                <option key={p} value={p}>
                  {t.options.projectStatus[p]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Описание" htmlFor="description" error={errors.description?.message}>
          <Textarea id="description" rows={4} {...register('description')} />
        </Field>
        <Field label="Скриншоты">
          <GalleryUpload userId={userId} bucket="portfolio" value={screens} onChange={setScreens} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Демо" htmlFor="demo_url" error={errors.demo_url?.message}>
            <Input id="demo_url" type="url" placeholder="https://" {...register('demo_url')} />
          </Field>
          <Field label="GitHub" htmlFor="github_url" error={errors.github_url?.message}>
            <Input id="github_url" type="url" placeholder="https://github.com/…" {...register('github_url')} />
          </Field>
          <Field label="Figma" htmlFor="figma_url" error={errors.figma_url?.message}>
            <Input id="figma_url" type="url" placeholder="https://www.figma.com/…" {...register('figma_url')} />
          </Field>
          <Field label="Видео" htmlFor="video_url" error={errors.video_url?.message} hint="YouTube, Loom, Vimeo">
            <Input id="video_url" type="url" placeholder="https://" {...register('video_url')} />
          </Field>
        </div>
        <Field label="Технологии" htmlFor="technologies">
          <Controller control={control} name="technologies" render={({ field }) => <TagInput id="technologies" value={field.value} onChange={field.onChange} placeholder="React, Supabase…" />} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ваша роль" htmlFor="role" error={errors.role?.message}>
            <Input id="role" placeholder="Frontend-разработчик" {...register('role')} />
          </Field>
          <Field label="Дата создания" htmlFor="created_on" error={errors.created_on?.message}>
            <Input id="created_on" type="date" {...register('created_on')} />
          </Field>
        </div>
        <Field label="Индивидуальный вклад" htmlFor="contribution" error={errors.contribution?.message}>
          <Textarea id="contribution" rows={3} placeholder="Что именно сделали вы" {...register('contribution')} />
        </Field>
        <Checkbox
          label="Готов к продаже"
          description="Отметка в портфолио. Выставить проект на продажу можно в разделе «Проекты → Продать проект»."
          {...register('ready_for_sale')}
        />
        <FormFooter pending={pending} onCancel={cancel} />
      </form>
    )
  }
}

export function ProjectItem({ item }: { item: PortfolioProjectRow }) {
  const { t } = useI18n()
  return (
    <div className="flex gap-4">
      {item.screenshots[0] ? (
        <img src={item.screenshots[0]} alt="" className="hidden h-20 w-32 shrink-0 rounded-lg border border-border object-cover sm:block" />
      ) : (
        <div className="hidden h-20 w-32 shrink-0 place-items-center rounded-lg border border-border bg-surface-2 text-subtle sm:grid">
          <FolderKanban className="size-6" />
        </div>
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">{item.title}</p>
          <Badge>{t.options.projectType[item.project_type]}</Badge>
          <Badge tone={item.status === 'completed' || item.status === 'maintained' ? 'success' : 'neutral'}>{t.options.projectStatus[item.status]}</Badge>
          {item.ready_for_sale && (
            <Badge tone="warning">
              <Tag className="size-3" /> Готов к продаже
            </Badge>
          )}
        </div>
        {item.description && <p className="mt-1 line-clamp-2 text-[13px] text-muted">{item.description}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12.5px]">
          {item.created_on && <span className="text-subtle">{formatMonthYear(item.created_on)}</span>}
          {item.demo_url && (
            <a href={item.demo_url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-primary hover:underline">
              Демо <ExternalLink className="size-3" />
            </a>
          )}
          {item.github_url && (
            <a href={item.github_url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-muted hover:text-fg">
              <BrandIcon brand="github" className="size-3.5" /> GitHub
            </a>
          )}
        </div>
      </div>
    </div>
  )
}

export function PortfolioSection({ userId }: { userId: string }) {
  const [Form] = useState(() => makeProjectForm(userId))
  return (
    <CrudSection
      table="portfolio_projects"
      userId={userId}
      description="Личные, учебные, коммерческие, командные и Open Source проекты."
      addLabel="Добавить проект"
      emptyTitle="В портфолио пока нет проектов"
      emptyIcon={<FolderKanban className="size-5" />}
      Form={Form}
      modalSize="lg"
      renderItem={(item) => <ProjectItem item={item} />}
    />
  )
}

export function PortfolioStep() {
  const { userId } = useStep()
  return (
    <div className="space-y-6">
      <PortfolioSection userId={userId} />
      <StepActions />
    </div>
  )
}
