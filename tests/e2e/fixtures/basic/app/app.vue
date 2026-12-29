<script setup lang="ts">
const window = useAppWindow()
const store = useSecureStore()
const updater = useUpdater()
const config = useRuntimeConfig().public.tauri
</script>

<template>
  <main>
    <p id="desktop">
      {{ isTauri() }} {{ window.desktop }} {{ store.desktop }} {{ updater.state.value }}
    </p>
    <p id="config">
      {{ config.secureStore.get }}
    </p>
  </main>
</template>
