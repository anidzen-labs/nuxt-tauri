import type { EventCallback } from '@tauri-apps/api/event'
import { readonly, ref, shallowRef } from 'vue'
import type { Ref } from 'vue'
import { collectUnlisteners, isTauri, reportTauriError } from './tauri'

export type TauriEventState = 'off' | 'connecting' | 'listening' | 'failed'

export interface TauriEventLine {
  state: Readonly<Ref<TauriEventState>>
  error: Readonly<Ref<unknown>>
  retry: () => Promise<void>
}

export function useTauriEvent<T>(name: string, handler: EventCallback<T>): TauriEventLine {
  const state = ref<TauriEventState>('off')
  const error = shallowRef<unknown>()
  const keep = collectUnlisteners()

  const connect = async () => {
    state.value = 'connecting'
    error.value = undefined
    try {
      const { listen } = await import('@tauri-apps/api/event')
      keep(await listen<T>(name, handler))
      state.value = 'listening'
    }
    catch (reason) {
      error.value = reason
      state.value = 'failed'
      reportTauriError(`listening to ${name}`)(reason)
    }
  }

  if (isTauri()) {
    void connect()
  }

  return { state: readonly(state), error: readonly(error), retry: async () => state.value === 'failed' ? connect() : undefined }
}

export async function emitTauriEvent<T>(name: string, payload?: T): Promise<void> {
  if (isTauri()) {
    const { emit } = await import('@tauri-apps/api/event')
    await emit(name, payload)
  }
}
