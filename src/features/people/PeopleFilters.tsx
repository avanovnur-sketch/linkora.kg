import { useState, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/ChipGroup'
import { Card } from '@/components/ui/display'
import { Field, Input, Switch } from '@/components/ui/inputs'
import { TagInput } from '@/components/ui/TagInput'
import { COMPANY_ACTIVITIES, SPECIALIZATIONS, WORK_FORMATS, WORK_STATUSES } from '@/constants/options'
import { useSkillSuggestions } from '@/features/jobs/useSkillSuggestions'
import { useI18n } from '@/i18n'
import type { CompanyFilters, DeveloperFilters } from '@/types/people'
import { countCompanyFilters, countDeveloperFilters } from './filterCount'

/** Статусы, по которым имеет смысл искать (без «не ищу») */
const SEARCHABLE_STATUSES = WORK_STATUSES.filter((s) => s !== 'not_looking')

function Panel({ activeCount, onReset, children }: { activeCount: number; onReset: () => void; children: ReactNode }) {
  return (
    <Card className="space-y-5 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">Фильтры</h2>
        {activeCount > 0 && (
          <Button variant="ghost" size="sm" onClick={onReset}>
            <RotateCcw className="size-3.5" /> Сбросить
          </Button>
        )}
      </div>
      {children}
    </Card>
  )
}

/** Город применяется по Enter или при уходе с поля — чтобы не искать на каждую букву */
function CityField({ value, onApply }: { value: string; onApply: (city: string) => void }) {
  const [city, setCity] = useState(value)
  const apply = () => city.trim() !== value && onApply(city.trim())
  return (
    <Field label="Город" htmlFor="people-city">
      <Input
        id="people-city"
        value={city}
        onChange={(e) => setCity(e.target.value)}
        onBlur={apply}
        onKeyDown={(e) => e.key === 'Enter' && apply()}
        placeholder="Бишкек"
        maxLength={80}
      />
    </Field>
  )
}

export function DeveloperFiltersPanel({
  value,
  onChange,
  onReset,
}: {
  value: DeveloperFilters
  onChange: (patch: Partial<DeveloperFilters>) => void
  onReset: () => void
}) {
  const { t } = useI18n()
  const suggestions = useSkillSuggestions()
  return (
    <Panel activeCount={countDeveloperFilters(value)} onReset={onReset}>
      <Field label="Навыки" htmlFor="people-skills" hint="Сначала покажем тех, у кого больше совпадений">
        <TagInput
          id="people-skills"
          value={value.skills}
          onChange={(skills) => onChange({ skills })}
          placeholder="React, Python…"
          max={10}
          suggestions={suggestions}
        />
      </Field>

      <Field label="Специализация">
        <ChipGroup
          options={SPECIALIZATIONS.map((v) => ({ value: v, label: t.options.specializations[v] }))}
          value={value.specializations as (typeof SPECIALIZATIONS)[number][]}
          onChange={(specializations) => onChange({ specializations })}
        />
      </Field>

      <Field label="Что ищет">
        <ChipGroup
          options={SEARCHABLE_STATUSES.map((v) => ({ value: v, label: t.options.workStatus[v] }))}
          value={value.workStatuses as (typeof WORK_STATUSES)[number][]}
          onChange={(workStatuses) => onChange({ workStatuses })}
        />
      </Field>

      <Field label="Формат работы">
        <ChipGroup
          options={WORK_FORMATS.map((v) => ({ value: v, label: t.options.workFormat[v] }))}
          value={value.workFormats as (typeof WORK_FORMATS)[number][]}
          onChange={(workFormats) => onChange({ workFormats })}
        />
      </Field>

      <CityField value={value.city} onApply={(city) => onChange({ city })} />
    </Panel>
  )
}

export function CompanyFiltersPanel({
  value,
  onChange,
  onReset,
}: {
  value: CompanyFilters
  onChange: (patch: Partial<CompanyFilters>) => void
  onReset: () => void
}) {
  const { t } = useI18n()
  return (
    <Panel activeCount={countCompanyFilters(value)} onReset={onReset}>
      <Field label="Сфера деятельности">
        <ChipGroup
          options={COMPANY_ACTIVITIES.map((v) => ({ value: v, label: t.options.companyActivity[v] }))}
          value={value.activities}
          onChange={(activities) => onChange({ activities })}
        />
      </Field>

      <Switch
        checked={value.verifiedOnly}
        onChange={(verifiedOnly) => onChange({ verifiedOnly })}
        label="Только проверенные"
        description="Компании, прошедшие проверку платформой"
      />

      <CityField value={value.city} onApply={(city) => onChange({ city })} />
    </Panel>
  )
}
