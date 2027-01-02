<div align="center">
  <img src="https://raw.githubusercontent.com/anidzen-labs/Design-assets/main/anidzen/TRANSPARENT_WHITE_RING.png" height="144px" alt="Anidzen Labs">
  <h1>
    @anidzen/nuxt-tauri
  </h1>
</div>

<div align="center">

  <a href="https://github.com/anidzen-labs/nuxt-tauri/actions/workflows/ci.yml">
    <img src="https://github.com/anidzen-labs/nuxt-tauri/actions/workflows/ci.yml/badge.svg" alt="CI/CD"/>
  </a>
  <img src="https://img.shields.io/badge/Nuxt-4.2+-00DC82?style=flat-square&logo=nuxtdotjs&logoColor=white" alt="Nuxt 4.2+"/>
  <img src="https://img.shields.io/badge/Tauri-2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri 2"/>
  <img src="https://img.shields.io/badge/License-AGPL--3.0-lightgrey?style=flat-square" alt="License"/>

</div>

<div align="center">
  <b>One Nuxt app in the browser and inside Tauri.</b><br/>
  Nuxt 4 module for Tauri 2: a static build the webview can load, Vite tuned for it, composables for the window, events, shortcuts, autostart, updates and the secure store of the OS.
</div>

<div align="center">
  🇬🇧 English · <a href="README.ru.md">🇷🇺 Русский</a> · <a href="README.hy.md">🇦🇲 Հայերեն</a>
</div>

---

## Table of contents

