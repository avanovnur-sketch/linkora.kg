import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/display'
import { Field, Input, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { getErrorMessage } from '@/lib/errors'
import { contactSchema, type ContactInput, type ContactOutput } from '@/schemas/project'
import { projectsService } from '@/services/projects.service'
import type { ProjectDetail } from '@/types/projects'

/** Первое сообщение продавцу: вопрос и, по желанию, своя цена */
export function ContactSellerModal({
  open,
  onClose,
  project,
  onSent,
}: {
  open: boolean
  onClose: () => void
  project: ProjectDetail
  onSent: (inquiryId: string) => void
}) {
  const { run, pending } = useSubmitLock()
  const canOffer = project.license !== 'open_source'
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<ContactInput, unknown, ContactOutput>({
    resolver: zodResolver(contactSchema),
    defaultValues: { body: '', offer: '' },
  })
  const body = useWatch({ control, name: 'body' }) ?? ''

  const submit = handleSubmit((v) =>
    run(async () => {
      try {
        onSent(await projectsService.contactSeller(project.id, v.body, canOffer ? v.offer : null))
      } catch (e) {
        setError('root', { message: getErrorMessage(e) })
      }
    }),
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Написать продавцу"
      description={`${project.title} · ${project.seller.name}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={submit} loading={pending}>
            Отправить
          </Button>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {errors.root?.message && <Alert tone="danger">{errors.root.message}</Alert>}
        <Field
          label="Сообщение"
          htmlFor="contact-body"
          required
          error={errors.body?.message}
          hint={`${body.length} / 2000 · Например: что входит в стоимость, можно ли доработать под ваш бизнес`}
        >
          <Textarea id="contact-body" rows={5} maxLength={2000} {...register('body')} />
        </Field>
        {canOffer && (
          <Field
            label={`Ваша цена, ${project.currency}`}
            htmlFor="contact-offer"
            optional
            error={errors.offer?.message}
            hint="Если хотите предложить свою цену — продавец увидит её отдельно"
          >
            <Input id="contact-offer" inputMode="numeric" maxLength={12} placeholder="Например, 300" {...register('offer')} />
          </Field>
        )}
        <p className="text-[12.5px] text-subtle">
          Продавец увидит ваше имя и аватар. Не передавайте пароли и данные карт в переписке.
        </p>
      </form>
    </Modal>
  )
}
