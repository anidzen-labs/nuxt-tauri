export interface SecureStoreCommands {
  get: string
  set: string
  delete: string
}

export interface TauriModuleOptions {
  spa: boolean
  history: boolean
  zoom: boolean
  secureStore: SecureStoreCommands
}

export interface TauriPublicConfig {
  secureStore: SecureStoreCommands
}

export const DEFAULT_SECURE_STORE: SecureStoreCommands = { get: 'secure_get', set: 'secure_set', delete: 'secure_delete' }
