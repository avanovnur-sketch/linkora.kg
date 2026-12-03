import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/ChipGroup'
import { Card } from '@/components/ui/display'
import { Field, Input, Select } from '@/components/ui/inputs'
import { CURRENCIES } from '@/constants/options'
import type { Enums } from '@/types/database'
import type { ServiceFilters } from '@/types/services'

const DELIVERY_OPTIONS = [
  { value: '1', label: 'До 1 дня' },
  { value: '3', label: 'До 3 дней' },
  { value: '7', label: 'До недели' },
  { value: '30', label: 'До месяца' },
]

const RATING_OPTIONS = [
  { value: '4.5', label: '4.5 и выше' },
  { value: '4', label: '4 и выше' },
  { value: '3', label: '3 и выше' },
]

/** Фильтры каталога услуг (категории — отдельной строкой над списком) */
export function ServiceFiltersPanel({
  value,
  onChange,
  onReset,
  activeCount,
}: {
  value: ServiceFilters
  onChange: (patch: Partial<ServiceFilters>) => void
  onReset: () => void
  activeCount: number
}) {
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

      <Field label="Тип">
        <ChipGroup
          single
          options={[
            { value: 'service', label: 'Услуги' },
            { value: 'product', label: 'Цифровые товары' },
          ]}
          value={value.kind ? [value.kind] : []}
          onChange={([k]) => onChange({ kind: k === value.kind ? null : (k as Enums<'service_kind'>) })}
        />
      </Field>

      <Field label="Цена до" htmlFor="filter-price" hint="Только предложения в выбранной валюте">
        <div className="flex gap-2">
          <Input
            id="filter-price"
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/[^\d\s]/g, ''))}
            onBlur={applyPrice}
            onKeyDown={(e) => e.key === 'Enter' && applyPrice()}
            placeholder="100"
            maxLength={12}
          />
          <Select aria-label="Валюта" value={value.currency} onChange={(e) => onChange({ currency: e.target.value })} className="w-[92px]">
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </Field>

      <Field label="Срок выполнения">
        <ChipGroup
          single
          options={DELIVERY_OPTIONS}
          value={value.deliveryMax != null ? [String(value.deliveryMax)] : []}
          onChange={([d]) => onChange({ deliveryMax: d === String(value.deliveryMax) ? null : Number(d) })}
        />
      </Field>

      <Field label="Рейтинг">
        <ChipGroup
          single
          options={RATING_OPTIONS}
          value={value.ratingMin != null ? [String(value.ratingMin)] : []}
          onChange={([r]) => onChange({ ratingMin: r === String(value.ratingMin) ? null : Number(r) })}
        />
      </Field>
    </Card>
  )
}
