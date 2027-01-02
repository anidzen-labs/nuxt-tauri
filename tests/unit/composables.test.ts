import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { desktop, handlers, invoke, tick, win } from '../helpers/tauri'

const shortcuts = new Map<string, (event: { state: string }) => void>()
const unregister = vi.fn(async (_accelerator: string) => {})
const listeners = new Map<string, (event: { payload: unknown }) => void>()
const unlisten = vi.fn()
const listen = vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
  listeners.set(name, handler)
  return unlisten
})
const emit = vi.fn(async (_name: string, _payload?: unknown) => {})
const autostart = { on: false }
const relaunch = vi.fn(async () => {})
const update = {
  version: '1.2.0',
  body: 'Faster call window',
  close: vi.fn(async () => {}),
  downloadAndInstall: vi.fn(async (progress: (event: unknown) => void) => {
    progress({ event: 'Started', data: { contentLength: 200 } })
    progress({ event: 'Progress', data: { chunkLength: 50 } })
    progress({ event: 'Finished' })
  }),
}
const check = vi.fn(async (_options?: unknown): Promise<typeof update | null> => update)

vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => desktop.on, invoke }))
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => win }))
vi.mock('@tauri-apps/api/event', () => ({
  listen,
  emit,
}))
vi.mock('@tauri-apps/plugin-global-shortcut', () => ({
  register: async (accelerator: string, handler: (event: { state: string }) => void) => {
    shortcuts.set(accelerator, handler)
  },
  unregister,
}))
vi.mock('@tauri-apps/plugin-autostart', () => ({
  isEnabled: async () => autostart.on,
  enable: async () => {
    autostart.on = true
  },
  disable: async () => {
    autostart.on = false
  },
}))
vi.mock('@tauri-apps/plugin-updater', () => ({ check }))
vi.mock('@tauri-apps/plugin-process', () => ({ relaunch }))

await Promise.all([
  import('@tauri-apps/api/core'),
  import('@tauri-apps/api/window'),
  import('@tauri-apps/api/event'),
  import('@tauri-apps/plugin-global-shortcut'),
  import('@tauri-apps/plugin-autostart'),
  import('@tauri-apps/plugin-updater'),
  import('@tauri-apps/plugin-process'),
])

const { isTauri } = await import('../../src/runtime/app/composables/tauri')
const { useAppWindow } = await import('../../src/runtime/app/composables/window')
const { emitTauriEvent, useTauriEvent } = await import('../../src/runtime/app/composables/events')
const { useGlobalShortcut } = await import('../../src/runtime/app/composables/shortcut')
const { useAutostart } = await import('../../src/runtime/app/composables/autostart')
const { useUpdater } = await import('../../src/runtime/app/composables/updater')
const { createSecureStore, useSecureStore } = await import('../../src/runtime/app/composables/secure')
const { invokeTauri, TauriUnavailableError } = await import('../../src/runtime/app/composables/command')
const { runtime } = await import('../helpers/imports')

beforeEach(() => {
  desktop.on = true
  vi.stubGlobal('window', {})
})

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  handlers.clear()
  shortcuts.clear()
  listeners.clear()
  autostart.on = false
})

describe('isTauri', () => {
  it('is false on a server and in a browser', () => {
    vi.unstubAllGlobals()
    expect(isTauri()).toBe(false)
    vi.stubGlobal('window', {})
    desktop.on = false
    expect(isTauri()).toBe(false)
    desktop.on = true
    expect(isTauri()).toBe(true)
  })
})

