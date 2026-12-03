import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'

/** Renderiza um componente dentro de um roteador em memória, para testes. */
export function renderWithRouter(ui: ReactNode, initialPath = '/') {
  const router = createMemoryRouter([{ path: '*', element: ui }], {
    initialEntries: [initialPath],
  })
  return { router, ...render(<RouterProvider router={router} />) }
}
