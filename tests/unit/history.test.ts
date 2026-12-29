import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { desktop } from '../helpers/tauri'
import { router } from '../helpers/imports'
import { listenHistoryInput, useNavigationHistory } from '../../src/runtime/app/composables/history'

vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => desktop.on }))

const goTo = (path: string, state: Record<string, unknown> | null) => {
  router.options.history.state = state
  router.currentRoute.value = { fullPath: path }
}

class Target extends EventTarget {}

const key = (code: string, extra: Partial<KeyboardEventInit> = {}) => {
  const event = new Event('keydown', { cancelable: true }) as Event & { code: string, altKey: boolean, ctrlKey: boolean, metaKey: boolean, shiftKey: boolean }
  return Object.assign(event, { code, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...extra })
}

const mouse = (type: 'mousedown' | 'mouseup', button: number) => Object.assign(new Event(type, { cancelable: true }), { button })

beforeEach(() => {
  router.back = vi.fn()
  router.forward = vi.fn()
  goTo('/', {})
})

afterEach(() => {
  desktop.on = false
})

describe('useNavigationHistory', () => {
  it('follows the stack of the router as the route changes', () => {
    const history = useNavigationHistory()
    expect(history.canGoBack.value).toBe(false)
    expect(history.canGoForward.value).toBe(false)

    goTo('/patients', { back: '/', forward: null })
    expect(history.canGoBack.value).toBe(true)
    expect(history.canGoForward.value).toBe(false)

    goTo('/', { back: null, forward: '/patients' })
    expect(history.canGoBack.value).toBe(false)
    expect(history.canGoForward.value).toBe(true)

    goTo('/start', null)
    expect(history.canGoBack.value).toBe(false)
  })

  it('steps only where the stack goes', () => {
    const history = useNavigationHistory()
    history.back()
    history.forward()
    expect(router.back).not.toHaveBeenCalled()
    expect(router.forward).not.toHaveBeenCalled()

    goTo('/patients/7', { back: '/patients', forward: '/patients/7/visits' })
    history.back()
    history.forward()
    expect(router.back).toHaveBeenCalledOnce()
    expect(router.forward).toHaveBeenCalledOnce()
  })
})

describe('listenHistoryInput', () => {
  it('steps on Alt+arrows, the browser keys and the side buttons of a mouse', () => {
    const target = new Target()
    const history = { back: vi.fn(), forward: vi.fn() }
    const stop = listenHistoryInput(history, target)

    for (const event of [key('ArrowLeft', { altKey: true }), key('BrowserBack'), mouse('mouseup', 3)]) {
      target.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    }
    for (const event of [key('ArrowRight', { altKey: true }), key('BrowserForward'), mouse('mouseup', 4)]) {
      target.dispatchEvent(event)
    }
    expect(history.back).toHaveBeenCalledTimes(3)
    expect(history.forward).toHaveBeenCalledTimes(3)

    const press = mouse('mousedown', 3)
    target.dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
    expect(history.back).toHaveBeenCalledTimes(3)

    stop()
    target.dispatchEvent(key('ArrowLeft', { altKey: true }))
    expect(history.back).toHaveBeenCalledTimes(3)
  })

  it('leaves other keys, other buttons and handled events alone', () => {
    const target = new Target()
    const history = { back: vi.fn(), forward: vi.fn() }
    listenHistoryInput(history, target)

    const plain = key('ArrowLeft')
    const word = key('ArrowLeft', { altKey: true, ctrlKey: true })
    const select = key('ArrowRight', { altKey: true, shiftKey: true })
    const click = mouse('mouseup', 0)
    const press = mouse('mousedown', 0)
    for (const event of [plain, word, select, click, press]) {
      target.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    }

    const handled = key('ArrowLeft', { altKey: true })
    handled.preventDefault()
    target.dispatchEvent(handled)
    expect(history.back).not.toHaveBeenCalled()
    expect(history.forward).not.toHaveBeenCalled()
  })
})

describe('history plugin', () => {
  it('listens in the window of a desktop app only', async () => {
    const add = vi.fn()
    vi.stubGlobal('window', { addEventListener: add })
    const { default: plugin } = await import('../../src/runtime/app/plugins/history.client')
    const setup = plugin as unknown as () => void

    setup()
    expect(add).not.toHaveBeenCalled()

    desktop.on = true
    setup()
    expect(add.mock.calls.map(([type]) => type)).toEqual(['keydown', 'mousedown', 'mouseup'])
    vi.unstubAllGlobals()
  })
})
