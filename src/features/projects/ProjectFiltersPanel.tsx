import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/ChipGroup'
import { Card } from '@/components/ui/display'
import { Field, Input, Select } from '@/components/ui/inputs'
import { TagInput } from '@/components/ui/TagInput'
import { CURRENCIES } from '@/constants/options'
import { LICENSE_LABELS, LISTING_LICENSES } from '@/constants/projects'
import { useSkillSuggestions } from '@/features/jobs/useSkillSuggestions'
import type { ProjectFilters } from '@/types/projects'

/** Фильтры каталога проектов (категории — отдельной строкой над списком) */
export function ProjectFiltersPanel({
  value,
  onChange,
  onReset,
  activeCount,
}: {
  value: ProjectFilters
  onChange: (patch: Partial<ProjectFilters>) => void
  onReset: () => void
  activeCount: number
}) {
  const suggestions = useSkillSuggestions()
  const [price, setPrice] = useState(value.priceMax?.toString() ?? '')

  const applyPrice = () => {
    const digits = price.replace(/\D/g, '')
    const n = digits ? Math.min(Number(digits), 100_000_000) : null
    if (n !== value.priceMax) onChange({ priceMax: n })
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
              setPrice('')
              onReset()
            }}
          >
            <RotateCcw className="size-3.5" /> Сбросить
          </Button>
        )}
      </div>

      <Field label="Технологии" htmlFor="filter-tech" hint="Покажем проекты хотя бы с одной из технологий">
        <TagInput
          id="filter-tech"
          value={value.technologies}
          onChange={(technologies) => onChange({ technologies })}
          placeholder="React, Laravel…"
          max={10}
          suggestions={suggestions}
        />
      </Field>

      <Field label="Лицензия">
        <ChipGroup
          options={LISTING_LICENSES.map((v) => ({ value: v, label: LICENSE_LABELS[v] }))}
          value={value.licenses}
          onChange={(licenses) => onChange({ licenses })}
        />
      </Field>

      <Field label="Цена до" htmlFor="filter-price" hint="Только проекты с ценой в выбранной валюте">
        <div className="flex gap-2">
          <Input
            id="filter-price"
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/[^\d\s]/g, ''))}
            onBlur={applyPrice}
            onKeyDown={(e) => e.key === 'Enter' && applyPrice()}
            placeholder="500"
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
