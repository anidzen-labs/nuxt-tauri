import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { desktop } from '../helpers/tauri'

const webview = { setZoom: vi.fn(async (_level: number) => {}) }
const store = new Map<string, string>()

vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => desktop.on }))
vi.mock('@tauri-apps/api/webview', () => ({ getCurrentWebview: () => webview }))

const { ZOOM_STORE, listenZoomKeys, nearestZoom, restoreZoom, stepZoom, useWindowZoom } = await import('../../src/runtime/app/composables/zoom')
const plugin = (await import('../../src/runtime/app/plugins/zoom.client')).default as unknown as () => void

class Target extends EventTarget {}

const key = (code: string, extra: Partial<KeyboardEventInit> = {}) => {
  const event = new Event('keydown', { cancelable: true }) as Event & { code: string, altKey: boolean, ctrlKey: boolean, metaKey: boolean }
  return Object.assign(event, { code, altKey: false, ctrlKey: true, metaKey: false, ...extra })
}

beforeEach(() => {
  desktop.on = true
  vi.stubGlobal('window', new Target())
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) })
})

afterEach(async () => {
  await useWindowZoom().reset()
  desktop.on = false
  store.clear()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('zoom levels', () => {
  it('snaps to the nearest level and steps within the ends', () => {
    expect(nearestZoom(1.04)).toBe(1)
    expect(nearestZoom(1.3)).toBe(1.25)
    expect(stepZoom(1, 1)).toBe(1.1)
    expect(stepZoom(1, -1)).toBe(0.9)
    expect(stepZoom(2, 1)).toBe(2)
    expect(stepZoom(0.5, -1)).toBe(0.5)
  })
})

describe('useWindowZoom', () => {
  it('zooms the webview, remembers the level and shares it between callers', async () => {
    const zoom = useWindowZoom()
    expect(zoom.desktop).toBe(true)
    await zoom.zoomIn()
    expect(webview.setZoom).toHaveBeenLastCalledWith(1.1)
    expect(useWindowZoom().level.value).toBe(1.1)
    expect(store.get(ZOOM_STORE)).toBe('1.1')
    await zoom.zoomOut()
    await zoom.zoomOut()
    expect(zoom.level.value).toBe(0.9)
    await zoom.reset()
    expect(zoom.level.value).toBe(1)
  })

  it('keeps the level but touches nothing in a browser', async () => {
    desktop.on = false
    const zoom = useWindowZoom()
    await zoom.set(1.5)
    expect(zoom.level.value).toBe(1.5)
    expect(webview.setZoom).not.toHaveBeenCalled()
    expect(store.size).toBe(0)
  })

  it('brings back the saved level and ignores a missing one', async () => {
    const zoom = useWindowZoom()
    await restoreZoom(zoom)
    expect(webview.setZoom).not.toHaveBeenCalled()
    store.set(ZOOM_STORE, '1.25')
    await restoreZoom(zoom)
    expect(zoom.level.value).toBe(1.25)
  })
})

describe('a zoom that did not come', () => {
  it('shows what the window really has and counts quick steps from what was asked', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const zoom = useWindowZoom()
    await zoom.reset()
    await Promise.all([zoom.zoomIn(), zoom.zoomIn()])
    expect([zoom.level.value, webview.setZoom.mock.lastCall]).toEqual([1.25, [1.25]])

    webview.setZoom.mockRejectedValueOnce(new Error('no window'))
    await zoom.zoomIn()
    expect([zoom.level.value, store.get(ZOOM_STORE)]).toEqual([1.25, '1.25'])
    await zoom.zoomIn()
    expect(zoom.level.value).toBe(1.5)

    webview.setZoom.mockImplementationOnce(async () => {
      void zoom.set(2)
      throw new Error('no window')
    })
    await zoom.reset()
    await vi.waitFor(() => expect(zoom.level.value).toBe(2))
    expect(quiet).toHaveBeenCalledTimes(2)
    quiet.mockRestore()
  })

  it('works without a place to remember it', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const closed = () => {
      throw new Error('closed')
    }
    vi.stubGlobal('localStorage', { getItem: closed, setItem: closed })
    const zoom = useWindowZoom()
    await restoreZoom(zoom)
    await zoom.set(1.5)
    expect(zoom.level.value).toBe(1.5)
    expect(quiet).toHaveBeenCalledOnce()
    quiet.mockRestore()
  })
})

describe('zoom keys', () => {
  it('turns Ctrl or Cmd with plus, minus and zero into zoom steps and leaves other keys alone', async () => {
    const zoom = { zoomIn: vi.fn(async () => {}), zoomOut: vi.fn(async () => {}), reset: vi.fn(async () => {}) }
    const target = new Target()
    const stop = listenZoomKeys(zoom, target)
    for (const code of ['Equal', 'NumpadAdd']) {
      target.dispatchEvent(key(code))
    }
    target.dispatchEvent(key('Minus', { ctrlKey: false, metaKey: true }))
    target.dispatchEvent(key('NumpadSubtract'))
    target.dispatchEvent(key('Digit0'))
    target.dispatchEvent(key('Numpad0'))
    const plain = key('Equal', { ctrlKey: false })
    const alt = key('Equal', { altKey: true })
    const other = key('KeyK')
    for (const event of [plain, alt, other]) {
      target.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(zoom.zoomIn).toHaveBeenCalledTimes(2)
    expect(zoom.zoomOut).toHaveBeenCalledTimes(2)
    expect(zoom.reset).toHaveBeenCalledTimes(2)
    stop()
    target.dispatchEvent(key('Equal'))
    expect(zoom.zoomIn).toHaveBeenCalledTimes(2)
  })

  it('listens on the window only inside Tauri', async () => {
    store.set(ZOOM_STORE, '1.5')
    plugin()
    await vi.waitFor(() => expect(webview.setZoom).toHaveBeenCalledWith(1.5))
    ;(window as unknown as Target).dispatchEvent(key('Digit0'))
    await vi.waitFor(() => expect(useWindowZoom().level.value).toBe(1))

    desktop.on = false
    vi.clearAllMocks()
    plugin()
    expect(webview.setZoom).not.toHaveBeenCalled()
  })
})
