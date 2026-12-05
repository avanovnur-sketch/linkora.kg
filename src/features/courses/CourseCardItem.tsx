import { Link } from 'react-router'
import { BadgeCheck, BookOpen, GraduationCap, MapPin, Users } from 'lucide-react'
import { Avatar, Badge, Card } from '@/components/ui/display'
import {
  COURSE_FORMAT_LABELS,
  COURSE_LEVEL_LABELS,
  ENROLLMENT_STATUS_LABELS,
  ENROLLMENT_STATUS_TONES,
  courseDirectionLabel,
} from '@/constants/courses'
import { ROUTES } from '@/constants/routes'
import type { CourseCard } from '@/types/courses'
import { formatCoursePrice, formatHours, formatLessons } from './format'

export function CourseCardItem({ course: c }: { course: CourseCard }) {
  const hours = formatHours(c.duration_hours)
  return (
    <Card className="group relative flex flex-col overflow-hidden transition-colors hover:border-border-strong">
      <div className="relative aspect-[16/9] bg-surface-2">
        {c.cover ? (
          <img src={c.cover} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-primary-soft to-surface-2 text-primary">
            <GraduationCap className="size-9" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge className="bg-surface/90 backdrop-blur">{courseDirectionLabel(c.direction)}</Badge>
          {c.my_status && <Badge tone={ENROLLMENT_STATUS_TONES[c.my_status]}>{ENROLLMENT_STATUS_LABELS[c.my_status]}</Badge>}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center gap-2 text-[13px]">
          <Avatar src={c.author.avatar_url} name={c.author.name} size={22} square={c.author.account_type === 'company'} />
          <span className="truncate text-muted">{c.author.name}</span>
          {c.author.is_verified && <BadgeCheck className="size-3.5 shrink-0 text-primary" aria-label="Подтверждён" />}
        </div>
        <h3 className="mt-2 text-[16px] font-semibold leading-snug">
          <Link to={ROUTES.courseDetail(c.id)} className="after:absolute after:inset-0 hover:text-primary">
            {c.title}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-[13.5px] text-muted">{c.summary}</p>

        <div className="mt-auto pt-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-subtle">
            <span>{COURSE_LEVEL_LABELS[c.level]}</span>
            <span className="flex items-center gap-1">
              {c.format !== 'online' && <MapPin className="size-3.5" aria-hidden />}
              {COURSE_FORMAT_LABELS[c.format]}
              {c.format !== 'online' && c.city && `, ${c.city}`}
            </span>
            <span className="flex items-center gap-1">
              <BookOpen className="size-3.5" aria-hidden /> {formatLessons(c.lessons_count)}
              {hours && ` · ${hours}`}
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2 border-t border-border pt-3">
            <p className="text-[16px] font-bold">{formatCoursePrice(c)}</p>
            {c.students_count > 0 && (
              <span className="flex items-center gap-1 text-[12px] text-subtle">
                <Users className="size-3.5" aria-hidden /> {c.students_count}
              </span>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}
