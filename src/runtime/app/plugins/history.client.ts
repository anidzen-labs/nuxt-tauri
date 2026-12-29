import { defineNuxtPlugin, useRouter } from '#app'
import { listenHistoryInput, navigationHistoryOf } from '../composables/history'
import { isTauri } from '../composables/tauri'

export default defineNuxtPlugin(() => {
  if (isTauri()) {
    listenHistoryInput(navigationHistoryOf(useRouter()), window)
  }
})
