import { log } from '@/lib/log'
import { RECAPTCHA_ACTION } from '@/lib/recaptcha-client'

/**
 * Server-side check of a reCAPTCHA v3 token.
 *
 * v3 is invisible: the browser asks Google for a token on submit and Google
 * scores the visitor from 0.0 (bot) to 1.0 (human). Nobody has to click
 * traffic lights, which matters on a form that paid ads send people to.
 */

/** Google's suggested starting point. Raise it if spam still gets through. */
const MIN_SCORE = Number(process.env.RECAPTCHA_MIN_SCORE ?? 0.5)

const VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify'

type SiteVerifyResponse = {
  success: boolean
  score?: number
  action?: string
  hostname?: string
  'error-codes'?: string[]
}

export type RecaptchaResult =
  | { ok: true; score?: number; skipped?: 'not_configured' | 'unavailable' }
  | { ok: false; reason: string; score?: number }

export async function verifyRecaptcha(
  token: string | undefined,
  ip: string,
): Promise<RecaptchaResult> {
  const secret = process.env.RECAPTCHA_SECRET_KEY
  if (!secret) {
    // Without a key the form still works, so a missing env var on a preview
    // deploy does not silently kill every lead. It is logged loudly instead.
    log.error('recaptcha.misconfigured', { missing: 'RECAPTCHA_SECRET_KEY' })
    return { ok: true, skipped: 'not_configured' }
  }

  if (!token) return { ok: false, reason: 'missing_token' }

  let body: SiteVerifyResponse
  try {
    const res = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    })
    if (!res.ok) throw new Error(`siteverify responded ${res.status}`)
    body = (await res.json()) as SiteVerifyResponse
  } catch (error) {
    // Google being unreachable should not cost a paying customer's lead.
    // The honeypot, the content filter and the rate limit still apply.
    log.error('recaptcha.unavailable', { ip }, error)
    return { ok: true, skipped: 'unavailable' }
  }

  if (!body.success) {
    return {
      ok: false,
      reason: `invalid_token:${(body['error-codes'] ?? []).join(',')}`,
    }
  }

  if (body.action !== RECAPTCHA_ACTION) {
    return {
      ok: false,
      reason: `wrong_action:${body.action}`,
      score: body.score,
    }
  }

  const score = body.score ?? 0
  if (score < MIN_SCORE) return { ok: false, reason: 'low_score', score }

  return { ok: true, score }
}
