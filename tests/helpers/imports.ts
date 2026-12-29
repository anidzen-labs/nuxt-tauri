import { ref } from 'vue'

export const runtime = { public: {} as Record<string, unknown> }

export const useRuntimeConfig = () => runtime

export const router = {
  options: { history: { state: {} as Record<string, unknown> | null } },
  currentRoute: ref({ fullPath: '/' }),
  back: () => {},
  forward: () => {},
}

export const useRouter = () => router

export const defineNuxtPlugin = (setup: () => void) => setup
