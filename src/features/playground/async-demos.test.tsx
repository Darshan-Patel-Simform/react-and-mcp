import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { API, server } from '@/test/server'
import { AsyncDemos } from './async-demos'

it('keeps the comment text when sending fails', async () => {
  server.use(http.post(`${API}/comments/add`, () => HttpResponse.json({ message: 'Down' }, { status: 500 })))
  const user = userEvent.setup()
  render(<AsyncDemos />)
  await user.type(screen.getByLabelText('Comment'), 'Hello')
  await user.click(screen.getByRole('button', { name: 'Send' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Down')
  expect(screen.getByLabelText('Comment')).toHaveValue('Hello')
})
