import type { EventType, GroupRole, GroupVisibility, PostKind, ReactionKey } from '@/types/community'

export const FEED_PAGE_SIZE = 20
export const GROUPS_PAGE_SIZE = 24
export const MEMBERS_PAGE_SIZE = 30
export const GROUP_NAME_MAX = 80
export const GROUP_DESCRIPTION_MAX = 2000
/** Адрес группы: латиница, цифры и дефис, 3–40 символов (как на сервере) */
export const GROUP_SLUG_RE = /^[a-z0-9][a-z0-9-]{2,39}$/

export const GROUP_VISIBILITY: Record<GroupVisibility, { label: string; hint: string }> = {
  open: { label: 'Открытая', hint: 'Вступает любой. Публикации видны всем и попадают в общую ленту.' },
  closed: { label: 'Закрытая', hint: 'Вступление по заявке. Публикации видят только участники.' },
}

export const GROUP_ROLE_LABELS: Record<GroupRole, string> = {
  owner: 'Владелец',
  admin: 'Администратор',
  member: 'Участник',
}

/** Предложенный адрес группы из названия (транслитерация кириллицы) */
export function slugFromName(name: string) {
  const map: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
    н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch',
    ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', ң: 'n', ө: 'o', ү: 'u',
  }
  return name
    .toLowerCase()
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '')
}
export const POST_BODY_MAX = 5000
export const POST_TITLE_MAX = 150
export const POST_IMAGES_MAX = 6
export const POST_TAGS_MAX = 5
export const COMMENT_MAX = 2000
export const POLL_OPTIONS_MAX = 10
export const COMMUNITY_IMAGE_HINT = 'JPG, PNG, WEBP или GIF до 5 МБ, не больше 6 фото'

export const REACTIONS: Array<{ key: ReactionKey; emoji: string; label: string }> = [
  { key: 'like', emoji: '👍', label: 'Нравится' },
  { key: 'heart', emoji: '❤️', label: 'Люблю' },
  { key: 'fire', emoji: '🔥', label: 'Огонь' },
  { key: 'clap', emoji: '👏', label: 'Браво' },
  { key: 'idea', emoji: '💡', label: 'Полезно' },
  { key: 'laugh', emoji: '😄', label: 'Смешно' },
]

export const REACTION_EMOJI = Object.fromEntries(REACTIONS.map((r) => [r.key, r.emoji])) as Record<ReactionKey, string>

export const POST_KIND_LABELS: Record<PostKind, string> = {
  post: 'Пост',
  question: 'Вопрос',
  event: 'Событие',
  showcase: 'Проект на отзыв',
}

export const POST_KIND_PLURAL: Record<PostKind, string> = {
  post: 'Посты',
  question: 'Вопросы',
  event: 'События',
  showcase: 'Проекты',
}

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  meetup: 'Митап',
  conference: 'Конференция',
  webinar: 'Вебинар',
  hackathon: 'Хакатон',
  contest: 'Конкурс',
  other: 'Другое',
}

/** Тег: буквы, цифры и + # . _ -, до 30 символов (как на сервере) */
export const TAG_RE = /^[a-zа-яё0-9][a-zа-яё0-9+#._-]{0,29}$/

export function normalizeTag(v: string) {
  return v.trim().replace(/^#+/, '').trim().toLowerCase()
}
