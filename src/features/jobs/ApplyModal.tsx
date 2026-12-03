import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/display'
import { Field, Input, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/features/auth/AuthProvider'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { getErrorMessage } from '@/lib/errors'
import { applySchema, type ApplyValues } from '@/schemas/job'
import { jobsService } from '@/services/jobs.service'

/** Отклик: сопроводительное письмо и контакт. Резюме — профиль на платформе. */
export function ApplyModal({
  open,
  onClose,
  jobId,
  jobTitle,
  companyName,
  onApplied,
}: {
  open: boolean
  onClose: () => void
  jobId: string
  jobTitle: string
  companyName: string
  onApplied: () => void
}) {
  const { user, profile } = useAuth()
  const { run, pending } = useSubmitLock()
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<ApplyValues>({
    resolver: zodResolver(applySchema),
    defaultValues: { cover_letter: '', contact: user?.email ?? '' },
  })
  const letter = useWatch({ control, name: 'cover_letter' }) ?? ''

  const submit = handleSubmit((v) =>
    run(async () => {
      try {
        await jobsService.apply(jobId, v.cover_letter, v.contact)
        onApplied()
      } catch (e) {
        setError('root', { message: getErrorMessage(e) })
      }
    }),
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Отклик на вакансию"
      description={`${jobTitle} · ${companyName}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={submit} loading={pending}>
            Отправить отклик
          </Button>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {errors.root?.message && <Alert tone="danger">{errors.root.message}</Alert>}
        <Alert tone="info" title="Компания увидит ваш профиль">
          Вместо резюме компания получит ссылку на ваш профиль{profile?.username ? ` @${profile.username}` : ''}: имя,
          заголовок и аватар. Остальные разделы — по вашим настройкам приватности.
        </Alert>
        <Field
          label="Сопроводительное письмо"
          htmlFor="cover_letter"
          optional
          error={errors.cover_letter?.message}
          hint={`${letter.length} / 5000 · Коротко: почему вам интересна вакансия и чем вы полезны`}
        >
          <Textarea id="cover_letter" rows={6} maxLength={5000} {...register('cover_letter')} />
        </Field>
        <Field
          label="Как с вами связаться"
          htmlFor="contact"
          optional
          error={errors.contact?.message}
          hint="Email, телефон или Telegram. Увидит только эта компания."
        >
          <Input id="contact" maxLength={200} {...register('contact')} />
        </Field>
      </form>
    </Modal>
  )
}
