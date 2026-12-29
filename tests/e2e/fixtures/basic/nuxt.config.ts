import tauri from '../../../../src/module'

export default defineNuxtConfig({
  modules: [tauri],
  devtools: { enabled: false },
  compatibilityDate: '2026-09-01',
  tauri: { secureStore: { get: 'vault_get', set: 'vault_set', delete: 'vault_delete' } },
})
