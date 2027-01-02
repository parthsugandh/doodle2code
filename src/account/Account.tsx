import type { Session } from '@supabase/supabase-js'
import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import logo from '../assets/logo.svg'
import { warmUpDrawing } from '../home/warmUp'
import { leaveThroughCurtain } from '../mosaic/curtain'
import { GUEST_PAGE } from '../studio/guest'
import { AccountWall } from './AccountWall'
import { arrival, cloud, hasGoogle } from './cloud'
import { emailProblem, passwordProblem, SHORTEST_PASSWORD } from './check'
import { explain } from './explain'
import { Field } from './Field'
import { GoogleMark } from './GoogleMark'
import { leaveWelcome, welcomeFor } from './welcome'

const VIEWS = {
  '/login/': { title: 'Log in', lead: 'Draw your own website, and open it on all your devices.', action: 'Log in' },
  '/signup/': { title: 'Sign up', lead: 'Start on one device, carry on with another.', action: 'Sign up' },
  '/forgot/': {
    title: 'Reset your password',
    lead: 'We email you a link to choose a new one.',
    action: 'Email me a link',
  },
  '/reset/': { title: 'Choose a new password', lead: 'You stay logged in on this device.', action: 'Save my password' },
} as const
type View = keyof typeof VIEWS

const viewNow = (): View => {
  const path = location.pathname.replace(/\/?$/, '/')
  return path in VIEWS ? (path as View) : '/login/'
}

