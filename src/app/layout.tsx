import { NavLink, Outlet, ScrollRestoration, useNavigation } from 'react-router'
import { Button } from '@/components/ui'
import { useAuthStore } from '@/stores/auth-store'
import { selectCount, useCartStore } from '@/stores/cart-store'
import { useThemeStore } from '@/stores/theme-store'

const links = [
  { to: '/', label: 'Dashboard' },
  { to: '/products', label: 'Products' },
  { to: '/posts', label: 'Posts' },
  { to: '/users', label: 'Users', adminOnly: true },
  { to: '/interceptors', label: 'Interceptor lab' },
  { to: '/mcp', label: 'MCP' },
  { to: '/playground', label: 'React features' },
]

export function Layout() {
  const user = useAuthStore((s) => s.user)
  const signOut = useAuthStore((s) => s.signOut)
  const cartCount = useCartStore(selectCount)
  const { theme, toggle } = useThemeStore()
  const isNavigating = useNavigation().state !== 'idle'

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-brand text-white' : 'hover:bg-line/60'}`

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:p-3">Skip to content</a>
      <header className="sticky top-0 z-10 border-b border-line bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="font-semibold">React POC</span>
          <nav aria-label="Main" className="flex flex-1 flex-wrap gap-1">
            {links.filter((l) => !l.adminOnly || user?.role === 'admin').map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'} className={linkClass}>{l.label}</NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <NavLink to="/cart" className={linkClass}>Cart ({cartCount})</NavLink>
            <Button variant="ghost" onClick={toggle}>{theme === 'dark' ? 'Light' : 'Dark'} mode</Button>
            <Button variant="ghost" onClick={signOut}>Sign out</Button>
          </div>
        </div>
        {isNavigating && <div role="progressbar" aria-label="Loading page" className="h-0.5 animate-pulse bg-brand" />}
      </header>
      <main id="main" className="mx-auto max-w-7xl px-4 py-8"><Outlet /></main>
      <ScrollRestoration />
    </div>
  )
}
