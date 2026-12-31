import { useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuthStore } from '@/stores/auth-store'
import { ErrorPanel } from '@/components/ui'
import type { Role } from './schemas'

export function RequireAuth() {
  const user = useAuthStore((s) => s.user)
  const endedByUser = useAuthStore((s) => s.endedByUser)
  const [startedSignedIn] = useState(user !== null)
  const location = useLocation()
  if (!user) {
    // After a deliberate sign-out the next person must not land on this user's page.
    const signedOutHere = startedSignedIn && endedByUser
    return <Navigate to="/login" replace state={signedOutHere ? null : { from: location.pathname + location.search }} />
  }
  return <Outlet />
}

/** UI-level authorisation only; a real API must enforce the same rule. */
export function RequireRole({ role }: { role: Role }) {
  const user = useAuthStore((s) => s.user)
  if (user?.role !== role) {
    return <ErrorPanel message={`This page needs the "${role}" role. You are signed in as "${user?.role}".`} />
  }
  return <Outlet />
}

export function GuestOnly() {
  const user = useAuthStore((s) => s.user)
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  return user ? <Navigate to={from} replace /> : <Outlet />
}
