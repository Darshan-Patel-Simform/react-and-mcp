import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { FormField } from '@/components/form-field'
import { Button, Card } from '@/components/ui'
import { errorMessage } from '@/lib/api-error'
import { useLogin } from './api'
import { loginSchema, type LoginInput } from './schemas'

// Public demo accounts documented by DummyJSON.
const DEMO_USERS = [
  { role: 'Admin', username: 'emilys', password: 'emilyspass' },
  { role: 'Moderator', username: 'oliviaw', password: 'oliviawpass' },
  { role: 'User', username: 'averyp', password: 'averyppass' },
]

export function Component() {
  const login = useLogin()
  const { register, handleSubmit, reset, formState: { errors } } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  })

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <Card className="w-full max-w-sm">
        <h1 className="text-xl font-semibold">Sign in</h1>
        <p className="mt-1 text-sm text-muted">Pick a demo account to fill the form.</p>
        <div className="my-4 flex gap-2">
          {DEMO_USERS.map(({ role, ...credentials }) => (
            <Button key={role} variant="secondary" className="flex-1" onClick={() => reset(credentials)}>{role}</Button>
          ))}
        </div>
        <form noValidate className="space-y-4" onSubmit={handleSubmit((values) => login.mutate(values))}>
          <FormField label="Username" autoComplete="username" error={errors.username?.message} {...register('username')} />
          <FormField label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
          {login.isError && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{errorMessage(login.error)}</p>}
          <Button type="submit" className="w-full" disabled={login.isPending}>
            {login.isPending ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </Card>
    </main>
  )
}