describe('useAppWindow', () => {
  it('follows the window and drives it', async () => {
    const scope = effectScope()
    const window = scope.run(() => useAppWindow())!
    await vi.waitFor(() => expect(win.onFocusChanged).toHaveBeenCalled())
    await tick()
    expect(window.maximized.value).toBe(true)
    win.isMaximized.mockResolvedValueOnce(false)
    handlers.get('resized')!(undefined)
    await tick()
    expect(window.maximized.value).toBe(false)
    handlers.get('focus')!(false)
    expect(window.focused.value).toBe(false)

    await window.minimize()
    await window.toggleMaximize()
    await window.hide()
    await window.reveal()
    await window.startDragging()
    await window.setAlwaysOnTop(true)
    await window.setTitle('Incoming call')
    await window.close()
    expect(win.minimize).toHaveBeenCalled()
    expect(win.toggleMaximize).toHaveBeenCalled()
    expect(win.show).toHaveBeenCalled()
    expect(win.unminimize).toHaveBeenCalled()
    expect(win.setFocus).toHaveBeenCalled()
    expect(win.setAlwaysOnTop).toHaveBeenCalledWith(true)
    expect(win.setTitle).toHaveBeenCalledWith('Incoming call')
    expect(win.close).toHaveBeenCalled()

    const stops = await Promise.all(win.onResized.mock.results.map(result => result.value))
    scope.stop()
    expect(stops[0]).toHaveBeenCalled()
  })

  it('stops listeners that arrive after the scope is gone', async () => {
    const scope = effectScope()
    scope.run(() => useAppWindow())
    scope.stop()
    await vi.waitFor(() => expect(win.onFocusChanged).toHaveBeenCalled())
    await tick()
    const stop = await win.onResized.mock.results[0]!.value
    expect(stop).toHaveBeenCalled()
  })

  it('does nothing in a browser', async () => {
    desktop.on = false
    const window = useAppWindow()
    await window.minimize()
    expect(window.desktop).toBe(false)
    expect(win.minimize).not.toHaveBeenCalled()
  })
})

describe('events and shortcuts', () => {
  it('listens until the scope stops and emits', async () => {
    const seen: unknown[] = []
    const scope = effectScope()
    scope.run(() => useTauriEvent<string>('call', event => seen.push(event.payload)))
    await vi.waitFor(() => expect(listeners.has('call')).toBe(true))
    await tick()
    listeners.get('call')!({ payload: '+374 91 204 118' })
    expect(seen).toEqual(['+374 91 204 118'])
    scope.stop()
    expect(unlisten).toHaveBeenCalled()
    await emitTauriEvent('answer', { id: 1 })
    expect(emit).toHaveBeenCalledWith('answer', { id: 1 })
  })

  it('fires a shortcut on press only and releases it with the scope', async () => {
    const pressed = vi.fn()
    const scope = effectScope()
    scope.run(() => useGlobalShortcut('CommandOrControl+Shift+F', pressed))
    await vi.waitFor(() => expect(shortcuts.has('CommandOrControl+Shift+F')).toBe(true))
    await tick()
    shortcuts.get('CommandOrControl+Shift+F')!({ state: 'Released' })
    shortcuts.get('CommandOrControl+Shift+F')!({ state: 'Pressed' })
    expect(pressed).toHaveBeenCalledOnce()
    scope.stop()
    expect(unregister).toHaveBeenCalledWith('CommandOrControl+Shift+F')
  })

  it('stays quiet in a browser', async () => {
    desktop.on = false
    useTauriEvent('call', vi.fn())
    useGlobalShortcut('F1', vi.fn())
    await emitTauriEvent('answer')
    await tick()
    expect(listeners.size + shortcuts.size).toBe(0)
    expect(emit).not.toHaveBeenCalled()
  })
})

describe('a line of events that could not be opened', () => {
  it('says so, opens again when asked and is closed once', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    listen.mockRejectedValueOnce(new Error('not allowed'))
    const scope = effectScope()
    const line = scope.run(() => useTauriEvent('call', vi.fn()))!
    expect(line.state.value).toBe('connecting')
    await vi.waitFor(() => expect(line.state.value).toBe('failed'))
    expect((line.error.value as Error).message).toBe('not allowed')
    await Promise.all([line.retry(), line.retry()])
    expect([line.state.value, line.error.value]).toEqual(['listening', undefined])
    await line.retry()
    expect(listen).toHaveBeenCalledTimes(2)
    scope.stop()
    expect(unlisten).toHaveBeenCalledOnce()
    expect(quiet).toHaveBeenCalledOnce()
    quiet.mockRestore()
  })

  it('closes an answer that came after the screen was gone', async () => {
    let answer!: (unlisten: () => void) => void
    listen.mockReturnValueOnce(new Promise<typeof unlisten>(resolve => (answer = resolve as never)))
    const scope = effectScope()
    scope.run(() => useTauriEvent('call', vi.fn()))
    await vi.waitFor(() => expect(listen).toHaveBeenCalledOnce())
    scope.stop()
    answer(unlisten)
    await vi.waitFor(() => expect(unlisten).toHaveBeenCalledOnce())
  })
})

