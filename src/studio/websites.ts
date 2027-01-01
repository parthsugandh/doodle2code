import type { ArtName, Look } from './designs'
import { addSlide, changeSlide, SLIDE_HEIGHT, type Site, type Slide } from './site'
import { LAYOUTS, makeLayout, type LayoutName, type Measure, type OtherWords } from './templates'
import { kindOf, type Thing } from './things'

type Website = {
  name: string
  look: Look
  art: ArtName // behind the first slide
  slides: (LayoutName | Part)[]
  words: OtherWords // what it says instead of the words in the templates
  goal?: string // the slide that the buttons go to; without it, the last one
  links?: Record<string, string> // from these words to the slide with this name
}
/** A slide that has something of its own. Without a palette it has the one from its template. */
type Part = { layout: LayoutName; name?: string } & Pick<Slide, 'stays' | 'menu'>

/** Whole websites to start from: a few templates that belong together. */
export const WEBSITES = {
  mosaic: {
    name: 'Mosaic',
    look: { palette: 'mosaic', style: 'modern' },
    art: 'wall',
    // Our own home page, from the header to the footer.
    slides: [
      { layout: 'wall' },
      { layout: 'gather', name: 'How we work' },
      { layout: 'orbit', name: 'Why us', menu: true },
      { layout: 'choices', name: 'Where to next' },
      { layout: 'scribble', name: 'Big words' },
      { layout: 'showcase', name: 'Our work' },
      { layout: 'guide', name: 'How it works', menu: true },
      { layout: 'headline', name: 'What you get' },
      ...[1, 2, 3, 4, 5].map((n): Part => ({ layout: 'feature', name: `Card ${n}`, ...(n < 5 && { stays: true }) })),
      { layout: 'tools', name: 'And more' },
      { layout: 'posters', name: 'Favorites', menu: true },
      { layout: 'plan', name: 'What’s next' },
      { layout: 'play', name: 'Play' },
      { layout: 'questions', name: 'Questions', menu: true },
      { layout: 'finale', name: 'Contact', menu: true },
      { layout: 'footer', name: 'Footer' },
    ],
    goal: 'Contact',
    links: {
      'Show me': 'Why us',
      'Our work': 'Our work',
      Prices: 'Questions',
      'Our story': 'Why us',
      Ideas: 'Favorites',
      Questions: 'Questions',
      Shop: 'Favorites',
      News: 'What’s next',
      Gallery: 'Our work',
      Team: 'How we work',
      Events: 'What’s next',
      Go: 'Play',
      'Why us': 'Why us',
      'How it works': 'How it works',
      'What you get': 'What you get',
      Favorites: 'Favorites',
      'What’s next': 'What’s next',
      Email: 'Contact',
      Phone: 'Contact',
    },
    words: {
      'Say hello\nin two lines': 'Ideas that\nstand out',
      'Who you are and what\nyou do, in a few words.': 'A small team that makes\nbrands easy to love.',
      'Get started': 'Work with us',
      'Say what you\nbelieve in. Big\nwords light up\nwhile someone\nreads along.': 'Most things\nlook the same.\nYours do not\nhave to. We start\nwith what makes\nyou different.',
    },
  },
  business: {
    name: 'Business',
    look: { palette: 'blue', style: 'modern' },
    art: 'side',
    slides: ['opening', 'cards', 'steps', 'quote', 'contact'],
    words: {
      'One clear line\nabout what\nyou do': 'Good advice\nfor growing\nbusinesses',
      'Who it is for, and why it helps them.': 'Friendly experts who keep it simple.',
      'Get started': 'Talk to us',
      'First thing': 'Planning',
      'Second thing': 'Money',
      'Third thing': 'People',
    },
  },
  portfolio: {
    name: 'Portfolio',
    look: { palette: 'night', style: 'classic' },
    art: 'flower',
    slides: ['opening', 'cards', 'numbers', 'quote', 'contact'],
    words: {
      'One clear line\nabout what\nyou do': 'I design\nthings people\nlove to use',
      'Who it is for, and why it helps them.': 'Your name, and what you make.',
      'Get started': 'Work with me',
      'What we do': 'My work',
      'First thing': 'Project one',
      'Second thing': 'Project two',
      'Third thing': 'Project three',
      'Tell us what you have in mind.\nWe answer within a day.': 'Tell me what you have in mind.\nI answer within a day.',
      'Write to us': 'Write to me',
    },
  },
  shop: {
    name: 'Shop',
    look: { palette: 'sun', style: 'bold' },
    art: 'sunrise',
    slides: ['welcome', 'cards', 'steps', 'quote', 'contact'],
    words: {
      'Good to see you': 'Made to last',
      'Say in one or two lines what people can do here.': 'Everyday things, made with care.',
      'Look around': 'Favorites',
      'What we do': 'Favorites',
      'First thing': 'Product one',
      'Second thing': 'Product two',
      'Third thing': 'Product three',
      'How it works': 'How to order',
      'Get in touch': 'Choose',
      'We make a plan': 'We pack it',
      'It goes live': 'It arrives',
      'Tell us what\nyou need.': 'Pick what\nyou like.',
      'You see it before\nwe start.': 'With care,\nby hand.',
      'And we stay\naround to help.': 'Right at\nyour door.',
    },
  },
  app: {
    name: 'App',
    look: { palette: 'mint', style: 'friendly' },
    art: 'side',
    slides: ['opening', 'cards', 'steps', 'prices', 'contact'],
    words: {
      'One clear line\nabout what\nyou do': 'Your day,\nall in\none place',
      'Who it is for, and why it helps them.': 'The app that keeps it together.',
      'Get started': 'Get the app',
      'What we do': 'What it does',
      'First thing': 'Plan',
      'Second thing': 'Share',
      'Third thing': 'Relax',
      'Get in touch': 'Get the app',
      'We make a plan': 'Add your day',
      'It goes live': 'Enjoy it',
      'Tell us what\nyou need.': 'It takes\na minute.',
      'You see it before\nwe start.': 'Type it, or\njust say it.',
      'And we stay\naround to help.': 'It reminds you\nin time.',
      'Let’s talk': 'Questions?',
    },
  },
  restaurant: {
    name: 'Restaurant',
    look: { palette: 'rose', style: 'classic' },
    art: 'corners',
    slides: ['welcome', 'cards', 'prices', 'quote', 'contact'],
    words: {
      'Good to see you': 'A table for you',
      'Say in one or two lines what people can do here.': 'Honest food, made fresh every day.',
      'Look around': 'The menu',
      'Contact us': 'Book a table',
      'What we do': 'The menu',
      'First thing': 'Starters',
      'Second thing': 'Mains',
      'Third thing': 'Desserts',
      'Pick a plan': 'Set menus',
      Small: 'Lunch',
      Medium: 'Dinner',
      Large: 'Sunday',
      'What you get\nfor this price,\nline by line.': 'What is in\nthis menu,\nline by line.',
      Choose: 'Book',
      '“Something kind\na customer said\nabout you.”': '“Something kind\na guest said\nabout you.”',
      'Their name, and where they work': 'Their name',
      'Let’s talk': 'Come and eat',
      'Tell us what you have in mind.\nWe answer within a day.': 'Your address, and when you are open.\nTell us how many you are.',
      'Write to us': 'Book a table',
    },
  },
  event: {
    name: 'Event',
    look: { palette: 'cobalt', style: 'bold' },
    art: 'strip',
    slides: ['welcome', 'steps', 'numbers', 'prices', 'contact'],
    words: {
      'Good to see you': 'See you there',
      'Say in one or two lines what people can do here.': 'A day of talks, food and good company.',
      'Look around': 'The day',
      'Contact us': 'Get a ticket',
      'How it works': 'The day',
      'Get in touch': 'Morning',
      'We make a plan': 'Afternoon',
      'It goes live': 'Evening',
      'Tell us what\nyou need.': 'Coffee, and\nthe first talks.',
      'You see it before\nwe start.': 'Work on it\ntogether.',
      'And we stay\naround to help.': 'Dinner and\nmusic.',
      'years of work': 'speakers',
      'happy customers': 'places',
      '24/7': '1',
      'here for you': 'great day',
      'Pick a plan': 'Tickets',
      Small: 'Early',
      Medium: 'Regular',
      Large: 'Group',
      'Let’s talk': 'Questions?',
    },
  },
  course: {
    name: 'Course',
    look: { palette: 'blue', style: 'round' },
    art: 'flower',
    slides: ['opening', 'cards', 'steps', 'numbers', 'contact'],
    words: {
      'One clear line\nabout what\nyou do': 'Learn\nsomething\nnew',
      'Who it is for, and why it helps them.': 'Short lessons, at your own pace.',
      'Get started': 'Join now',
      'What we do': 'What you learn',
      'First thing': 'The basics',
      'Second thing': 'Practice',
      'Third thing': 'Your project',
      'Get in touch': 'Join',
      'We make a plan': 'Learn',
      'It goes live': 'Show it',
      'Tell us what\nyou need.': 'Pick a day\nto start.',
      'You see it before\nwe start.': 'A little\nevery week.',
      'And we stay\naround to help.': 'Finish with\nyour own work.',
      'years of work': 'lessons',
      'happy customers': 'students',
      'Let’s talk': 'Join us',
    },
  },
  studio: {
    name: 'Studio',
    look: { palette: 'stone', style: 'modern' },
    art: 'tiles',
    slides: ['opening', 'cards', 'numbers', 'quote', 'contact'],
    words: {
      'One clear line\nabout what\nyou do': 'Spaces that\nfeel like\nhome',
      'Who it is for, and why it helps them.': 'A small studio for big ideas.',
      'Get started': 'Start a project',
      'What we do': 'Our work',
      'First thing': 'Homes',
      'Second thing': 'Offices',
      'Third thing': 'Shops',
      'happy customers': 'projects',
    },
  },
} satisfies Record<string, Website>

