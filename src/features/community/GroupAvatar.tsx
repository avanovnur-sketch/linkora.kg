import { Avatar } from '@/components/ui/display'
import { communityService } from '@/services/community.service'

/** Аватар группы: картинка из бакета community или буквы названия */
export function GroupAvatar({ group, size = 40, className }: { group: { name: string; avatar: string | null }; size?: number; className?: string }) {
  return (
    <Avatar
      src={group.avatar ? communityService.imageUrl(group.avatar) : null}
      name={group.name}
      size={size}
      square
      className={className}
    />
  )
}
