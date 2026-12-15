/**
 * Content filter for quote requests that are really sales pitches.
 *
 * The spam this form gets is mostly people (or scripts run by people) selling
 * SEO, websites, ads or "leads" to the business. reCAPTCHA cannot catch a
 * human typing a pitch, so this looks at what was written.
 *
 * Each signal adds weight; at BLOCK_AT or more the message is treated as
 * spam. Strong signals block on their own and are phrased so a homeowner
 * asking about pavers would not write them. Weak signals only block in
 * combination. Every block is logged with its reasons, so a false positive
 * can be found in the Vercel logs and the list tuned.
 */

const BLOCK_AT = 3

type Rule = { label: string; pattern: RegExp; weight: number }

const STRONG = 3
const WEAK = 1

const RULES: Rule[] = [
  // Marketing / web services pitches.
  { label: 'seo', pattern: /\bs\.?e\.?o\b/i, weight: STRONG },
  {
    label: 'search_engine',
    pattern: /search engine (optimi[sz]ation|ranking)/i,
    weight: STRONG,
  },
  { label: 'backlinks', pattern: /\bback ?links?\b/i, weight: STRONG },
  { label: 'guest_post', pattern: /\bguest ?post/i, weight: STRONG },
  {
    label: 'google_ranking',
    pattern:
      /(first|1st|top) (page|spot|position)s? (of|on) google|rank(ing)? (higher|better|#?1)|google (ranking|rankings|maps ranking)/i,
    weight: STRONG,
  },
  {
    label: 'web_services',
    pattern:
      /\b(web ?site|web) (design|development|redesign|developer)s? (services?|agency|company|team)\b|\bredesign(ing)? (of )?your (web ?site|site)\b/i,
    weight: STRONG,
  },
  {
    label: 'digital_marketing',
    pattern:
      /\b(digital|internet|online|social media) marketing\b|\bmarketing (agency|services|company|team|expert)/i,
    weight: STRONG,
  },
  {
    label: 'lead_gen',
    pattern:
      /\blead ?gen(eration)?\b|\b(more|qualified|exclusive|guaranteed) (leads|customers|clients|appointments|calls)\b|\bappointment setting\b/i,
    weight: STRONG,
  },
  {
    label: 'ads_management',
    pattern:
      /\b(google|facebook|meta|ppc) ads? (management|campaigns?|expert|specialist)\b|\bpay[- ]per[- ]click\b/i,
    weight: STRONG,
  },
  {
    label: 'gbp',
    pattern:
      /\b(google (my )?business (profile|listing)|gmb (profile|listing|optimization))\b/i,
    weight: STRONG,
  },
  {
    label: 'outsourcing',
    pattern: /\bvirtual assistants?\b|\boutsourc(e|ing)\b|\boffshore team\b/i,
    weight: STRONG,
  },
  {
    label: 'financing_pitch',
    pattern:
      /\b(business|working capital) (funding|loan|financing)\b|\bmerchant cash advance\b|\bpre-?approved for\b/i,
    weight: STRONG,
  },
  {
    label: 'crypto_casino',
    pattern:
      /\b(crypto(currency)?|bitcoin|forex|casino|betting|viagra|cialis)\b/i,
    weight: STRONG,
  },
  {
    label: 'unsubscribe',
    pattern:
      /\bunsubscribe\b|\bopt[- ]?out\b|\breply (with )?["']?(stop|no|remove)\b/i,
    weight: STRONG,
  },
  {
    label: 'free_audit',
    pattern:
      /\bfree (audit|analysis|consultation for your (business|website)|website (audit|review))\b/i,
    weight: STRONG,
  },

  // Weak signals: a customer might write one of these, a pitch writes several.
  {
    label: 'your_website',
    pattern:
      /\byour (web ?site|online presence|business'?s? (website|visibility))\b/i,
    weight: WEAK,
  },
  {
    label: 'came_across',
    pattern:
      /\b(came across|checked|visited|looked at|was (reviewing|browsing)) your (web ?site|site|business|company)\b/i,
    weight: WEAK,
  },
  {
    label: 'our_services',
    pattern:
      /\bour (services|agency|team of (experts|professionals)|company (offers|provides|specializes))\b/i,
    weight: WEAK,
  },
  {
    label: 'grow_business',
    pattern:
      /\b(grow|scale|boost|increase) your (business|revenue|sales|traffic|visibility|bookings)\b/i,
    weight: WEAK,
  },
  {
    label: 'partnership',
    pattern: /\b(partnership|collaborat(e|ion)) (opportunity|proposal)\b/i,
    weight: WEAK,
  },
  {
    label: 'pricing_pitch',
    pattern:
      /\$\s?\d+\s?(\/|per )\s?(month|mo)\b|\bmonthly (package|plan|fee)\b/i,
    weight: WEAK,
  },
  {
    label: 'messaging_app',
    pattern: /\b(whats ?app|telegram|skype) (me|us|at|:)/i,
    weight: WEAK,
  },
]

// One match per link. The lookbehind skips email addresses, which customers
// do type into the message ("reach me at joe@gmail.com").
const URL_PATTERN =
  /(?<![@\w.-])(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|co|biz|info|xyz|online|site|agency|digital|top|ru|in)\b(?:\/\S*)?/gi

/** Scripts the site's audience does not write in (Cyrillic, CJK, Thai...). */
const FOREIGN_SCRIPT = /[Ѐ-ӿ฀-๿぀-ヿ一-鿿가-힯]/

export type SpamVerdict = { spam: boolean; score: number; reasons: string[] }

export function checkSpam(fields: {
  name: string
  email: string
  address?: string
  description?: string
}): SpamVerdict {
  const reasons: string[] = []
  let score = 0

  // Only what the visitor wrote about the job is scanned. Names are left out
  // ("Seo" is a surname) and so is the email: a customer's own domain is not
  // something to judge them on.
  const text = [fields.address, fields.description].filter(Boolean).join('\n')

  for (const rule of RULES) {
    if (rule.pattern.test(text)) {
      score += rule.weight
      reasons.push(rule.label)
    }
  }

  // Homeowners asking for a quote almost never paste links; pitches do.
  const links = (fields.description ?? '').match(URL_PATTERN)?.length ?? 0
  if (links > 0) {
    score += links >= 2 ? STRONG : 2
    reasons.push(`links:${links}`)
  }

  // A link or markup in the name field is never a real name.
  if (/https?:\/\/|www\.|<[a-z]/i.test(fields.name)) {
    score += STRONG
    reasons.push('name_link')
  }

  if (FOREIGN_SCRIPT.test(`${fields.name}\n${text}`)) {
    score += STRONG
    reasons.push('foreign_script')
  }

  return { spam: score >= BLOCK_AT, score, reasons }
}
