import { isTauri } from './tauri'

export class TauriUnavailableError extends Error {
  constructor(readonly command: string) {
    super(`The Tauri command "${command}" runs only inside the Tauri window`)
    this.name = 'TauriUnavailableError'
  }
}

export async function invokeTauri<T>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!isTauri()) {
    throw new TauriUnavailableError(command)
  }
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<T>(command, args)
}
