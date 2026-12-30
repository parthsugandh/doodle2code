/**
 * What a chat app gets when somebody sends the link of a shared website. Chat apps do not run a website,
 * so its name and picture have to be in the page already. vercel.json only sends chat apps here.
 */

// The same as in src/account/project.ts, and just as public. This file runs on its own, on the server.
export const PROJECT = 'https://pgkzpnoxpngxrgmxybyh.supabase.co'
export const PUBLIC_KEY = 'sb_publishable_rAo_TF6LJNBaILPRmEszqQ_ycGVjaV_'

const SHORT = 300 // seconds that a picture may be kept, so that it is gone soon after sharing stops
const KEY = /^[0-9a-f]{24}$/
const NAME = /^[a-z0-9-]{3,30}$/

type Card = { name: string; about: string | null; picture: string | null }

const ask = (path: string, more?: RequestInit) =>
  fetch(PROJECT + path, { ...more, headers: { apikey: PUBLIC_KEY, 'content-type': 'application/json' } })

/** Which website: by its short name, or by its key, which is the first thing behind the question mark. */
export function linkOf({ pathname, searchParams }: URL): string | null {
  const name = (searchParams.get('link') ?? /^\/([^/]+)\/?$/.exec(pathname)?.[1] ?? '').toLowerCase()
  const key = [...searchParams.keys()].find((word) => KEY.test(word))
  return NAME.test(name) || KEY.test(name) ? name : (key ?? null)
}

async function cardOf(link: string | null): Promise<Card | null> {
  if (!link) return null
  const answer = await ask('/rest/v1/rpc/shared_card', { method: 'POST', body: JSON.stringify({ link }) }).catch(() => null)
  return answer?.ok ? ((await answer.json()) as Card | null) : null
}

const SIGNS: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
const safe = (text: string) => text.replace(/[&<>"]/g, (sign) => SIGNS[sign])

export function pageFor(origin: string, link: string | null, card: Card | null): string {
  const title = card?.name || 'A website made with Doodle2Code'
  const about = card?.about || (card ? 'Made with Doodle2Code' : 'Draw your own website, and share it with a link.')
  const address = !link || !card ? origin : KEY.test(link) ? `${origin}/s/?${link}` : `${origin}/${link}`
  // The name of the file changes with the picture, so that a chat app does not show an old one.
  const version = card?.picture?.split('-').pop()
  const picture = version ? `${origin}/api/card?link=${link}&picture=${version}` : `${origin}/share.jpg`
  const tags = {
    'og:type': 'website',
    'og:site_name': 'Doodle2Code',
    'og:title': title,
    'og:description': about,
    'og:url': address,
    'og:image': picture,
    'og:image:type': 'image/jpeg',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': version ? `The first page of ${title}` : 'Doodle2Code',
  }
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${safe(title)}</title>
<meta name="description" content="${safe(about)}">
<meta name="robots" content="noindex, nofollow">
${Object.entries(tags).map(([name, value]) => `<meta property="${name}" content="${safe(value)}">`).join('\n')}
<meta name="twitter:card" content="summary_large_image">
</head>
<body><a href="${safe(address)}">${safe(title)}</a></body>
</html>
`
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const link = linkOf(url)
  const card = await cardOf(link)
  if (!url.searchParams.has('picture')) {
    return new Response(pageFor(url.origin, link, card), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
  }
  const file = card?.picture ? await ask(`/storage/v1/object/files/${card.picture}`).catch(() => null) : null
  if (!file?.ok) return new Response(null, { status: 302, headers: { location: '/share.jpg', 'cache-control': 'no-store' } })
  return new Response(await file.arrayBuffer(), { headers: { 'content-type': 'image/jpeg', 'cache-control': `public, max-age=${SHORT}` } })
}
