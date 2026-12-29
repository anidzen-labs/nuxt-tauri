import { collectUnlisteners, isTauri, reportTauriError } from './tauri'

export function useGlobalShortcut(accelerator: string, handler: () => void): void {
  if (!isTauri()) {
    return
  }
  const keep = collectUnlisteners()
  void import('@tauri-apps/plugin-global-shortcut').then(async ({ register, unregister }) => {
    await register(accelerator, (event) => {
      if (event.state === 'Pressed') {
        handler()
      }
    })
    keep(() => void unregister(accelerator).catch(reportTauriError(`unregistering the shortcut ${accelerator}`)))
  }).catch(reportTauriError(`registering the shortcut ${accelerator}`))
}
