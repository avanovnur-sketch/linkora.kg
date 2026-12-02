import { useNavigate } from 'react-router'
import { ExternalLink, LayoutDashboard, LogOut, Monitor, Moon, PencilLine, Sun, UserCog } from 'lucide-react'
import { Avatar } from '@/components/ui/display'
import { DropdownMenu, type MenuItem } from '@/components/ui/Popover'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useTheme, type ThemePreference } from '@/features/theme/ThemeProvider'
import { useToast } from '@/components/ui/Toast'
import { getErrorMessage } from '@/lib/errors'
import { getHomePathFor } from '@/utils/navigation'

const NEXT_THEME: Record<ThemePreference, ThemePreference> = { light: 'dark', dark: 'system', system: 'light' }
const THEME_LABEL: Record<ThemePreference, string> = { light: 'Светлая', dark: 'Тёмная', system: 'Системная' }
const THEME_ICON = { light: Sun, dark: Moon, system: Monitor }

export function AccountMenu() {
  const { user, profile, signOut } = useAuth()
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()
  const toast = useToast()

  const name = profile?.display_name || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') || user?.email || ''
  const ThemeIcon = THEME_ICON[theme]
  const onboardingDone = !!profile?.onboarding_completed

  const items: MenuItem[] = [
    onboardingDone
      ? { label: 'Личный кабинет', icon: <LayoutDashboard />, onSelect: () => navigate(ROUTES.dashboard) }
      : { label: 'Продолжить заполнение профиля', icon: <PencilLine />, onSelect: () => navigate(getHomePathFor(profile)) },
    ...(profile?.username && onboardingDone
      ? [{ label: 'Публичный профиль', icon: <ExternalLink />, onSelect: () => navigate(ROUTES.publicProfile(profile.username!)) }]
      : []),
    ...(onboardingDone ? [{ label: 'Настройки аккаунта', icon: <UserCog />, onSelect: () => navigate(ROUTES.dashboardAccount) }] : []),
    { type: 'separator' },
    { label: 'Тема', icon: <ThemeIcon />, hint: THEME_LABEL[theme], onSelect: () => setTheme(NEXT_THEME[theme]) },
    { type: 'separator' },
    {
      label: 'Выйти',
      icon: <LogOut />,
      danger: true,
      onSelect: async () => {
        try {
          await signOut()
          navigate(ROUTES.home, { replace: true })
        } catch (e) {
          toast.error(getErrorMessage(e))
        }
      },
    },
  ]

  return (
    <DropdownMenu
      label="Меню аккаунта"
      items={items}
      header={
        <div className="mb-1.5 flex items-center gap-3 border-b border-border px-3.5 pb-3 pt-2">
          <Avatar src={profile?.avatar_url} name={name} size={36} square={profile?.account_type === 'company'} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{name}</p>
            <p className="truncate text-[12px] text-subtle">{profile?.username ? `@${profile.username}` : user?.email}</p>
          </div>
        </div>
      }
      trigger={(props) => (
        <button {...props} type="button" className="rounded-full ring-offset-2 ring-offset-bg transition hover:ring-2 hover:ring-border-strong" aria-label="Меню аккаунта">
          <Avatar src={profile?.avatar_url} name={name} size={34} square={profile?.account_type === 'company'} />
        </button>
      )}
    />
  )
}
