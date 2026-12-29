import { useRouter } from '#app'
import { computed } from 'vue'
import type { ComputedRef, Ref } from 'vue'

export interface NavigationHistory {
  canGoBack: ComputedRef<boolean>
  canGoForward: ComputedRef<boolean>
  back: () => void
  forward: () => void
}

export interface HistoryRouter {
  options: { history: { state: unknown } }
  currentRoute: Ref<{ fullPath: string }>
  back: () => void
  forward: () => void
}

const MOUSE_BACK = 3
const MOUSE_FORWARD = 4

function stackOf(router: HistoryRouter): { back: boolean, forward: boolean } {
  const state = (router.options.history.state ?? {}) as { back?: unknown, forward?: unknown }
  return { back: state.back != null, forward: state.forward != null }
}

export function navigationHistoryOf(router: HistoryRouter): NavigationHistory {
  const stack = computed(() => {
    void router.currentRoute.value.fullPath
    return stackOf(router)
  })
  return {
    canGoBack: computed(() => stack.value.back),
    canGoForward: computed(() => stack.value.forward),
    back: () => {
      if (stackOf(router).back) {
        router.back()
      }
    },
    forward: () => {
      if (stackOf(router).forward) {
        router.forward()
      }
    },
  }
}

export function useNavigationHistory(): NavigationHistory {
  return navigationHistoryOf(useRouter())
}

function stepOf(event: KeyboardEvent | MouseEvent): 'back' | 'forward' | null {
  if ('button' in event) {
    return event.button === MOUSE_BACK ? 'back' : event.button === MOUSE_FORWARD ? 'forward' : null
  }
  if (event.code === 'BrowserBack' || (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.code === 'ArrowLeft')) {
    return 'back'
  }
  if (event.code === 'BrowserForward' || (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.code === 'ArrowRight')) {
    return 'forward'
  }
  return null
}

export function listenHistoryInput(history: Pick<NavigationHistory, 'back' | 'forward'>, target: EventTarget): () => void {
  const swallow = (event: Event) => {
    if (stepOf(event as MouseEvent)) {
      event.preventDefault()
    }
  }
  const step = (event: Event) => {
    const where = stepOf(event as KeyboardEvent | MouseEvent)
    if (!where || event.defaultPrevented) {
      return
    }
    event.preventDefault()
    history[where]()
  }
  target.addEventListener('keydown', step)
  target.addEventListener('mousedown', swallow)
  target.addEventListener('mouseup', step)
  return () => {
    target.removeEventListener('keydown', step)
    target.removeEventListener('mousedown', swallow)
    target.removeEventListener('mouseup', step)
  }
}