describe('useAutostart', () => {
  it('reads and changes the start with the system', async () => {
    const start = useAutostart()
    await tick()
    expect(start.enabled.value).toBe(false)
    await start.toggle()
    expect(start.enabled.value).toBe(true)
    await start.set(false)
    expect(start.enabled.value).toBe(false)
  })

  it('stays off in a browser', async () => {
    desktop.on = false
    const start = useAutostart()
    await start.set(true)
    expect(await start.refresh()).toBe(false)
  })
})

describe('useUpdater', () => {
  it('finds an update, downloads it with progress and restarts', async () => {
    const updater = useUpdater({ timeout: 5000 })
    expect(await updater.check()).toBe(true)
    expect(check).toHaveBeenCalledWith({ timeout: 5000 })
    expect(updater.state.value).toBe('available')
    expect(updater.version.value).toBe('1.2.0')
    expect(updater.notes.value).toBe('Faster call window')
    await updater.install()
    expect(updater.progress.value).toBe(1)
    expect(updater.state.value).toBe('ready')
    expect(relaunch).toHaveBeenCalled()
  })

  it('reports the latest version, a failed check and a failed download', async () => {
    const updater = useUpdater()
    await updater.install()
    expect(updater.state.value).toBe('idle')
    check.mockResolvedValueOnce(null)
    expect(await updater.check()).toBe(false)
    expect(updater.state.value).toBe('latest')

    check.mockRejectedValueOnce(new Error('offline'))
    expect(await updater.check()).toBe(false)
    expect(updater.state.value).toBe('error')
    expect((updater.error.value as Error).message).toBe('offline')

    await updater.check()
    update.downloadAndInstall.mockImplementationOnce(async (progress) => {
      progress({ event: 'Started', data: {} })
      progress({ event: 'Progress', data: { chunkLength: 10 } })
      throw new Error('disk full')
    })
    await updater.install({ relaunch: false })
    expect(updater.progress.value).toBe(0)
    expect(updater.state.value).toBe('error')
  })

  it('keeps one check and one download at a time and stays idle in a browser', async () => {
    const updater = useUpdater()
    const first = updater.check()
    expect(await updater.check()).toBe(false)
    await first
    update.downloadAndInstall.mockImplementationOnce(async () => {
      expect(await updater.check()).toBe(false)
      await updater.install()
    })
    await updater.install({ relaunch: false })
    expect(update.downloadAndInstall).toHaveBeenCalledOnce()
    expect(relaunch).not.toHaveBeenCalled()

    desktop.on = false
    expect(await useUpdater().check()).toBe(false)
  })
})

describe('an update that changed meanwhile', () => {
  it('cannot be installed after a search that failed, and lets the former one go', async () => {
    const updater = useUpdater()
    await updater.check()
    check.mockRejectedValueOnce(new Error('offline'))
    await updater.check()
    expect(update.close).toHaveBeenCalledOnce()
    expect([updater.state.value, updater.version.value, updater.notes.value]).toEqual(['error', undefined, undefined])
    await updater.install()
    expect(update.downloadAndInstall).not.toHaveBeenCalled()
  })

  it('is not installed while a new search runs, and is tried again after a broken download', async () => {
    const updater = useUpdater()
    await updater.check()
    const again = updater.check()
    await updater.install()
    expect(update.downloadAndInstall).not.toHaveBeenCalled()
    await again
    update.downloadAndInstall.mockRejectedValueOnce(new Error('broken'))
    await updater.install({ relaunch: false })
    expect(updater.state.value).toBe('error')
    await updater.install({ relaunch: false })
    expect([updater.state.value, updater.error.value]).toEqual(['ready', undefined])
    await updater.install()
    expect(update.downloadAndInstall).toHaveBeenCalledTimes(2)
  })

  it('stays installed when the restart is refused', async () => {
    const updater = useUpdater()
    await updater.check()
    relaunch.mockRejectedValueOnce(new Error('denied'))
    await updater.install()
    expect(updater.state.value).toBe('ready')
    expect((updater.error.value as Error).message).toBe('denied')
  })

  it('is let go with the screen, after the work that was running', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const opened = () => {
      const scope = effectScope()
      return { scope, updater: scope.run(() => useUpdater())! }
    }
    const idle = opened()
    await idle.updater.check()
    update.close.mockRejectedValueOnce(new Error('gone'))
    idle.scope.stop()
    expect(update.close).toHaveBeenCalledTimes(1)
    expect(await idle.updater.check()).toBe(false)

    const searching = opened()
    const search = searching.updater.check()
    searching.scope.stop()
    await search
    expect(update.close).toHaveBeenCalledTimes(2)

    const loading = opened()
    await loading.updater.check()
    update.downloadAndInstall.mockImplementationOnce(async () => {
      loading.scope.stop()
      expect(update.close).toHaveBeenCalledTimes(2)
      throw new Error('broken')
    })
    await loading.updater.install()
    expect(update.close).toHaveBeenCalledTimes(3)
    expect(quiet).toHaveBeenCalledOnce()
    quiet.mockRestore()
  })
})

