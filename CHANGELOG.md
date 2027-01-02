# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [0.6.1] - 2027-01-02

### Added

- `useSecureStore().kind` tells where a secret lives: `system`, `memory` of the page in a browser, or `none` on a server.

### Fixed

- `set` on a server is refused with `SecureStoreUnavailableError`. The memory of a server is shared by every request, so a secret of one person could reach another.
- `vue` is named as a peer: the module imports it, and could not be loaded where it was not beside the package.

## [0.6.0] - 2027-01-02

### Added

- `useTauriEvent` returns `state` (`off`, `connecting`, `listening`, `failed`), `error` and `retry()`, so an app sees that an event is not heard and connects again.

### Fixed

- `useWindowZoom` shows the level the webview really has. A refused zoom keeps the former one, quick steps add up, and a closed `localStorage` no longer stops the zoom.
- `useUpdater` cannot install an update found before a search that failed, and does not install while a search runs. The replaced update is closed, and so is the last one when the scope stops.
- A refused restart after an installed update leaves `ready` with an `error`.

## [0.5.0] - 2026-12-29

### Fixed

- A shortcut that could not be registered, a missing plugin or a missing permission left an unhandled rejection; it is logged now.
- The build no longer asks Vite for `esbuild` by name, which Vite 8 does not bundle.

### Changed

- Needs Node 22 or newer. Built against Nuxt 4.7.

## [0.4.0] - 2026-12-11

### Added

- `invokeTauri(command, args)`: calls a command of the app through `@tauri-apps/api`, so an app reaches its own Rust commands without a dependency on `@tauri-apps/api` of its own; outside the Tauri window it refuses with `TauriUnavailableError`, which names the command.

### Changed

- `useSecureStore` calls its commands through `invokeTauri`.

## [0.3.0] - 2026-12-10

### Added

- `useWindowZoom()`: `level`, `levels`, `set()`, `zoomIn()`, `zoomOut()` and `reset()` over the zoom of the Tauri webview; the level is remembered between starts.
- Option `zoom` (on by default): inside the Tauri window Ctrl/⌘ with + − 0 step the zoom through `useWindowZoom`, so a zoom control on screen shows the real level. Turn off `zoomHotkeysEnabled` of the window and grant `core:webview:allow-set-webview-zoom`.

## [0.2.0] - 2026-12-10

### Added

- `useNavigationHistory()`: `canGoBack`, `canGoForward`, `back()` and `forward()` over the history of the router, for the back and forward buttons of a window without a browser.
- Option `history` (on by default): inside the Tauri window Alt+← / Alt+→, the Back and Forward keys and the side buttons of a mouse step through the history, as in a browser.

## [0.1.0] - 2026-11-06

### Added

- A static build for Tauri: server rendering off unless `tauri.spa: false`, `src-tauri` out of the watcher of Nuxt and Vite.
- Vite as Tauri expects it: no clearing of the terminal, a fixed port, `TAURI_ENV_*` in `import.meta.env`, Chromium 105 on Windows and Safari 15 elsewhere, a debug build without minification and with source maps, `TAURI_DEV_HOST` for a phone.
- Auto-imported composables safe in a browser: `isTauri`, `useAppWindow`, `useTauriEvent`, `emitTauriEvent`, `useGlobalShortcut`, `useAutostart`, `useUpdater` with state and progress, `useSecureStore` over commands of the app.
