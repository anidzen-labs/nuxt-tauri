import type { EventCallback } from '@tauri-apps/api/event'
import { collectUnlisteners, isTauri, reportTauriError } from './tauri'

export function useTauriEvent<T>(name: string, handler: EventCallback<T>): void {
  if (!isTauri()) {
    return
  }
  const keep = collectUnlisteners()
  void import('@tauri-apps/api/event')
    .then(async ({ listen }) => keep(await listen<T>(name, handler)))
    .catch(reportTauriError(`listening to ${name}`))
}

export async function emitTauriEvent<T>(name: string, payload?: T): Promise<void> {
  if (isTauri()) {
    const { emit } = await import('@tauri-apps/api/event')
    await emit(name, payload)
  }
}
