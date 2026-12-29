import { describe, expect, it } from 'vitest'
import { HMR_PORT, tauriViteConfig } from '../../src/runtime/shared/vite'

describe('tauriViteConfig', () => {
  it('keeps the terminal of the Tauri CLI, a fixed port and the Rust sources out of the watcher', () => {
    const config = tauriViteConfig({})
    expect(config.clearScreen).toBe(false)
    expect(config.server.strictPort).toBe(true)
    expect(config.server.watch.ignored).toEqual(['**/src-tauri/**'])
    expect(config.server.host).toBeUndefined()
    expect(config.envPrefix).toEqual(['VITE_', 'TAURI_ENV_'])
  })

  it('builds for the webview of the platform', () => {
    expect(tauriViteConfig({ TAURI_ENV_PLATFORM: 'windows' }).build.target).toBe('chrome105')
    expect(tauriViteConfig({ TAURI_ENV_PLATFORM: 'macos' }).build.target).toBe('safari15')
  })

  it('keeps a debug build readable', () => {
    expect(tauriViteConfig({ TAURI_ENV_DEBUG: 'true' }).build).toEqual({ target: 'safari15', minify: false, sourcemap: true })
    expect(tauriViteConfig({ TAURI_ENV_DEBUG: 'false' }).build.minify).toBe(true)
  })

  it('listens on the host of a phone and serves hot reload next to it', () => {
    const config = tauriViteConfig({ TAURI_DEV_HOST: '192.168.1.5' }, ['NUXT_', 'TAURI_ENV_'])
    expect(config.server.host).toBe('192.168.1.5')
    expect(config.server.hmr).toEqual({ protocol: 'ws', host: '192.168.1.5', port: HMR_PORT })
    expect(config.envPrefix).toEqual(['NUXT_', 'TAURI_ENV_'])
  })
})