export type WebsiteName = keyof typeof WEBSITES
export const WEBSITE_NAMES = Object.keys(WEBSITES) as WebsiteName[]
const websiteOf = (name: WebsiteName): Website => WEBSITES[name]

const NAMES: Partial<Record<LayoutName, string>> = {
  wall: 'Home',
  statement: 'Why',
  bright: 'What we do',
  opening: 'Home',
  welcome: 'Home',
  cards: 'What we do',
  steps: 'How it works',
  numbers: 'In numbers',
  quote: 'What people say',
  prices: 'Pick a plan',
  contact: 'Contact',
}

/** The slides of a whole website, in their own colors unless it has one look for all of them. */
export function partsOf(name: WebsiteName): (Part & { look: Look; art: ArtName; name: string; nth: number })[] {
  const { look, art, slides, words } = websiteOf(name)
  return slides.map((slide, i) => {
    const part = typeof slide === 'string' ? { layout: slide } : slide
    const own = LAYOUTS[part.layout]
    const title = part.name ?? NAMES[part.layout] ?? own.name
    return {
      ...part,
      name: words[title] ?? title,
      look: typeof slide === 'string' ? look : own.look,
      art: i === 0 ? art : own.art,
      nth: slides.slice(0, i).filter((other) => typeof other !== 'string' && other.layout === part.layout).length,
    }
  })
}

