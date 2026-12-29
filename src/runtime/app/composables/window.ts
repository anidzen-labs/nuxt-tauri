import { readonly, ref } from 'vue'
import { collectUnlisteners, isTauri, reportTauriError } from './tauri'

async function currentWindow() {
  const { getCurrentWindow } = await import('@tauri-apps/api/window')
  return getCurrentWindow()
}

export function useAppWindow() {
  const desktop = isTauri()
  const maximized = ref(false)
  const focused = ref(true)
  const keep = collectUnlisteners()

  if (desktop) {
    void currentWindow().then(async (win) => {
      maximized.value = await win.isMaximized()
      keep(await win.onResized(async () => {
        maximized.value = await win.isMaximized()
      }))
      keep(await win.onFocusChanged(({ payload }) => {
        focused.value = payload
      }))
    }).catch(reportTauriError('watching the window'))
  }

  const act = (action: (win: Awaited<ReturnType<typeof currentWindow>>) => Promise<unknown>) => async () => {
    if (desktop) {
      await action(await currentWindow())
    }
  }

  return {
    desktop,
    maximized: readonly(maximized),
    focused: readonly(focused),
    minimize: act(win => win.minimize()),
    toggleMaximize: act(win => win.toggleMaximize()),
    close: act(win => win.close()),
    hide: act(win => win.hide()),
    reveal: act(async (win) => {
      await win.show()
      await win.unminimize()
      await win.setFocus()
    }),
    startDragging: act(win => win.startDragging()),
    setAlwaysOnTop: (on: boolean) => act(win => win.setAlwaysOnTop(on))(),
    setTitle: (title: string) => act(win => win.setTitle(title))(),
  }
}
