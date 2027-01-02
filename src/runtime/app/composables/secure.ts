import { useRuntimeConfig } from '#app'
import type { SecureStoreCommands, TauriPublicConfig } from '../../shared/options'
import { DEFAULT_SECURE_STORE } from '../../shared/options'
import { invokeTauri } from './command'
import { isTauri } from './tauri'

const memory = new Map<string, string>()

export type SecureStoreKind = 'system' | 'memory' | 'none'

export class SecureStoreUnavailableError extends Error {
  constructor(readonly key: string) {
    super(`The secret "${key}" cannot be kept on a server, whose memory is shared by every person`)
    this.name = 'SecureStoreUnavailableError'
  }
}

export function createSecureStore(commands: SecureStoreCommands, desktop = isTauri()) {
  const invoke = <T>(command: string, args: Record<string, unknown>) => invokeTauri<T>(command, args)
  const kind: SecureStoreKind = desktop ? 'system' : typeof window === 'undefined' ? 'none' : 'memory'
  return {
    desktop,
    kind,
    async get(key: string): Promise<string | null> {
      return desktop ? (await invoke<string | null>(commands.get, { key })) ?? null : memory.get(key) ?? null
    },
    async set(key: string, value: string): Promise<void> {
      if (desktop) {
        await invoke(commands.set, { key, value })
        return
      }
      if (kind === 'none') {
        throw new SecureStoreUnavailableError(key)
      }
      memory.set(key, value)
    },
    async delete(key: string): Promise<void> {
      if (desktop) {
        await invoke(commands.delete, { key })
        return
      }
      memory.delete(key)
    },
  }
}

export function useSecureStore() {
  const config = useRuntimeConfig().public.tauri as TauriPublicConfig | undefined
  return createSecureStore(config?.secureStore ?? DEFAULT_SECURE_STORE)
}
