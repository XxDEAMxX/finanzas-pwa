export type ShareResult = 'shared' | 'cancelled' | 'unsupported' | 'failed'

export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const isAppleMobile = /iPad|iPhone|iPod/.test(ua)
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return isAppleMobile || isIPadOS
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const media = window.matchMedia('(display-mode: standalone)').matches
    const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
    return media || iosStandalone
  } catch {
    return false
  }
}

export function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false
}

export function makeFile(blob: Blob, filename: string): File {
  try {
    return new File([blob], filename, { type: blob.type })
  } catch {
    // Navegadores muy antiguos sin constructor File
    const file = blob as Blob & { name?: string; lastModified?: number }
    file.name = filename
    file.lastModified = Date.now()
    return blob as File
  }
}

export function canShareFile(file: File): boolean {
  try {
    return (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    )
  } catch {
    return false
  }
}

/** Abre la hoja de compartir del sistema. Debe llamarse desde un gesto del usuario. */
export async function shareFile(file: File): Promise<ShareResult> {
  if (!canShareFile(file)) return 'unsupported'
  try {
    await navigator.share({ files: [file], title: file.name })
    return 'shared'
  } catch (error) {
    const name = (error as { name?: string } | null)?.name
    if (name === 'AbortError') return 'cancelled'
    return 'failed'
  }
}

/** Descarga un Blob mediante un enlace temporal. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function createObjectUrl(blob: Blob): string {
  return URL.createObjectURL(blob)
}

/** Lee un archivo como texto con respaldo para navegadores sin Blob.text(). */
export async function readFileText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    try {
      return await file.text()
    } catch {
      // continúa con FileReader
    }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer el archivo.'))
    reader.readAsText(file)
  })
}
