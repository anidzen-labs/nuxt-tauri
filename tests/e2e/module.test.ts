import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { $fetch, setup, useTestContext } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'

const rootDir = fileURLToPath(new URL('./fixtures/basic', import.meta.url))

await setup({ rootDir, server: true, browser: false })

describe('module in a built Nuxt app', () => {
  it('turns server rendering off, so Tauri gets a shell to load', async () => {
    const html = await $fetch<string>('/')
    expect(html).toContain('id="__nuxt"')
    expect(html).not.toContain('id="desktop"')
  })

  it('puts the command names of the secure store into the public config', async () => {
    const html = await $fetch<string>('/')
    expect(html).toContain('vault_get')
  })

  it('declares the composables for the app', async () => {
    const imports = await readFile(`${useTestContext().nuxt!.options.buildDir}/types/imports.d.ts`, 'utf8')
    for (const name of ['isTauri', 'useAppWindow', 'useTauriEvent', 'emitTauriEvent', 'useGlobalShortcut', 'useAutostart', 'useUpdater', 'useSecureStore', 'useNavigationHistory', 'invokeTauri']) {
      expect(imports).toContain(name)
    }
  })
})
