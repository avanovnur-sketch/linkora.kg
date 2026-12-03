import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/ChipGroup'
import { Card } from '@/components/ui/display'
import { Field, Input, Select } from '@/components/ui/inputs'
import { TagInput } from '@/components/ui/TagInput'
import { EMPLOYMENT_LABELS, EMPLOYMENT_TYPES, EXPERIENCE_LABELS, EXPERIENCE_LEVELS } from '@/constants/jobs'
import { CURRENCIES, SPECIALIZATIONS, WORK_FORMATS } from '@/constants/options'
import { useI18n } from '@/i18n'
import type { JobFilters } from '@/types/jobs'
import { useSkillSuggestions } from './useSkillSuggestions'

/** Фильтры каталога. Текстовые поля применяются по Enter или при уходе с поля. */
export function JobFiltersPanel({
  value,
  onChange,
  onReset,
  activeCount,
}: {
  value: JobFilters
  onChange: (patch: Partial<JobFilters>) => void
  onReset: () => void
  activeCount: number
}) {
  const { t } = useI18n()
  const suggestions = useSkillSuggestions()
  const [city, setCity] = useState(value.city)
  const [salary, setSalary] = useState(value.salaryFrom?.toString() ?? '')

  const applyCity = () => city.trim() !== value.city && onChange({ city: city.trim() })
  const applySalary = () => {
    const digits = salary.replace(/\D/g, '')
    const n = digits ? Math.min(Number(digits), 100_000_000) : null
    if (n !== value.salaryFrom) onChange({ salaryFrom: n })
  }

  return (
    <Card className="space-y-5 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">Фильтры</h2>
        {activeCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setCity('')
              setSalary('')
              onReset()
            }}
          >
            <RotateCcw className="size-3.5" /> Сбросить
          </Button>
        )}
      </div>

      <Field label="Опыт">
        <ChipGroup
          options={EXPERIENCE_LEVELS.map((v) => ({ value: v, label: EXPERIENCE_LABELS[v] }))}
          value={value.experience}
          onChange={(experience) => onChange({ experience })}
        />
      </Field>

      <Field label="Формат работы">
        <ChipGroup
          options={WORK_FORMATS.map((v) => ({ value: v, label: t.options.workFormat[v] }))}
          value={value.formats as (typeof WORK_FORMATS)[number][]}
          onChange={(formats) => onChange({ formats })}
        />
      </Field>

      <Field label="Занятость">
        <ChipGroup
          options={EMPLOYMENT_TYPES.map((v) => ({ value: v, label: EMPLOYMENT_LABELS[v] }))}
          value={value.employment}
          onChange={(employment) => onChange({ employment })}
        />
      </Field>

      <Field label="Специализация">
        <ChipGroup
          options={SPECIALIZATIONS.map((v) => ({ value: v, label: t.options.specializations[v] }))}
          value={value.specializations as (typeof SPECIALIZATIONS)[number][]}
          onChange={(specializations) => onChange({ specializations })}
        />
      </Field>

      <Field label="Навыки" htmlFor="filter-skills" hint="Покажем вакансии хотя бы с одним из навыков">
        <TagInput
          id="filter-skills"
          value={value.skills}
          onChange={(skills) => onChange({ skills })}
          placeholder="React, Python…"
          max={10}
          suggestions={suggestions}
        />
      </Field>

      <Field label="Город" htmlFor="filter-city">
        <Input
          id="filter-city"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          onBlur={applyCity}
          onKeyDown={(e) => e.key === 'Enter' && applyCity()}
          placeholder="Бишкек"
          maxLength={80}
        />
      </Field>

      <Field label="Зарплата от" htmlFor="filter-salary" hint="Только вакансии с зарплатой в выбранной валюте">
        <div className="flex gap-2">
          <Input
            id="filter-salary"
            inputMode="numeric"
            value={salary}
            onChange={(e) => setSalary(e.target.value.replace(/[^\d\s]/g, ''))}
            onBlur={applySalary}
            onKeyDown={(e) => e.key === 'Enter' && applySalary()}
            placeholder="50 000"
            maxLength={12}
          />
          <Select
            aria-label="Валюта"
            value={value.currency}
            onChange={(e) => onChange({ currency: e.target.value })}
            className="w-[92px]"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </Field>
    </Card>
  )
}