/** Log in, sign up and a forgotten password. Switching between them keeps the email address you typed. */
export function Account() {
  const [view, setView] = useState(viewNow)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [checked, setChecked] = useState(false) // after the first try, mistakes are pointed out
  const [answer, setAnswer] = useState<Answer | null>(answerToLink)
  const [busy, setBusy] = useState(false)
  const [session, setSession] = useState<Session | null | undefined>() // undefined until we know
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const { title, lead, action } = VIEWS[view]
  const isNew = view === '/signup/'
  const wantsPassword = view !== '/forgot/'
  const wantsEmail = view !== '/reset/'
  const problems = {
    email: wantsEmail ? emailProblem(email) : null,
    password: wantsPassword ? passwordProblem(password, isNew || !wantsEmail) : null,
  }

  function show(next: View) {
    setView(next)
    setPassword('')
    setChecked(false)
    setAnswer(null)
  }

  useEffect(() => {
    document.title = `${title}: Doodle2Code`
  }, [title])

  useEffect(() => {
    if (arrival.has('error')) history.replaceState(null, '', location.pathname)
    const { data } = cloud.auth.onAuthStateChange((_, now) => {
      if (!now || !FROM_GOOGLE) return setSession(now)
      leaveWelcome(welcomeFor(now.user))
      location.replace('/')
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const back = () => show(viewNow())
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  }, [])

  function goTo(event: MouseEvent, next: View) {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    history.pushState(null, '', next)
    show(next)
    heading.current?.focus()
  }
  const to = (next: View, words: string) => (
    <a href={next} onClick={(event) => goTo(event, next)}>
      {words}
    </a>
  )

  /** Does what the button of this page says. Gives null when you can go on to the home page. */
  async function ask(): Promise<Answer | null> {
    const address = email.trim()
    if (view === '/login/') {
      const { error } = await cloud.auth.signInWithPassword({ email: address, password })
      return error && bad(explain(error))
    }
    if (view === '/signup/') {
      const { data, error } = await cloud.auth.signUp({
        email: address,
        password,
        options: { emailRedirectTo: `${location.origin}/login/` },
      })
      if (error) return bad(explain(error))
      if (data.session) return null
      return good(
        'Check your email',
        `We sent a link to ${address}. Open it to finish signing up. Already have an account? Then log in instead.`,
      )
    }
    if (view === '/forgot/') {
      const { error } = await cloud.auth.resetPasswordForEmail(address, { redirectTo: `${location.origin}/reset/` })
      if (error) return bad(explain(error))
      return good('Check your email', `If ${address} has an account, a link to choose a new password is on its way.`)
    }
    const { error } = await cloud.auth.updateUser({ password })
    return error && bad(explain(error))
  }

  async function askGoogle() {
    setAnswer(null)
    try {
      if (!(await hasGoogle())) return setAnswer(good('Google is the next step', 'For now, use your email address.'))
      const { error } = await cloud.auth.signInWithOAuth({
        provider: 'google',
        // It asks which account every time, so you can switch.
        options: { redirectTo: `${location.origin}/login/`, queryParams: { prompt: 'select_account' } },
      })
      if (error) setAnswer(bad(explain(error)))
    } catch {
      setAnswer(bad(explain({ status: 0 })))
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setChecked(true)
    setAnswer(null)
    const wrong = problems.email ? 'email' : problems.password ? 'password' : null
    if (wrong) return form.current?.querySelector<HTMLInputElement>(`[name="${wrong}"]`)?.focus()
    setBusy(true)
    const said = await ask().catch(() => bad(explain({})))
    if (!said) {
      const { data } = await cloud.auth.getSession()
      if (data.session) leaveWelcome(welcomeFor(data.session.user))
      return location.replace('/')
    }
    setBusy(false)
    setAnswer(said)
    if (!said.good) return
    setPassword('')
    setChecked(false)
  }

  const typed = answer?.good || session ? 1 : Math.min(1, (email.length + password.length) / (wantsPassword ? 30 : 20))
  return (
    <div className="account">
      <main>
        <header>
          <a href="/">
            <img src={logo} width="150" height="31" alt="doodle2code home" />
          </a>
        </header>
        <div className="sheet" key={view}>
          {FROM_GOOGLE && session === undefined ? (
            <h1>One moment…</h1>
          ) : session && wantsEmail && !busy ? (
            <LoggedIn session={session} isNew={arrival.get('type') === 'signup'} />
          ) : view === '/reset/' && session === null ? (
            <>
              <h1>This link doesn’t work anymore</h1>
              <p className="lead">It is too old, or it was used before.</p>
              <p className="switch-view">{to('/forgot/', 'Ask for a new link')}</p>
            </>
          ) : (
            <>
              <h1 ref={heading} tabIndex={-1}>
                {title}
              </h1>
              <p className="lead">{lead}</p>

              {wantsPassword && wantsEmail && (
                <>
                  <button type="button" className="google" onClick={() => void askGoogle()}>
                    <GoogleMark />
                    Continue with Google
                  </button>
                  <p className="or">or with your email</p>
                </>
              )}

              <form ref={form} onSubmit={submit} noValidate>
                {wantsEmail && (
                  <Field
                    label="Email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    problem={checked ? problems.email : null}
                    onChange={setEmail}
                  />
                )}
                {wantsPassword && (
                  <Field
                    label="Password"
                    name="password"
                    type="password"
                    autoComplete={isNew || !wantsEmail ? 'new-password' : 'current-password'}
                    value={password}
                    hint={isNew || !wantsEmail ? `At least ${SHORTEST_PASSWORD} characters` : undefined}
                    problem={checked ? problems.password : null}
                    onChange={setPassword}
                  />
                )}
                {view === '/login/' && <p className="forgot">{to('/forgot/', 'Forgot your password?')}</p>}
                <button type="submit" className="go" aria-disabled={busy}>
                  {busy ? 'One moment…' : action}
                </button>
              </form>

              <div role="status">
                {answer && (
                  <p className={answer.good ? 'answer' : 'answer failed'}>
                    {answer.title && <b>{answer.title}. </b>}
                    {answer.text}
                  </p>
                )}
              </div>

              {wantsPassword && wantsEmail && (
                <p className="small">
                  By going on you agree to the <a href="/terms/">terms</a> and the{' '}
                  <a href="/privacy/">privacy policy</a>.
                </p>
              )}
              <p className="switch-view">
                {view === '/login/' && <>New here? {to('/signup/', 'Sign up')}</>}
                {isNew && <>Already have an account? {to('/login/', 'Log in')}</>}
                {view === '/forgot/' && to('/login/', 'Back to log in')}
              </p>
              {wantsPassword && wantsEmail && <TryAsGuest />}
            </>
          )}
        </div>
        <footer>
          <a href="/about/">About</a>
          <a href="/privacy/">Privacy</a>
          <a href="/terms/">Terms</a>
          <a href="mailto:hello@doodle2code.app">Contact</a>
        </footer>
      </main>
      <AccountWall filled={typed} />
    </div>
  )
}

/** The drawing page without an account. The mosaic tiles grow from your tap, and it opens behind the same tiles. */
function TryAsGuest() {
  function go(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button > 0) return
    event.preventDefault()
    const box = event.currentTarget.getBoundingClientRect()
    void leaveThroughCurtain(event.clientX || box.left + box.width / 2, event.clientY || box.top + box.height / 2, GUEST_PAGE, true)
  }
  return (
    <p className="switch-view guest">
      Just looking?{' '}
      <a href={GUEST_PAGE} onClick={go} onPointerEnter={() => warmUpDrawing(true)} onFocus={() => warmUpDrawing(true)}>
        Try it as a guest
      </a>
      . Nothing you make is saved.
    </p>
  )
}

// Links from emails say what they are for; Google brings only that you are logged in.
const FROM_GOOGLE = arrival.has('access_token') && !arrival.has('type')

type Answer = { good: boolean; title?: string; text: string }
const good = (title: string, text: string): Answer => ({ good: true, title, text })
const bad = (text: string): Answer => ({ good: false, text })

/** A link from an email that is no longer valid, or Google, brings you here with a reason. */
function answerToLink(): Answer | null {
  const code = arrival.get('error_code') ?? arrival.get('error')
  return code ? bad(explain({ code })) : null
}

function LoggedIn({ session, isNew }: { session: Session; isNew: boolean }) {
  return (
    <>
      <h1>{isNew ? 'Welcome' : 'You’re logged in'}</h1>
      <p className="lead">
        {isNew && 'Your email address is confirmed. '}You use {session.user.email}.
      </p>
      <a className="go" href="/" onClick={() => isNew && leaveWelcome({ ...welcomeFor(session.user), isNew })}>
        Continue
      </a>
      <p className="switch-view">
        <button type="button" className="plain" onClick={() => cloud.auth.signOut({ scope: 'local' })}>
          Log out
        </button>
      </p>
    </>
  )
}