describe('secure store', () => {
  it('goes to the commands of the app on a desktop', async () => {
    const store = createSecureStore({ get: 'read', set: 'write', delete: 'forget' }, true)
    invoke.mockResolvedValueOnce('token')
    expect(await store.get('access')).toBe('token')
    invoke.mockResolvedValueOnce(undefined)
    expect(await store.get('refresh')).toBeNull()
    await store.set('access', 'next')
    await store.delete('access')
    expect(invoke.mock.calls).toEqual([
      ['read', { key: 'access' }],
      ['read', { key: 'refresh' }],
      ['write', { key: 'access', value: 'next' }],
      ['forget', { key: 'access' }],
    ])
  })

  it('keeps values in memory only in a browser and reads command names from the config', async () => {
    desktop.on = false
    const store = useSecureStore()
    await store.set('access', 'token')
    expect(await store.get('access')).toBe('token')
    await store.delete('access')
    expect(await store.get('access')).toBeNull()
    expect(invoke).not.toHaveBeenCalled()
    expect(store.kind).toBe('memory')

    desktop.on = true
    runtime.public.tauri = { secureStore: { get: 'vault_get', set: 'vault_set', delete: 'vault_delete' } }
    await useSecureStore().get('access')
    expect(invoke).toHaveBeenCalledWith('vault_get', { key: 'access' })
  })
})

describe('a secret that has no safe place', () => {
  it('is refused on a server, where two requests would read one memory', async () => {
    vi.unstubAllGlobals()
    desktop.on = false
    const [one, other] = [useSecureStore(), useSecureStore()]
    expect([one.kind, other.kind]).toEqual(['none', 'none'])
    await expect(one.set('access', 'token')).rejects.toThrow('The secret "access" cannot be kept on a server')
    await one.delete('access')
    expect(await other.get('access')).toBeNull()
  })

  it('is not taken for saved when the store of the system refused it', async () => {
    const store = useSecureStore()
    expect(store.kind).toBe('system')
    invoke.mockRejectedValueOnce(new Error('locked'))
    await expect(store.set('access', 'token')).rejects.toThrow('locked')
  })
})

describe('commands', () => {
  it('calls a command of the app with its arguments and returns its answer', async () => {
    invoke.mockResolvedValueOnce([1, 2, 3])
    expect(await invokeTauri<number[]>('hdm_exchange', { host: '10.0.0.5', port: 8080 })).toEqual([1, 2, 3])
    invoke.mockResolvedValueOnce('pong')
    expect(await invokeTauri<string>('ping')).toBe('pong')
    expect(invoke.mock.calls).toEqual([
      ['hdm_exchange', { host: '10.0.0.5', port: 8080 }],
      ['ping', {}],
    ])
  })

  it('refuses outside the Tauri window and names the command', async () => {
    desktop.on = false
    const refusal = await invokeTauri('hdm_exchange').catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(TauriUnavailableError)
    expect((refusal as InstanceType<typeof TauriUnavailableError>).command).toBe('hdm_exchange')
    expect((refusal as Error).message).toContain('hdm_exchange')
    expect(invoke).not.toHaveBeenCalled()
  })
})
