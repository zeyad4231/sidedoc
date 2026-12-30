import type { Role, User } from './api'

const COLOURS = ['#1f5fa8', '#c2571a', '#6a4a9c']
export const colourOf = (user: User) => COLOURS[(user.id - 1) % COLOURS.length]
export const firstName = (user: User) => user.name.split(' ')[0]

export const ROLE_LABEL: Record<Role, string> = {
  owner: 'Owner',
  editor: 'Can edit',
  viewer: 'Can view',
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const calendar = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

export function timeAgo(iso: string): string {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return relative.format(-minutes, 'minute')
  if (minutes < 60 * 24) return relative.format(-Math.round(minutes / 60), 'hour')
  if (minutes < 60 * 24 * 7) return relative.format(-Math.round(minutes / 1440), 'day')
  return calendar.format(new Date(iso))
}
