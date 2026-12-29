import { vi } from 'vitest'

export const desktop = { on: false }

export const handlers = new Map<string, (payload: unknown) => void>()

export const win = {
  isMaximized: vi.fn(async () => true),
  onResized: vi.fn(async (handler: () => void) => {
    handlers.set('resized', handler)
    return vi.fn()
  }),
  onFocusChanged: vi.fn(async (handler: (event: { payload: boolean }) => void) => {
    handlers.set('focus', payload => handler({ payload: payload as boolean }))
    return vi.fn()
  }),
  minimize: vi.fn(async () => {}),
  toggleMaximize: vi.fn(async () => {}),
  close: vi.fn(async () => {}),
  hide: vi.fn(async () => {}),
  show: vi.fn(async () => {}),
  unminimize: vi.fn(async () => {}),
  setFocus: vi.fn(async () => {}),
  startDragging: vi.fn(async () => {}),
  setAlwaysOnTop: vi.fn(async (_on: boolean) => {}),
  setTitle: vi.fn(async (_title: string) => {}),
}

export const invoke = vi.fn(async (_command: string, _args: Record<string, unknown>): Promise<unknown> => null)

export const tick = () => new Promise(resolve => setTimeout(resolve, 0))
