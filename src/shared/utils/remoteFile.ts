import { CDN_BASE_URL } from '@/shared/constants'
import { logFrontendWarn } from '@/shared/utils/frontendLogging'

// Hand-edited JSON files at the repo root that shipped builds read live, so they can change without
// a release. GitHub is the primary host. publish-r2-files.yml copies them to R2 on every push to
// main, for regions where raw.githubusercontent.com is unreliable (see `utils/update.ts`). A new
// file has to be added to that workflow too.
type RemoteFile = 'version-policy.json' | 'banner.json' | 'notifications.json'

const GITHUB_BASE_URL = 'https://raw.githubusercontent.com/zevnda/steam-game-idler/main'
const R2_BASE_URL = `${CDN_BASE_URL}/app`

// A blocked host usually hangs rather than failing, so waiting for GitHub to error would use up the
// caller's whole timeout. R2 is tried as soon as GitHub fails or has been silent for this long, and
// the first good answer wins. A normal GitHub fetch takes a few hundred ms, so most never reach R2.
const FALLBACK_DELAY_MS = 1000
const DEFAULT_TIMEOUT_MS = 10_000

// Throws if neither host returned valid JSON within `timeoutMs`, which covers both attempts together
export async function fetchRemoteJson(file: RemoteFile, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  let startFallback = () => {}
  const fallbackStarted = new Promise<void>(resolve => {
    startFallback = resolve
  })
  const fallbackTimer = setTimeout(startFallback, FALLBACK_DELAY_MS)

  // Parsing is part of the attempt: a hijacked connection can answer 200 with an HTML page
  const load = async (baseUrl: string) => {
    const res = await fetch(`${baseUrl}/${file}`, { cache: 'no-store', signal: controller.signal })
    if (!res.ok) throw new Error(`${baseUrl} responded with status ${res.status}`)
    return (await res.json()) as unknown
  }

  const fromGithub = load(GITHUB_BASE_URL).catch(error => {
    startFallback()
    throw error
  })
  const fromR2 = fallbackStarted.then(async () => {
    const data = await load(R2_BASE_URL)
    logFrontendWarn('remoteFile', 'GitHub was slow or unreachable, used Cloudflare R2', { file })
    return data
  })

  try {
    return await Promise.any([fromGithub, fromR2])
  } catch (error) {
    const reasons = error instanceof AggregateError ? error.errors : [error]
    throw new Error(`could not load ${file}: ${reasons.map(String).join('; ')}`)
  } finally {
    clearTimeout(timeout)
    clearTimeout(fallbackTimer)
    // Drops whichever request lost
    controller.abort()
  }
}
