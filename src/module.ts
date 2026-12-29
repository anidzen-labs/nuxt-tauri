import { addImports, addPlugin, createResolver, defineNuxtModule, extendViteConfig, useLogger } from '@nuxt/kit'
import type { NuxtModule } from '@nuxt/schema'
import { defu } from 'defu'
import { DEFAULT_SECURE_STORE } from './runtime/shared/options'
import type { TauriModuleOptions } from './runtime/shared/options'
import { tauriViteConfig } from './runtime/shared/vite'

export type { SecureStoreCommands, TauriModuleOptions, TauriPublicConfig } from './runtime/shared/options'
export type { TauriEnv, TauriViteConfig } from './runtime/shared/vite'
export type { UpdaterState } from './runtime/app/composables/updater'
export type { NavigationHistory } from './runtime/app/composables/history'
export type { WindowZoom } from './runtime/app/composables/zoom'
export { TauriUnavailableError } from './runtime/app/composables/command'
export { tauriViteConfig } from './runtime/shared/vite'

export type ModuleOptions = TauriModuleOptions

const COMPOSABLES: Record<string, string[]> = {
  tauri: ['isTauri'],
  command: ['invokeTauri'],
  window: ['useAppWindow'],
  events: ['useTauriEvent', 'emitTauriEvent'],
  shortcut: ['useGlobalShortcut'],
  autostart: ['useAutostart'],
  updater: ['useUpdater'],
  secure: ['useSecureStore'],
  history: ['useNavigationHistory'],
  zoom: ['useWindowZoom'],
}

const tauri: NuxtModule<ModuleOptions> = defineNuxtModule<ModuleOptions>().with({
  meta: {
    name: '@anidzen/nuxt-tauri',
    configKey: 'tauri',
    compatibility: { nuxt: '>=4.2.0' },
  },
  defaults: {
    spa: true,
    history: true,
    zoom: true,
    secureStore: DEFAULT_SECURE_STORE,
  },
  setup(options, nuxt) {
    const resolver = createResolver(import.meta.url)
    const logger = useLogger('@anidzen/nuxt-tauri')

    if (options.spa && nuxt.options.ssr) {
      logger.info('Tauri serves static files: server rendering is turned off, set `tauri.spa: false` to keep it')
      nuxt.options.ssr = false
    }

    const vite = tauriViteConfig(process.env, [nuxt.options.vite.envPrefix ?? []].flat())
    if (vite.server.host) {
      nuxt.options.devServer.host = vite.server.host
    }
    extendViteConfig((config) => {
      Object.assign(config, defu(vite, config))
      config.envPrefix = vite.envPrefix
    })
    nuxt.options.ignore.push('src-tauri/**')

    const runtimeConfig = nuxt.options.runtimeConfig as { public: Record<string, unknown> }
    runtimeConfig.public.tauri = defu(runtimeConfig.public.tauri as object | undefined, { secureStore: options.secureStore })

    nuxt.options.build.transpile.push(resolver.resolve('./runtime'))
    if (options.history) {
      addPlugin({ src: resolver.resolve('./runtime/app/plugins/history.client'), mode: 'client' })
    }
    if (options.zoom) {
      addPlugin({ src: resolver.resolve('./runtime/app/plugins/zoom.client'), mode: 'client' })
    }
    addImports(Object.entries(COMPOSABLES).flatMap(([file, names]) => names.map(name => ({ name, from: resolver.resolve(`./runtime/app/composables/${file}`) }))))
  },
})

export default tauri
