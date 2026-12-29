import { isTauri as detect } from '@tauri-apps/api/core'
import { getCurrentScope, onScopeDispose } from 'vue'

export function isTauri(): boolean {
  return typeof window !== 'undefined' && detect()
}

export function disposeWithScope(dispose: () => void): void {
  if (getCurrentScope()) {
    onScopeDispose(dispose)
  }
}

export function reportTauriError(what: string) {
  return (reason: unknown) => console.error(`[nuxt-tauri] ${what} failed`, reason)
}

export function collectUnlisteners() {
  const unlisteners: Array<() => void> = []
  let disposed = false
  const add = (unlisten: () => void) => {
    if (disposed) {
      unlisten()
      return
    }
    unlisteners.push(unlisten)
  }
  disposeWithScope(() => {
    disposed = true
    unlisteners.splice(0).forEach(unlisten => unlisten())
  })
  return add
}
