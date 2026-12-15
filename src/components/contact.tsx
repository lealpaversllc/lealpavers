'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import Image from 'next/image'
import Script from 'next/script'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { SendEmail, type SendEmailResult } from '@/actions/send-email'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { site } from '@/data/site'
import { getRecaptchaToken, RECAPTCHA_SITE_KEY } from '@/lib/recaptcha-client'
import { type ContactSchema, contactSchema } from '@/lib/schemas/contact'

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[]
  }
}

// shadcn's FormLabel turns red on error; on this red card that kills the
// contrast, so keep the label white and let the message carry the error.
const labelClass = 'text-white data-[error=true]:text-white'
const messageClass = 'text-accent-300'
const fieldClass = 'bg-white text-brand-900 h-11'

export function Contact() {
  const form = useForm<ContactSchema>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      address: '',
      description: '',
      company: '',
    },
  })

  const { isSubmitting } = form.formState

  async function handleSubmitForm(data: ContactSchema) {
    let result: SendEmailResult
    try {
      result = await SendEmail(data, await getRecaptchaToken())
    } catch (error) {
      // The action itself never throws; this is the transport failing
      // (offline, deploy swapped mid-request). Without it the promise
      // rejects silently and the visitor never learns the send failed.
      console.error('SendEmail failed', error)
      toast.error('We could not send your message right now.', {
        duration: 4000,
      })
      return
    }

    if (!result.ok) {
      toast.error(result.error, { duration: 4000 })
      return
    }

    // The agency's Google Ads conversion fires on this event, so it only
    // counts leads that actually went out. The action reports spam it
    // dropped (honeypot, sales pitches) as ok to fool the sender; `lead`
    // keeps those out of the conversions.
    if (result.lead) {
      window.dataLayer = window.dataLayer || []
      window.dataLayer.push({ event: 'lead_form_success' })
    }

    form.reset()
    toast.success('Message sent. We will get back to you shortly.', {
      duration: 4000,
    })
  }

  return (
    <section
      id="contact"
      className="py-section bg-brand-900 w-full bg-[url(/assets/hero/contact-bg.webp)] bg-cover bg-center bg-no-repeat"
      aria-labelledby="contact-title"
    >
      {RECAPTCHA_SITE_KEY && (
        <Script
          id="recaptcha"
          src={`https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`}
          strategy="lazyOnload"
        />
      )}
      <div className="container flex justify-center gap-10">
        <Image
          src="/assets/hero/contact.webp"
          alt="Paver driveway completed by the Leal Pavers crew"
          width={598}
          height={811}
          sizes="37.375rem"
          className="hidden w-[37.375rem] shrink-0 self-stretch rounded-xl object-cover lg:block"
        />

        <div className="bg-brand-600 w-full max-w-[37.375rem] rounded-xl p-6 sm:p-10">
          <p className="bg-accent-500 text-brand-900 text-eyebrow w-fit rounded-full px-4 py-1.5 uppercase">
            Contact
          </p>
          <h2
            id="contact-title"
            className="text-h2 mt-4 font-bold text-balance text-white"
          >
            What should I do to get a free quote?
          </h2>
          <p className="mt-2 text-base text-white/85">
            It&apos;s very simple! Fill out the form below to connect with our
            experts, or call or text us at{' '}
            <a
              href={site.phone.href}
              className="ease-soft text-accent-300 font-semibold whitespace-nowrap transition-colors duration-200 hover:text-white"
            >
              <span aria-hidden>☎</span> {site.phone.display}
            </a>
          </p>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmitForm)}
              noValidate
              className="mt-8 space-y-4"
            >
              {/* Honeypot: off-screen rather than hidden so bots still fill it. */}
              <div
                aria-hidden
                className="pointer-events-none absolute -left-[9999px] h-px w-px overflow-hidden"
              >
                <label htmlFor="company">Company</label>
                <input
                  id="company"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  {...form.register('company')}
                />
              </div>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={labelClass}>Name *</FormLabel>
                    <FormControl>
                      <Input
                        autoComplete="name"
                        className={fieldClass}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className={messageClass} />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={labelClass}>Email *</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        className={fieldClass}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className={messageClass} />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={labelClass}>Phone number *</FormLabel>
                    <FormControl>
                      <Input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        className={fieldClass}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className={messageClass} />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={labelClass}>Address</FormLabel>
                    <FormControl>
                      <Input
                        autoComplete="street-address"
                        className={fieldClass}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className={messageClass} />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={labelClass}>
                      Tell us about your project
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        rows={4}
                        className="text-brand-900 min-h-28 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className={messageClass} />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                variant="accent"
                size="xl"
                disabled={isSubmitting}
                className="mt-2 w-full"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden />
                    Sending…
                  </>
                ) : (
                  'Send'
                )}
              </Button>

              {/* Google allows hiding the floating badge (globals.css) only
                  if this notice sits next to the protected form. */}
              <p className="text-center text-xs text-white/70">
                This site is protected by reCAPTCHA and the Google{' '}
                <a
                  href="https://policies.google.com/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-white"
                >
                  Privacy Policy
                </a>{' '}
                and{' '}
                <a
                  href="https://policies.google.com/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-white"
                >
                  Terms of Service
                </a>{' '}
                apply.
              </p>
            </form>
          </Form>
        </div>
      </div>
    </section>
  )
}
