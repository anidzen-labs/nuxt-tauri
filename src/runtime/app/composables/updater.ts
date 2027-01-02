import type { CheckOptions, Update } from '@tauri-apps/plugin-updater'
import { readonly, ref } from 'vue'
import { disposeWithScope, isTauri, reportTauriError } from './tauri'

export type UpdaterState = 'idle' | 'checking' | 'latest' | 'available' | 'downloading' | 'ready' | 'error'

export function useUpdater(options: CheckOptions = {}) {
  const desktop = isTauri()
  const state = ref<UpdaterState>('idle')
  const version = ref<string>()
  const notes = ref<string>()
  const progress = ref(0)
  const error = ref<unknown>()
  let found: Update | null = null
  let left = false

  const busy = () => state.value === 'checking' || state.value === 'downloading'

  const release = () => {
    const old = found
    found = null
    version.value = undefined
    notes.value = undefined
    void old?.close().catch(reportTauriError('releasing an update'))
  }

  disposeWithScope(() => {
    left = true
    if (!busy()) {
      release()
    }
  })

  const fail = (reason: unknown) => {
    error.value = reason
    state.value = 'error'
  }

  const check = async () => {
    if (!desktop || left || busy()) {
      return false
    }
    state.value = 'checking'
    error.value = undefined
    release()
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
    finally {
      if (left) {
        release()
      }
    }
  }

  const install = async ({ relaunch = true } = {}) => {
    if (!found || busy()) {
      return
    }
    state.value = 'downloading'
    error.value = undefined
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
    }
    catch (reason) {
      fail(reason)
      if (left) {
        release()
      }
      return
    }
    release()
    state.value = 'ready'
    if (relaunch) {
      try {
        const { relaunch: restart } = await import('@tauri-apps/plugin-process')
        await restart()
      }
      catch (reason) {
        error.value = reason
      }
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
