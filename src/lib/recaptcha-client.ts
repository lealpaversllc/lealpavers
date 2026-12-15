/**
 * Browser half of reCAPTCHA v3. Kept free of server imports so the contact
 * form can use it; the server half lives in recaptcha.ts.
 */

export const RECAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY

/** The action name the token is bound to; the server checks it matches. */
export const RECAPTCHA_ACTION = 'contact'

type Grecaptcha = {
  ready: (cb: () => void) => void
  execute: (siteKey: string, options: { action: string }) => Promise<string>
}

declare global {
  interface Window {
    grecaptcha?: Grecaptcha
  }
}

/**
 * Ask Google for a fresh v3 token. Tokens expire after two minutes, so this
 * runs on submit rather than on page load.
 *
 * Resolves to undefined when the script never loaded (blocked, offline, no
 * key configured); the server decides what to do without a token.
 */
export async function getRecaptchaToken(): Promise<string | undefined> {
  const grecaptcha = window.grecaptcha
  if (!RECAPTCHA_SITE_KEY || !grecaptcha) return undefined

  try {
    await new Promise<void>((resolve) => grecaptcha.ready(resolve))
    return await grecaptcha.execute(RECAPTCHA_SITE_KEY, {
      action: RECAPTCHA_ACTION,
    })
  } catch (error) {
    console.error('reCAPTCHA execute failed', error)
    return undefined
  }
}
