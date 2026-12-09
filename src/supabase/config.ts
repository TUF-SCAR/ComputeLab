export function publicConfig(url: unknown, key: unknown) {
  if (
    typeof url !== 'string' ||
    typeof key !== 'string' ||
    !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
  )
    return null
  try {
    const parsed = new URL(url)
    const local = ['localhost', '127.0.0.1'].includes(parsed.hostname)
    const validOrigin = parsed.protocol === 'https:' || (local && parsed.protocol === 'http:')
    if (
      !validOrigin ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash ||
      parsed.pathname !== '/'
    )
      return null
    return { url: parsed.origin, key }
  } catch {
    return null
  }
}