- [Features](#features)
- [Why this exists](#why-this-exists)
- [Install](#install)
- [Composables](#composables)
- [The Rust side](#the-rust-side)
- [Options](#options)
- [What this deliberately doesn't do](#what-this-deliberately-doesnt-do)
- [Development](#development)

## Features

- Turns server rendering off, so `nuxt generate` gives Tauri a shell in `.output/public`; `tauri.spa: false` keeps SSR for a web build
- Vite the way Tauri expects it: the terminal of the Tauri CLI is not cleared, the port is fixed, `src-tauri` is out of the watcher, `TAURI_ENV_*` reach `import.meta.env`, the build targets Chromium 105 on Windows (WebView2) and Safari 15 elsewhere, a debug build is not minified and has source maps
- `TAURI_DEV_HOST` for a phone: the dev server and hot reload listen on that address
- Auto-imported composables: `isTauri`, `useAppWindow`, `useTauriEvent`, `emitTauriEvent`, `useGlobalShortcut`, `useAutostart`, `useUpdater`, `useSecureStore`, `useNavigationHistory`, `useWindowZoom`, `invokeTauri`
- Every composable is safe in a browser and during a server render: it does nothing and says so with `desktop: false`, so the same screens run in `nuxt dev` without Tauri
- Listeners, shortcuts and window events are released with the component that started them, also when the component is gone before Tauri answered
- `useSecureStore` puts secrets into Windows Credential Manager, macOS Keychain or Secret Service through commands of your app, never into `localStorage`

## Why this exists

Every Tauri app with Nuxt starts with the same page of setup copied from the Tauri guide, and every one gets a part of it wrong: `ssr` left on, the port not fixed, `src-tauri` rebuilt by the watcher, a WebView2 target missing. Then each app wraps `@tauri-apps/api` in its own composables and forgets to unlisten. This module is that page and those wrappers, tested once.

## Install

```bash
pnpm add @anidzen/nuxt-tauri
pnpm add -D @tauri-apps/cli
pnpm tauri init
```

```ts
export default defineNuxtConfig({
  modules: ['@anidzen/nuxt-tauri'],
})
```

## Composables

```vue
<script setup lang="ts">
const window = useAppWindow()
const updater = useUpdater()
const autostart = useAutostart()
const store = useSecureStore()

useGlobalShortcut('CommandOrControl+Shift+F', () => window.reveal())
useTauriEvent<{ phone: string }>('call:incoming', async ({ payload }) => {
  await window.reveal()
  await window.setAlwaysOnTop(true)
  await navigateTo({ path: '/calls', query: { phone: payload.phone } })
})

onMounted(() => updater.check())
await store.set('refresh', 'token from the login')
</script>

<template>
  <header data-tauri-drag-region>
    <button v-if="window.desktop" @click="window.minimize()">_</button>
    <button v-if="window.desktop" @click="window.toggleMaximize()">{{ window.maximized.value ? '❐' : '□' }}</button>
    <button v-if="window.desktop" @click="window.close()">×</button>
  </header>
  <p v-if="updater.state.value === 'available'">
    {{ updater.version.value }} <button @click="updater.install()">Restart and update</button>
  </p>
  <label><input type="checkbox" :checked="autostart.enabled.value" @change="autostart.toggle()"> Start with the system</label>
</template>
```

| Composable | What it gives |
| --- | --- |
| `isTauri()` | `true` only inside the Tauri webview |
| `useAppWindow()` | `maximized`, `focused`, `minimize`, `toggleMaximize`, `close`, `hide`, `reveal` (show, unminimize, focus), `startDragging`, `setAlwaysOnTop`, `setTitle` |
| `useTauriEvent(name, handler)` | listens to an event of the Rust side until the scope stops; returns `state` (`off`, `connecting`, `listening`, `failed`), `error`, `retry()` |
| `emitTauriEvent(name, payload)` | sends an event to the Rust side |
| `useGlobalShortcut(accelerator, handler)` | a shortcut of the whole system, fires on press, released with the scope |
| `useAutostart()` | `enabled`, `set(on)`, `toggle()`, `refresh()` |
| `useUpdater(options)` | `state` (`idle`, `checking`, `latest`, `available`, `downloading`, `ready`, `error`), `version`, `notes`, `progress` from 0 to 1, `error`, `check()`, `install({ relaunch })` |
| `useSecureStore()` | `get(key)`, `set(key, value)`, `delete(key)`; `kind` is `system`, in a browser `memory` until the tab closes, on a server `none`, where `set` is refused |
| `useNavigationHistory()` | `canGoBack`, `canGoForward`, `back()`, `forward()` over the history of the router, for the back and forward buttons a window without a browser needs |
| `invokeTauri(command, args)` | calls a command of your app and returns its answer; outside the Tauri window it throws `TauriUnavailableError` with the name of the command |
| `useWindowZoom()` | `level`, `levels`, `set(level)`, `zoomIn()`, `zoomOut()`, `reset()`: the zoom of the webview, remembered between starts, for a zoom control in a status bar |

## The Rust side

The JavaScript halves of the official plugins come with the module, the Rust halves go into your app. The secure store calls three commands of your app; with the `keyring` crate they are a few lines:

```toml
# src-tauri/Cargo.toml
[dependencies]
tauri = { version = "2", features = ["tray-icon"] }
tauri-plugin-autostart = "2"
tauri-plugin-global-shortcut = "2"
tauri-plugin-process = "2"
tauri-plugin-single-instance = "2"
tauri-plugin-updater = "2"
keyring = { version = "3", features = ["windows-native", "apple-native", "linux-native"] }
```

```rust
// src-tauri/src/lib.rs
use tauri::Manager;

const SERVICE: &str = "com.example.desk";

#[tauri::command]
fn secure_get(key: String) -> Result<Option<String>, String> {
    match keyring::Entry::new(SERVICE, &key).and_then(|entry| entry.get_password()) {
        Ok(value) => Ok(Some(value)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

#[tauri::command]
fn secure_set(key: String, value: String) -> Result<(), String> {
    keyring::Entry::new(SERVICE, &key).and_then(|entry| entry.set_password(&value)).map_err(|error| error.to_string())
}

#[tauri::command]
fn secure_delete(key: String) -> Result<(), String> {
    match keyring::Entry::new(SERVICE, &key).and_then(|entry| entry.delete_credential()) {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(error.to_string()),
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![secure_get, secure_set, secure_delete])
        .run(tauri::generate_context!())
        .expect("the app could not start");
}
```

```json
// src-tauri/capabilities/default.json
{
  "identifier": "default",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "core:window:allow-minimize",
    "core:window:allow-toggle-maximize",
    "core:window:allow-close",
    "core:window:allow-hide",
    "core:window:allow-show",
    "core:window:allow-unminimize",
    "core:window:allow-set-focus",
    "core:window:allow-start-dragging",
    "core:window:allow-set-always-on-top",
    "core:window:allow-set-title",
    "autostart:default",
    "global-shortcut:allow-register",
    "global-shortcut:allow-unregister",
    "process:allow-restart",
    "updater:default"
  ]
}
```

```json
// src-tauri/tauri.conf.json, the part that meets Nuxt
{
  "build": {
    "beforeDevCommand": "pnpm nuxt dev",
    "devUrl": "http://localhost:3000",
    "beforeBuildCommand": "pnpm nuxt generate",
    "frontendDist": "../.output/public"
  }
}
```

The updater reads its endpoints and the public key from `plugins.updater` in `tauri.conf.json`; CI signs the bundles with `TAURI_SIGNING_PRIVATE_KEY`.

## Options

```ts
tauri: {
  spa: true,
  history: true,
  zoom: true,
  secureStore: { get: 'secure_get', set: 'secure_set', delete: 'secure_delete' },
}
```

`spa` turns server rendering off. `secureStore` names the commands `useSecureStore` calls, they reach the app through `runtimeConfig.public.tauri`.

`history` (on by default) steps back and forward inside the Tauri window on Alt+← / Alt+→, the Back and Forward keys and the side buttons of a mouse, as a browser does: a webview leaves them to the page.

`zoom` (on by default) zooms the Tauri webview on Ctrl/⌘ with + − 0 through `useWindowZoom`, so a zoom control on screen always shows the real level and the level survives a restart. Turn off `zoomHotkeysEnabled` of the window in `tauri.conf.json`, or both will step. Grant `core:webview:allow-set-webview-zoom`.

## What this deliberately doesn't do

No window chrome and no buttons: the composables drive whatever your UI kit draws. No Rust crate: the Rust side stays in your app, where `cargo` and the capabilities of Tauri can see it. No updater server: any static host with a `latest.json` works.

## Development

```bash
pnpm install
pnpm run lint
pnpm run typecheck
pnpm run test        # unit and e2e
pnpm run test:unit   # without the Nuxt build
pnpm run test:e2e    # builds tests/e2e/fixtures/basic
pnpm run build
```

`src/runtime/shared/` has no Nuxt imports and is covered by `tests/unit/`, the composables are tested with Tauri mocked, `tests/e2e/` builds a Nuxt app with the module.

---

<div align="center">
  <sub>© 2024 - 2026 Anidzen Labs. Innovation through simplicity.</sub><br/>
  <sub>Built by <a href="https://vahe-sargsyan.com/">w33bvGL</a></sub>
</div>
