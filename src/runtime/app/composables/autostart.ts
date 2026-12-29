import { readonly, ref } from 'vue'
import { isTauri, reportTauriError } from './tauri'

export function useAutostart() {
  const desktop = isTauri()
  const enabled = ref(false)
  const plugin = () => import('@tauri-apps/plugin-autostart')

  const refresh = async () => {
    if (desktop) {
      enabled.value = await (await plugin()).isEnabled()
    }
    return enabled.value
  }

  const set = async (on: boolean) => {
    if (!desktop) {
      return
    }
    const autostart = await plugin()
    await (on ? autostart.enable() : autostart.disable())
    await refresh()
  }

  void refresh().catch(reportTauriError('reading the autostart state'))

  return { desktop, enabled: readonly(enabled), refresh, set, toggle: () => set(!enabled.value) }
}
