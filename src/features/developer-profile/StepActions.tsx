import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useI18n } from '@/i18n'
import { useStep } from './context'

/**
 * Кнопки внизу шага. onSave(andNext) должен сохранить данные шага.
 * Если onSave не передан — шаг сохраняется отдельно (списки), кнопки лишь фиксируют прогресс.
 */
export function StepActions({
  onSave,
  pending,
  formId,
}: {
  onSave?: (andNext: boolean) => void
  pending?: boolean
  formId?: string
}) {
  const { t } = useI18n()
  const { mode, step, totalSteps, goTo, complete } = useStep()
  const isLast = step === totalSteps

  const trigger = (andNext: boolean) => {
    if (onSave) onSave(andNext)
    else void complete(andNext)
  }

  return (
    <div className="sticky bottom-0 z-10 -mx-5 mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface/95 px-5 py-3.5 backdrop-blur sm:-mx-7 sm:px-7">
      <div>
        {step > 1 && (
          <Button variant="ghost" onClick={() => goTo(step - 1)} disabled={pending}>
            <ArrowLeft className="size-4" /> {t.common.back}
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {mode === 'onboarding' ? (
          <>
            <Button
              variant="outline"
              type={formId ? 'submit' : 'button'}
              form={formId}
              data-next="false"
              onClick={formId ? undefined : () => trigger(false)}
              disabled={pending}
            >
              {t.common.save}
            </Button>
            {!isLast && (
              <Button type={formId ? 'submit' : 'button'} form={formId} data-next="true" onClick={formId ? undefined : () => trigger(true)} loading={pending}>
                {t.onboarding.wizard.saveAndNext} <ArrowRight className="size-4" />
              </Button>
            )}
          </>
        ) : (
          <Button type={formId ? 'submit' : 'button'} form={formId} data-next="false" onClick={formId ? undefined : () => trigger(false)} loading={pending}>
            {t.common.save}
          </Button>
        )}
      </div>
    </div>
  )
}

/** Определяет, какая кнопка отправила форму (Сохранить / Сохранить и далее) */
export function submitterWantsNext(e?: React.BaseSyntheticEvent): boolean {
  const native = e?.nativeEvent as SubmitEvent | undefined
  const btn = native?.submitter as HTMLElement | null | undefined
  return btn?.dataset.next === 'true'
}
