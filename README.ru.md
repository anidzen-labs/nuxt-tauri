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
  <b>Одно приложение Nuxt в браузере и внутри Tauri.</b><br/>
  Модуль Nuxt 4 для Tauri 2: статичная сборка, которую загрузит webview, Vite под неё, composables для окна, событий, горячих клавиш, автозапуска, обновлений и защищённого хранилища ОС.
</div>

<div align="center">
  <a href="README.md">🇬🇧 English</a> · 🇷🇺 Русский · <a href="README.hy.md">🇦🇲 Հայերեն</a>
</div>

---

## Содержание

- [Возможности](#возможности)
- [Зачем](#зачем)
- [Установка](#установка)
- [Composables](#composables)
- [Сторона Rust](#сторона-rust)
- [Настройки](#настройки)
- [Чего модуль сознательно не делает](#чего-модуль-сознательно-не-делает)
- [Разработка](#разработка)

## Возможности

- Выключает серверный рендер, и `nuxt generate` отдаёт Tauri оболочку в `.output/public`; `tauri.spa: false` оставляет SSR для веб-сборки
- Vite так, как ждёт Tauri: терминал Tauri CLI не очищается, порт фиксирован, `src-tauri` не попадает в наблюдатель, `TAURI_ENV_*` видны в `import.meta.env`, сборка под Chromium 105 на Windows (WebView2) и Safari 15 на остальных, отладочная сборка без минификации и с source maps
- `TAURI_DEV_HOST` для телефона: dev-сервер и горячая перезагрузка слушают этот адрес
- Composables с автоимпортом: `isTauri`, `useAppWindow`, `useTauriEvent`, `emitTauriEvent`, `useGlobalShortcut`, `useAutostart`, `useUpdater`, `useSecureStore`, `useNavigationHistory`, `useWindowZoom`, `invokeTauri`
- Каждый composable безопасен в браузере и при серверном рендере: ничего не делает и сообщает это через `desktop: false`, поэтому те же экраны работают в `nuxt dev` без Tauri
- Слушатели, горячие клавиши и события окна снимаются вместе с компонентом, который их завёл, даже если компонента уже нет к моменту ответа Tauri
- `useSecureStore` кладёт секреты в Windows Credential Manager, Связку ключей macOS или Secret Service через команды приложения, никогда в `localStorage`

## Зачем

Каждое приложение Tauri на Nuxt начинается с одной и той же страницы настроек из гайда Tauri, и в каждом что-то из неё не так: `ssr` остался включён, порт не зафиксирован, наблюдатель пересобирает `src-tauri`, нет цели под WebView2. Потом каждое приложение оборачивает `@tauri-apps/api` в свои composables и забывает отписаться. Этот модуль и есть та страница и те обёртки, проверенные один раз.

## Установка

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

| Composable | Что даёт |
| --- | --- |
| `isTauri()` | `true` только внутри webview Tauri |
| `useAppWindow()` | `maximized`, `focused`, `minimize`, `toggleMaximize`, `close`, `hide`, `reveal` (показать, развернуть из свёрнутого, фокус), `startDragging`, `setAlwaysOnTop`, `setTitle` |
| `useTauriEvent(name, handler)` | слушает событие стороны Rust, пока жив scope; возвращает `state` (`off`, `connecting`, `listening`, `failed`), `error`, `retry()` |
| `emitTauriEvent(name, payload)` | отправляет событие на сторону Rust |
| `useGlobalShortcut(accelerator, handler)` | горячая клавиша на всю систему, срабатывает на нажатие, снимается вместе со scope |
| `useAutostart()` | `enabled`, `set(on)`, `toggle()`, `refresh()` |
| `useUpdater(options)` | `state` (`idle`, `checking`, `latest`, `available`, `downloading`, `ready`, `error`), `version`, `notes`, `progress` от 0 до 1, `error`, `check()`, `install({ relaunch })` |
| `useSecureStore()` | `get(key)`, `set(key, value)`, `delete(key)`; `kind` говорит, где значение: `system`, в браузере `memory` до закрытия вкладки, на сервере `none`, и `set` там отказывает |
| `useNavigationHistory()` | `canGoBack`, `canGoForward`, `back()`, `forward()` по истории роутера: кнопки «назад» и «вперёд» для окна без браузера |
| `invokeTauri(command, args)` | вызывает команду вашего приложения и возвращает её ответ; вне окна Tauri бросает `TauriUnavailableError` с именем команды |
| `useWindowZoom()` | `level`, `levels`, `set(level)`, `zoomIn()`, `zoomOut()`, `reset()`: масштаб webview, который помнится между запусками, для масштаба в строке состояния |

## Сторона Rust

JavaScript-половины официальных плагинов приходят с модулем, Rust-половины ставятся в приложение. Защищённое хранилище вызывает три команды приложения; с крейтом `keyring` это несколько строк:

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

Обновления берут адреса и публичный ключ из `plugins.updater` в `tauri.conf.json`; CI подписывает сборки ключом `TAURI_SIGNING_PRIVATE_KEY`.

## Настройки

```ts
tauri: {
  spa: true,
  history: true,
  zoom: true,
  secureStore: { get: 'secure_get', set: 'secure_set', delete: 'secure_delete' },
}
```

`spa` выключает серверный рендер. `secureStore` называет команды, которые вызывает `useSecureStore`, они попадают в приложение через `runtimeConfig.public.tauri`.

`history` (включено) в окне Tauri шагает назад и вперёд по Alt+← / Alt+→, клавишам «Назад» и «Вперёд» и боковым кнопкам мыши, как браузер: webview оставляет их странице.

`zoom` (включён по умолчанию) меняет масштаб webview Tauri по Ctrl/⌘ с + − 0 через `useWindowZoom`: масштаб на экране всегда показывает настоящее значение и переживает перезапуск. Выключите `zoomHotkeysEnabled` окна в `tauri.conf.json`, иначе шагнут оба. Нужно право `core:webview:allow-set-webview-zoom`.

## Чего модуль сознательно не делает

Никакой рамки окна и кнопок: composables управляют тем, что рисует ваш UI-кит. Никакого крейта Rust: сторона Rust остаётся в приложении, где её видят `cargo` и права Tauri. Никакого сервера обновлений: подойдёт любой статичный хостинг с `latest.json`.

## Разработка

```bash
pnpm install
pnpm run lint
pnpm run typecheck
pnpm run test        # unit and e2e
pnpm run test:unit   # without the Nuxt build
pnpm run test:e2e    # builds tests/e2e/fixtures/basic
pnpm run build
```

`src/runtime/shared/` без импортов Nuxt и покрыт `tests/unit/`, composables проверяются с подменой Tauri, `tests/e2e/` собирает приложение Nuxt с модулем.

---

<div align="center">
  <sub>© 2024 - 2026 Anidzen Labs. Innovation through simplicity.</sub><br/>
  <sub>Built by <a href="https://vahe-sargsyan.com/">w33bvGL</a></sub>
</div>
