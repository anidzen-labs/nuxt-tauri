import { readonly, ref } from 'vue'
import type { Ref } from 'vue'
import { isTauri, reportTauriError } from './tauri'

export const ZOOM_LEVELS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2] as const
export const ZOOM_STORE = 'nuxt-tauri.zoom'

export interface WindowZoom {
  desktop: boolean
  level: Readonly<Ref<number>>
  levels: readonly number[]
  set: (level: number) => Promise<void>
  zoomIn: () => Promise<void>
  zoomOut: () => Promise<void>
  reset: () => Promise<void>
}

const level = ref(1)
let wanted = 1
let applied: number | null = null
let turn = Promise.resolve()

export function nearestZoom(value: number): number {
  return ZOOM_LEVELS.reduce((best, next) => (Math.abs(next - value) < Math.abs(best - value) ? next : best), 1)
}

export function stepZoom(current: number, direction: 1 | -1): number {
  const at = ZOOM_LEVELS.indexOf(nearestZoom(current) as typeof ZOOM_LEVELS[number])
  return ZOOM_LEVELS[Math.min(ZOOM_LEVELS.length - 1, Math.max(0, at + direction))]!
}

async function apply(value: number): Promise<void> {
  const { getCurrentWebview } = await import('@tauri-apps/api/webview')
  await getCurrentWebview().setZoom(value)
}

function remember(value: number): void {
  try {
    localStorage.setItem(ZOOM_STORE, String(value))
  }
  catch (reason) {
    reportTauriError('remembering the zoom')(reason)
  }
}

function remembered(): number {
  try {
    return Number(localStorage.getItem(ZOOM_STORE))
  }
  catch {
    return 0
  }
}

async function reach(): Promise<void> {
  const value = wanted
  if (value === applied) {
    return
  }
  try {
    await apply(value)
    applied = value
    level.value = value
    remember(value)
  }
  catch (reason) {
    reportTauriError('zooming the window')(reason)
    if (wanted === value) {
      wanted = level.value
    }
  }
}

export function useWindowZoom(): WindowZoom {
  const desktop = isTauri()

  async function set(value: number): Promise<void> {
    wanted = nearestZoom(value)
    if (!desktop) {
      level.value = wanted
      return
    }
    turn = turn.then(reach)
    await turn
  }

  return {
    desktop,
    level: readonly(level),
    levels: ZOOM_LEVELS,
    set,
    zoomIn: () => set(stepZoom(wanted, 1)),
    zoomOut: () => set(stepZoom(wanted, -1)),
    reset: () => set(1),
  }
}

export async function restoreZoom(zoom: Pick<WindowZoom, 'set'>): Promise<void> {
  const saved = remembered()
  if (saved > 0) {
    await zoom.set(saved)
  }
}

function zoomStepOf(event: KeyboardEvent): 'in' | 'out' | 'reset' | null {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) {
    return null
  }
  if (event.code === 'Equal' || event.code === 'NumpadAdd') {
    return 'in'
  }
  if (event.code === 'Minus' || event.code === 'NumpadSubtract') {
    return 'out'
  }
  if (event.code === 'Digit0' || event.code === 'Numpad0') {
    return 'reset'
  }
  return null
}

export function listenZoomKeys(zoom: Pick<WindowZoom, 'zoomIn' | 'zoomOut' | 'reset'>, target: EventTarget): () => void {
  const press = (event: Event) => {
    const step = zoomStepOf(event as KeyboardEvent)
    if (!step) {
      return
    }
    event.preventDefault()
    void (step === 'in' ? zoom.zoomIn() : step === 'out' ? zoom.zoomOut() : zoom.reset())
  }
  target.addEventListener('keydown', press)
  return () => target.removeEventListener('keydown', press)
}
