import type { CheckOptions, Update } from '@tauri-apps/plugin-updater'
import { readonly, ref } from 'vue'
import { isTauri } from './tauri'

export type UpdaterState = 'idle' | 'checking' | 'latest' | 'available' | 'downloading' | 'ready' | 'error'

export function useUpdater(options: CheckOptions = {}) {
  const desktop = isTauri()
  const state = ref<UpdaterState>('idle')
  const version = ref<string>()
  const notes = ref<string>()
  const progress = ref(0)
  const error = ref<unknown>()
  let found: Update | null = null

  const fail = (reason: unknown) => {
    error.value = reason
    state.value = 'error'
  }

  const check = async () => {
    if (!desktop || state.value === 'checking' || state.value === 'downloading') {
      return false
    }
    state.value = 'checking'
    error.value = undefined
    try {
      const { check: lookup } = await import('@tauri-apps/plugin-updater')
      found = await lookup(options)
      version.value = found?.version
      notes.value = found?.body
      state.value = found ? 'available' : 'latest'
      return Boolean(found)
    }
    catch (reason) {
      fail(reason)
      return false
    }
  }

  const install = async ({ relaunch = true } = {}) => {
    if (!found || state.value === 'downloading') {
      return
    }
    state.value = 'downloading'
    progress.value = 0
    let total = 0
    let received = 0
    try {
      await found.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          total = event.data.contentLength ?? 0
        }
        else if (event.event === 'Progress') {
          received += event.data.chunkLength
          progress.value = total ? Math.min(received / total, 1) : 0
        }
        else {
          progress.value = 1
        }
      })
      state.value = 'ready'
      if (relaunch) {
        const { relaunch: restart } = await import('@tauri-apps/plugin-process')
        await restart()
      }
    }
    catch (reason) {
      fail(reason)
    }
  }

  return {
    desktop,
    state: readonly(state),
    version: readonly(version),
    notes: readonly(notes),
    progress: readonly(progress),
    error: readonly(error),
    check,
    install,
  }
}
