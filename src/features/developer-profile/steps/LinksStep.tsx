import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Globe } from 'lucide-react'
import { BrandIcon, type Brand } from '@/components/ui/BrandIcon'
import { Field, Input } from '@/components/ui/inputs'
import { useToast } from '@/components/ui/Toast'
import { LINK_KEYS, LINK_PLACEHOLDERS, type LinkKey } from '@/constants/options'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { linksSchema, type LinksInput } from '@/schemas/developer'
import { developerService } from '@/services/developer.service'
import { useStep } from '../context'
import { StepActions } from '../StepActions'
import { submitterWantsNext } from '../submitter'

const BRANDS: Partial<Record<LinkKey, Brand>> = {
  github: 'github',
  gitlab: 'gitlab',
  linkedin: 'linkedin',
  figma: 'figma',
  behance: 'behance',
  dribbble: 'dribbble',
  telegram: 'telegram',
}

export function LinkIcon({ k }: { k: LinkKey }) {
  const brand = BRANDS[k]
  if (brand) return <BrandIcon brand={brand} className="size-4" />
  return <Globe className="size-4" />
}

export function LinksStep() {
  const { t } = useI18n()
  const { dev, userId, reload, complete } = useStep()
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  const current = (dev.links ?? {}) as Record<string, string>

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LinksInput>({
    resolver: zodResolver(linksSchema),
    defaultValues: Object.fromEntries(LINK_KEYS.map((k) => [k, current[k] ?? ''])) as LinksInput,
  })

  const onSubmit = handleSubmit((v, e) =>
    run(async () => {
      const cleaned: Record<string, string> = {}
      for (const k of LINK_KEYS) {
        const val = (v[k] ?? '').trim()
        if (!val) continue
        cleaned[k] = k === 'telegram' && !val.startsWith('@') ? `@${val}` : val
      }
      try {
        await developerService.updateLinks(userId, cleaned)
        await reload()
        await complete(submitterWantsNext(e))
      } catch (err) {
        toast.error(getErrorMessage(err))
      }
    }),
  )

  return (
    <>
      <form id="step-form" onSubmit={onSubmit} noValidate className="space-y-5">
        <p className="text-sm text-muted">
          Все ссылки необязательны. Чтобы подтвердить владение аккаунтом GitHub и показать репозитории, подключите его в
          разделе «Подключённые аккаунты».
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {LINK_KEYS.map((k) => (
            <Field key={k} label={<span className="inline-flex items-center gap-2"><LinkIcon k={k} /> {t.options.links[k]}</span>} htmlFor={`link-${k}`} error={errors[k]?.message}>
              <Input
                id={`link-${k}`}
                type={k === 'telegram' ? 'text' : 'url'}
                placeholder={LINK_PLACEHOLDERS[k]}
                aria-invalid={!!errors[k]}
                {...register(k)}
              />
            </Field>
          ))}
        </div>
      </form>
      <StepActions formId="step-form" pending={pending} />
    </>
  )
}

