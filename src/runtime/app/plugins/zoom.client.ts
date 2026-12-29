import { defineNuxtPlugin } from '#app'
import { isTauri } from '../composables/tauri'
import { listenZoomKeys, restoreZoom, useWindowZoom } from '../composables/zoom'

export default defineNuxtPlugin(() => {
  if (isTauri()) {
    const zoom = useWindowZoom()
    void restoreZoom(zoom)
    listenZoomKeys(zoom, window)
  }
})
