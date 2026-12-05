import { ShieldCheck } from 'lucide-react'
import { SectionLanding } from './SectionLanding'

export function AdminPage() {
  return (
    <SectionLanding
      icon={ShieldCheck}
      title="Администрирование"
      description="Раздел виден только администраторам. Права проверяются на сервере: обычный пользователь не может выдать себе роль администратора."
      stage="Этап 12"
      planned={[
        'Пользователи, компании и роли',
        'Проверка компаний и продавцов',
        'Модерация публикаций и жалобы',
        'Управление категориями',
        'Статистика и журнал действий',
      ]}
    />
  )
}
