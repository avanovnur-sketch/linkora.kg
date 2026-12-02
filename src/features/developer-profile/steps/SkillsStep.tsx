import { useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Sparkles, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge, EmptyState, Spinner } from '@/components/ui/display'
import { Checkbox, Field, Input, Select } from '@/components/ui/inputs'
import { ErrorState } from '@/components/ui/ErrorState'
import { useToast } from '@/components/ui/Toast'
import { SKILL_CATEGORIES, SKILL_LEVELS } from '@/constants/options'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { skillSchema, type SkillInput } from '@/schemas/developer'
import { developerService, type DeveloperSkillWithSkill } from '@/services/developer.service'
import type { Enums, SkillRow } from '@/types/database'
import { useStep } from '../context'
import { StepActions } from '../StepActions'

type SkillOutput = { name: string; category: string; level: string; years_experience: number | null; wants_to_learn_more: boolean }

export function SkillsStep() {
  const { t } = useI18n()
  const { userId } = useStep()
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  const queryClient = useQueryClient()
  const mineKey = useMemo(() => queryKeys.developerSkills(userId), [userId])
  const catalogQuery = useQuery({
    queryKey: queryKeys.skillCatalog(),
    queryFn: () => developerService.listSkillCatalog(),
    staleTime: 5 * 60_000,
  })
  const mineQuery = useQuery({ queryKey: mineKey, queryFn: () => developerService.listMySkills(userId) })
  const catalog = useMemo<SkillRow[]>(() => catalogQuery.data ?? [], [catalogQuery.data])
  const mine = mineQuery.data ?? null

  /** Оптимистичное обновление списка навыков в кэше */
  const setMine = (fn: (list: DeveloperSkillWithSkill[] | null) => DeveloperSkillWithSkill[] | null) =>
    queryClient.setQueryData<DeveloperSkillWithSkill[]>(mineKey, (old) => fn(old ?? null) ?? undefined)

  const load = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: mineKey }),
        queryClient.invalidateQueries({ queryKey: queryKeys.skillCatalog() }),
      ]),
    [queryClient, mineKey],
  )

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<SkillInput, unknown, SkillOutput>({
    resolver: zodResolver(skillSchema),
    defaultValues: { name: '', category: 'other', level: 'intermediate', years_experience: '', wants_to_learn_more: false },
  })

  const name = useWatch({ control, name: 'name' })
  const mineIds = useMemo(() => new Set((mine ?? []).map((s) => s.skill_id)), [mine])
  const suggestions = useMemo(() => {
    const q = name.trim().toLowerCase()
    if (!q) return []
    return catalog.filter((s) => s.name.toLowerCase().includes(q) && !mineIds.has(s.id)).slice(0, 6)
  }, [name, catalog, mineIds])

  const add = handleSubmit((v) =>
    run(async () => {
      try {
        const existing = catalog.find((s) => s.name.toLowerCase() === v.name.toLowerCase())
        const skill = existing ?? (await developerService.getOrCreateSkill(v.name, v.category))
        await developerService.addSkill(userId, {
          skillId: skill.id,
          level: v.level as Enums<'skill_level'>,
          years: v.years_experience,
          wantsToLearn: v.wants_to_learn_more,
        })
        reset({ name: '', category: v.category, level: 'intermediate', years_experience: '', wants_to_learn_more: false })
        await load()
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    }),
  )

  const quickAdd = (s: SkillRow) =>
    run(async () => {
      try {
        await developerService.addSkill(userId, { skillId: s.id, level: 'intermediate', years: null, wantsToLearn: false })
        await load()
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    })

  const updateSkill = async (id: string, patch: Partial<Pick<DeveloperSkillWithSkill, 'level' | 'wants_to_learn_more'>>) => {
    setMine((list) => list?.map((s) => (s.id === id ? { ...s, ...patch } : s)) ?? null)
    try {
      await developerService.updateSkill(id, patch)
    } catch (e) {
      toast.error(getErrorMessage(e))
      void load()
    }
  }

  const remove = async (id: string) => {
    setMine((list) => list?.filter((s) => s.id !== id) ?? null)
    try {
      await developerService.removeSkill(id)
    } catch (e) {
      toast.error(getErrorMessage(e))
      void load()
    }
  }

  const popular = useMemo(() => catalog.filter((s) => s.is_system && !mineIds.has(s.id)), [catalog, mineIds])

  return (
    <div className="space-y-7">
      {/* Добавление */}
      <form onSubmit={add} noValidate className="rounded-xl border border-border bg-bg/60 p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_90px]">
          <Field label="Навык или технология" htmlFor="skill-name" error={errors.name?.message}>
            <div className="relative">
              <Input id="skill-name" autoComplete="off" placeholder="Например, React" {...register('name')} />
              {suggestions.length > 0 && (
                <div className="absolute z-20 mt-1 w-full animate-scale-in overflow-hidden rounded-xl border border-border bg-surface shadow-lg">
                  {suggestions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-surface-2"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        setValue('name', s.name)
                        setValue('category', s.category)
                      }}
                    >
                      {s.name}
                      <span className="text-[11.5px] text-subtle">{t.options.skillCategory[s.category as keyof typeof t.options.skillCategory]}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Field>
          <Field label="Категория" htmlFor="skill-cat">
            <Select id="skill-cat" {...register('category')}>
              {SKILL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t.options.skillCategory[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Уровень" htmlFor="skill-level">
            <Select id="skill-level" {...register('level')}>
              {SKILL_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {t.options.skillLevel[l]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Лет опыта" htmlFor="skill-years" error={errors.years_experience?.message}>
            <Input id="skill-years" inputMode="decimal" placeholder="1.5" {...register('years_experience')} />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <Checkbox label="Готов изучать дальше" {...register('wants_to_learn_more')} />
          <Button type="submit" size="sm" loading={pending}>
            <Plus className="size-4" /> Добавить навык
          </Button>
        </div>
      </form>

      {/* Быстрое добавление */}
      {popular.length > 0 && (
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-muted">
            <Sparkles className="size-4 text-primary" /> Популярные технологии — нажмите, чтобы добавить
          </p>
          <div className="flex flex-wrap gap-1.5">
            {popular.slice(0, 28).map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={pending}
                onClick={() => quickAdd(s)}
                className="rounded-full border border-border-strong px-3 py-1 text-[12.5px] text-muted transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
              >
                + {s.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Мои навыки */}
      <div>
        <h3 className="mb-3 text-[15px] font-semibold">
          Мои навыки {mine && mine.length > 0 && <span className="text-muted">· {mine.length}</span>}
        </h3>
        {mineQuery.isError ? (
          <ErrorState description={getErrorMessage(mineQuery.error)} onRetry={() => mineQuery.refetch()} />
        ) : !mine ? (
          <Spinner />
        ) : mine.length === 0 ? (
          <EmptyState title="Навыки ещё не добавлены" description="Добавьте хотя бы один навык — это обязательное поле профиля." />
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {mine.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{s.skill.name}</p>
                  <p className="text-[12px] text-subtle">
                    {t.options.skillCategory[s.skill.category as keyof typeof t.options.skillCategory]}
                    {s.years_experience != null && ` · ${s.years_experience} г. опыта`}
                  </p>
                </div>
                {s.wants_to_learn_more && <Badge tone="primary">Изучаю дальше</Badge>}
                <Select
                  aria-label="Уровень"
                  className="h-8 w-36 text-[13px]"
                  value={s.level}
                  onChange={(e) => updateSkill(s.id, { level: e.target.value as Enums<'skill_level'> })}
                >
                  {SKILL_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {t.options.skillLevel[l]}
                    </option>
                  ))}
                </Select>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => updateSkill(s.id, { wants_to_learn_more: !s.wants_to_learn_more })}
                  title="Готов изучать дальше"
                  aria-pressed={s.wants_to_learn_more}
                >
                  <Sparkles className={s.wants_to_learn_more ? 'size-4 text-primary' : 'size-4'} />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => remove(s.id)} aria-label={`Удалить ${s.skill.name}`}>
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <StepActions />
    </div>
  )
}
