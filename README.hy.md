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
  <b>Մեկ Nuxt հավելված դիտարկիչում և Tauri-ի ներսում։</b><br/>
  Nuxt 4 մոդուլ Tauri 2-ի համար․ ստատիկ կառուցում, որը webview-ը կբեռնի, Vite դրա համար, composables պատուհանի, իրադարձությունների, ստեղնային համակցությունների, ինքնագործարկման, թարմացումների և ՕՀ-ի պաշտպանված պահոցի համար։
</div>

<div align="center">
  <a href="README.md">🇬🇧 English</a> · <a href="README.ru.md">🇷🇺 Русский</a> · 🇦🇲 Հայերեն
</div>

---

## Բովանդակություն

- [Հնարավորություններ](#հնարավորություններ)
- [Ինչու](#ինչու)
- [Տեղադրում](#տեղադրում)
- [Composables](#composables)
- [Rust-ի կողմը](#rust-ի-կողմը)
- [Կարգավորումներ](#կարգավորումներ)
- [Ինչ մոդուլը գիտակցաբար չի անում](#ինչ-մոդուլը-գիտակցաբար-չի-անում)
- [Մշակում](#մշակում)

## Հնարավորություններ

- Անջատում է սերվերային ռենդերը, և `nuxt generate`-ը Tauri-ին տալիս է կեղև `.output/public`-ում․ `tauri.spa: false`-ը պահում է SSR-ը վեբ կառուցման համար
- Vite այնպես, ինչպես սպասում է Tauri-ն․ Tauri CLI-ի տերմինալը չի մաքրվում, պորտը ֆիքսված է, `src-tauri`-ն դիտարկիչից դուրս է, `TAURI_ENV_*`-ը հասնում են `import.meta.env`, կառուցումը Chromium 105-ի համար Windows-ում (WebView2) և Safari 15 մնացածում, debug կառուցումը առանց մինիֆիկացիայի և source maps-ով
- `TAURI_DEV_HOST` հեռախոսի համար․ dev սերվերը և տաք վերաբեռնումը լսում են այդ հասցեն
- Ավտոներմուծվող composables․ `isTauri`, `useAppWindow`, `useTauriEvent`, `emitTauriEvent`, `useGlobalShortcut`, `useAutostart`, `useUpdater`, `useSecureStore`, `useNavigationHistory`, `useWindowZoom`, `invokeTauri`
- Ամեն composable անվտանգ է դիտարկիչում և սերվերային ռենդերի ժամանակ․ ոչինչ չի անում և դա հայտնում է `desktop: false`-ով, ուստի նույն էկրանները աշխատում են `nuxt dev`-ում առանց Tauri-ի
- Լսիչները, ստեղնային համակցությունները և պատուհանի իրադարձությունները հանվում են այն կոմպոնենտի հետ, որը դրանք սկսել է, նույնիսկ եթե կոմպոնենտն արդեն չկա Tauri-ի պատասխանի պահին
- `useSecureStore`-ը գաղտնիքները պահում է Windows Credential Manager-ում, macOS Keychain-ում կամ Secret Service-ում հավելվածի հրամանների միջոցով, երբեք `localStorage`-ում

## Ինչու

Nuxt-ով ամեն Tauri հավելված սկսվում է Tauri-ի ուղեցույցից պատճենված նույն էջով, և ամեն մեկում դրա մի մասը սխալ է․ `ssr`-ը միացված է մնացել, պորտը ֆիքսված չէ, դիտարկիչը վերակառուցում է `src-tauri`-ն, WebView2-ի թիրախը բացակայում է։ Հետո ամեն հավելված `@tauri-apps/api`-ն փաթաթում է իր composables-ով և մոռանում է ապաբաժանորդագրվել։ Այս մոդուլը հենց այդ էջն է և այդ փաթաթումները, մեկ անգամ ստուգված։

## Տեղադրում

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

| Composable | Ինչ է տալիս |
| --- | --- |
| `isTauri()` | `true` միայն Tauri-ի webview-ի ներսում |
| `useAppWindow()` | `maximized`, `focused`, `minimize`, `toggleMaximize`, `close`, `hide`, `reveal` (ցույց տալ, ծավալել, ֆոկուս), `startDragging`, `setAlwaysOnTop`, `setTitle` |
| `useTauriEvent(name, handler)` | լսում է Rust-ի կողմի իրադարձությունը, քանի դեռ scope-ը կենդանի է․ վերադարձնում է `state` (`off`, `connecting`, `listening`, `failed`), `error`, `retry()` |
| `emitTauriEvent(name, payload)` | ուղարկում է իրադարձություն Rust-ի կողմ |
| `useGlobalShortcut(accelerator, handler)` | ամբողջ համակարգի ստեղնային համակցություն, աշխատում է սեղմելիս, հանվում է scope-ի հետ |
| `useAutostart()` | `enabled`, `set(on)`, `toggle()`, `refresh()` |
| `useUpdater(options)` | `state` (`idle`, `checking`, `latest`, `available`, `downloading`, `ready`, `error`), `version`, `notes`, `progress` 0-ից 1, `error`, `check()`, `install({ relaunch })` |
| `useSecureStore()` | `get(key)`, `set(key, value)`, `delete(key)`․ `kind`-ը ասում է, թե որտեղ է արժեքը՝ `system`, դիտարկիչում `memory` մինչև ներդիրի փակումը, սերվերում `none`, որտեղ `set`-ը մերժվում է |
| `useNavigationHistory()` | `canGoBack`, `canGoForward`, `back()`, `forward()` ռաութերի պատմությամբ՝ «հետ» և «առաջ» կոճակներ առանց դիտարկիչի պատուհանի համար |
| `invokeTauri(command, args)` | կանչում է ձեր հավելվածի հրամանը և վերադարձնում պատասխանը. Tauri-ի պատուհանից դուրս նետում է `TauriUnavailableError` հրամանի անունով |
| `useWindowZoom()` | `level`, `levels`, `set(level)`, `zoomIn()`, `zoomOut()`, `reset()`՝ webview-ի մասշտաբը, որը հիշվում է գործարկումների միջև, վիճակի տողի մասշտաբի համար |

## Rust-ի կողմը

Պաշտոնական պլագինների JavaScript կեսերը գալիս են մոդուլի հետ, Rust կեսերը դրվում են հավելվածում։ Պաշտպանված պահոցը կանչում է հավելվածի երեք հրաման․ `keyring` crate-ով դրանք մի քանի տող են․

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

Թարմացումները հասցեները և հանրային բանալին վերցնում են `tauri.conf.json`-ի `plugins.updater`-ից․ CI-ը ստորագրում է կառուցումները `TAURI_SIGNING_PRIVATE_KEY` բանալիով։

## Կարգավորումներ

```ts
tauri: {
  spa: true,
  history: true,
  zoom: true,
  secureStore: { get: 'secure_get', set: 'secure_set', delete: 'secure_delete' },
}
```

`spa`-ն անջատում է սերվերային ռենդերը։ `secureStore`-ը անվանում է այն հրամանները, որոնք կանչում է `useSecureStore`-ը, դրանք հավելված են հասնում `runtimeConfig.public.tauri`-ով։

`history`-ը (միացված) Tauri-ի պատուհանում քայլում է հետ և առաջ Alt+← / Alt+→-ով, «Հետ» և «Առաջ» ստեղներով և մկնիկի կողային կոճակներով, ինչպես դիտարկիչը․ webview-ն դրանք թողնում է էջին։

`zoom` (լռելյայն միացված) Tauri webview-ի մասշտաբը փոխում է Ctrl/⌘ + − 0 ստեղներով `useWindowZoom`-ի միջոցով․ էկրանի մասշտաբը միշտ ցույց է տալիս իրական արժեքը և պահպանվում է վերագործարկումից հետո։ Անջատեք պատուհանի `zoomHotkeysEnabled`-ը `tauri.conf.json`-ում, այլապես երկուսն էլ կքայլեն։ Անհրաժեշտ է `core:webview:allow-set-webview-zoom` թույլտվությունը։

## Ինչ մոդուլը գիտակցաբար չի անում

Ոչ պատուհանի շրջանակ, ոչ կոճակներ․ composables-ը կառավարում են այն, ինչ նկարում է ձեր UI-կիտը։ Ոչ Rust crate․ Rust-ի կողմը մնում է հավելվածում, որտեղ այն տեսնում են `cargo`-ն և Tauri-ի իրավունքները։ Ոչ թարմացումների սերվեր․ կհամապատասխանի ցանկացած ստատիկ հոսթինգ `latest.json`-ով։

## Մշակում

```bash
pnpm install
pnpm run lint
pnpm run typecheck
pnpm run test        # unit and e2e
pnpm run test:unit   # without the Nuxt build
pnpm run test:e2e    # builds tests/e2e/fixtures/basic
pnpm run build
```

`src/runtime/shared/`-ը առանց Nuxt ներմուծումների է և ծածկված է `tests/unit/`-ով, composables-ը ստուգվում են Tauri-ի փոխարինմամբ, `tests/e2e/`-ը կառուցում է Nuxt հավելված մոդուլով։

---

<div align="center">
  <sub>© 2024 - 2026 Anidzen Labs. Innovation through simplicity.</sub><br/>
  <sub>Built by <a href="https://vahe-sargsyan.com/">w33bvGL</a></sub>
</div>