/** Makes a whole website out of one that is still empty. Its buttons already go somewhere. */
export function fillWebsite(empty: Site, name: WebsiteName, measure: Measure, wanted: Look | null = null): Site {
  const { words, goal, links = {} } = websiteOf(name)
  const parts = partsOf(name).map((part) => ({ ...part, look: wanted ?? part.look }))
  let site = empty
  const ids = parts.map((_, i) => {
    if (i === 0) return empty.slides[0].id
    const added = addSlide(site, site.slides.at(-1)!.id)
    site = added.site
    return added.id
  })
  const idOf = (slide: string) => ids[parts.findIndex((part) => part.name === slide)]
  const last = goal ? idOf(goal) : ids.at(-1)!
  const things = parts.flatMap(({ layout, look, nth }, i) => {
    const made = makeLayout(layout, look, ids[i], measure, words, nth)
    const buttons = made.filter((thing) => kindOf(thing) === 'button')
    // With two buttons on the first slide, the first one goes on to the next slide.
    const next = i === 0 && buttons.length > 1 ? buttons[0] : null
    return made.map((thing): Thing => {
      const isButton = buttons.includes(thing)
      const said = isButton ? thing.words : thing.content?.type === 'text' ? thing.content.text : ''
      const goesTo = Object.hasOwn(links, said) ? idOf(links[said]) : isButton ? (thing === next ? ids[1] : last) : null
      return goesTo && goesTo !== ids[i] ? { ...thing, goesTo } : thing
    })
  })
  parts.forEach(({ layout, look, art, name: title, stays, menu }, i) => {
    const { height = SLIDE_HEIGHT } = LAYOUTS[layout]
    site = changeSlide(site, ids[i], { design: { ...look, art }, name: title, height, ...(stays && { stays }), ...(menu && { menu }) })
  })
  return { ...site, things: [...site.things, ...things] }
}
