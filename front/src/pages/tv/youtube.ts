/**
 * Player YouTube (IFrame API) só para o áudio da celebração.
 * Toca a música do vendedor a partir de `startSec` por `seconds` segundos e para.
 * Autoplay com som exige um clique na TV uma vez ("Ativar som"), padrão do Chrome.
 */
declare global {
  interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void }
}

let apiPromise: Promise<void> | null = null
function loadApi() {
  if (window.YT?.Player) return Promise.resolve()
  if (!apiPromise) {
    apiPromise = new Promise<void>((resolve) => {
      const prev = window.onYouTubeIframeAPIReady
      window.onYouTubeIframeAPIReady = () => { prev?.(); resolve() }
      const s = document.createElement('script')
      s.src = 'https://www.youtube.com/iframe_api'
      document.head.appendChild(s)
    })
  }
  return apiPromise
}

let playerPromise: Promise<any> | null = null
let stopTimer: number | null = null

/** Um único player por página: cacheia a PROMISE (chamadas concorrentes não criam dois players). */
export function ensurePlayer(containerId: string) {
  if (!playerPromise) {
    playerPromise = loadApi().then(() => new Promise<any>((resolve) => {
      const p = new window.YT.Player(containerId, {
        width: 1, height: 1,
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, playsinline: 1, origin: window.location.origin },
        events: { onReady: () => { (window as any).__placarPlayer = p; resolve(p) } },
      })
    }))
  }
  return playerPromise
}

export async function playCelebration(containerId: string, videoId: string, startSec: number, seconds: number, volume = 80) {
  const p = await ensurePlayer(containerId)
  if (stopTimer) window.clearTimeout(stopTimer)
  p.setVolume(volume)
  p.loadVideoById({ videoId, startSeconds: startSec })
  p.playVideo()
  stopTimer = window.setTimeout(() => { try { p.stopVideo() } catch { /* player morreu */ } }, seconds * 1000)
}

export function stopCelebration() {
  if (stopTimer) window.clearTimeout(stopTimer)
  playerPromise?.then((p) => { try { p.stopVideo() } catch { /* ok */ } })
}

/** Desbloqueia o autoplay: toca/pausa mudo dentro do clique do usuário. */
export async function unlockAudio(containerId: string) {
  const p = await ensurePlayer(containerId)
  try { p.mute(); p.playVideo(); p.pauseVideo(); p.unMute() } catch { /* ok */ }
}
