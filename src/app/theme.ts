export const themes = ['system', 'light', 'dark'] as const
export type Theme = (typeof themes)[number]

export function isTheme(value: unknown): value is Theme {
  return themes.some((theme) => value === theme)
}

const key = 'computelab:theme'
let preference: Theme = 'system'
try {
  const saved = localStorage.getItem(key)
  if (isTheme(saved)) preference = saved
} catch {
  /* The theme still works when browser storage is unavailable. */
}

const system = matchMedia('(prefers-color-scheme: dark)')
function applyTheme() {
  document.documentElement.dataset.theme =
    preference === 'system' ? (system.matches ? 'dark' : 'light') : preference
}
system.addEventListener('change', applyTheme)
applyTheme()

export function getTheme() {
  return preference
}
export function setTheme(value: Theme) {
  preference = value
  applyTheme()
  try {
    localStorage.setItem(key, value)
  } catch {
    /* Keep the in-memory preference. */
  }
}
