export interface TauriEnv {
  [name: string]: string | undefined
  TAURI_DEV_HOST?: string
  TAURI_ENV_PLATFORM?: string
  TAURI_ENV_DEBUG?: string
}

export interface TauriViteConfig {
  clearScreen: false
  envPrefix: string[]
  server: {
    strictPort: true
    host?: string
    hmr?: { protocol: 'ws', host: string, port: number }
    watch: { ignored: string[] }
  }
  build: {
    target: string
    minify: boolean
    sourcemap: boolean
  }
}

export const HMR_PORT = 1421

export function tauriViteConfig(env: TauriEnv, envPrefix: string[] = ['VITE_']): TauriViteConfig {
  const host = env.TAURI_DEV_HOST || undefined
  const debug = Boolean(env.TAURI_ENV_DEBUG) && env.TAURI_ENV_DEBUG !== 'false'
  return {
    clearScreen: false,
    envPrefix: [...new Set([...envPrefix, 'TAURI_ENV_'])],
    server: {
      strictPort: true,
      ...(host ? { host, hmr: { protocol: 'ws', host, port: HMR_PORT } } : {}),
      watch: { ignored: ['**/src-tauri/**'] },
    },
    build: {
      target: env.TAURI_ENV_PLATFORM === 'windows' ? 'chrome105' : 'safari15',
      minify: !debug,
      sourcemap: debug,
    },
  }
}
