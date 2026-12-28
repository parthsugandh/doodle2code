import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react'
import logo from '../assets/logo.svg'
import { swallowInto } from '../mosaic/curtain'
import { AccountWall } from './AccountWall'
import { emailProblem, passwordProblem, SHORTEST_PASSWORD } from './check'
import { Field } from './Field'
import { GoogleMark } from './GoogleMark'

const VIEWS = {
  '/login/': { title: 'Log in', lead: 'Your websites, on all your devices.', action: 'Log in' },
  '/signup/': { title: 'Sign up', lead: 'Start on one device, carry on with another.', action: 'Sign up' },
  '/forgot/': { title: 'Reset your password', lead: 'We email you a link to choose a new one.', action: 'Email me a link' },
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
  const [answer, setAnswer] = useState<'google' | 'form' | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const { title, lead, action } = VIEWS[view]
  const isNew = view === '/signup/'
  const wantsPassword = view !== '/forgot/'
  const problems = {
    email: emailProblem(email),
    password: wantsPassword ? passwordProblem(password, isNew) : null,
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

  function submit(event: FormEvent) {
    event.preventDefault()
    setChecked(true)
    setAnswer(null)
    const wrong = problems.email ? 'email' : problems.password ? 'password' : null
    if (wrong) return form.current?.querySelector<HTMLInputElement>(`[name="${wrong}"]`)?.focus()
    // Not connected yet: what was typed goes nowhere, and the password is dropped right away.
    setPassword('')
    setChecked(false)
    setAnswer('form')
  }

  const typed = answer === 'form' ? 1 : Math.min(1, (email.length + password.length) / (wantsPassword ? 30 : 20))
  return (
    <div className="account">
      <main>
        <header>
          <a href="/" aria-label="doodle2code home">
            <img src={logo} width="150" height="31" alt="" />
          </a>
        </header>
        <div className="sheet" key={view}>
          <p className="preview">Preview: accounts don’t work yet. Please don’t use a real password.</p>
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          <p className="lead">{lead}</p>

          {wantsPassword && (
            <>
              <button type="button" className="google" onClick={() => setAnswer('google')}>
                <GoogleMark />
                Continue with Google
              </button>
              <p className="or">or with your email</p>
            </>
          )}

          <form ref={form} onSubmit={submit} noValidate>
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="username"
              value={email}
              problem={checked ? problems.email : null}
              onChange={setEmail}
            />
            {wantsPassword && (
              <Field
                label="Password"
                name="password"
                type="password"
                autoComplete={isNew ? 'new-password' : 'current-password'}
                value={password}
                hint={isNew ? `At least ${SHORTEST_PASSWORD} characters` : undefined}
                problem={checked ? problems.password : null}
                onChange={setPassword}
              />
            )}
            {view === '/login/' && <p className="forgot">{to('/forgot/', 'Forgot your password?')}</p>}
            <button type="submit" className="go">
              {action}
            </button>
          </form>

          <div role="status">{answer && <Answer view={view} google={answer === 'google'} />}</div>

          {isNew && (
            <p className="small">
              By signing up you agree to the <a href="/terms/">terms</a> and the <a href="/privacy/">privacy policy</a>.
            </p>
          )}
          <p className="switch-view">
            {view === '/login/' && <>New here? {to('/signup/', 'Sign up')}</>}
            {isNew && <>Already have an account? {to('/login/', 'Log in')}</>}
            {view === '/forgot/' && to('/login/', 'Back to log in')}
          </p>
        </div>
        <footer>
          <DrawLink>Try it without an account</DrawLink>
        </footer>
      </main>
      <AccountWall filled={typed} />
    </div>
  )
}

/** What will happen here once accounts are connected. */
function Answer({ view, google }: { view: View; google: boolean }) {
  const next = google
    ? 'you pick your Google account here, and then your websites open.'
    : {
        '/login/': 'your websites open.',
        '/signup/': 'you get an email with a link to confirm your address, and then you can start.',
        '/forgot/': 'you get an email with a link to choose a new password.',
      }[view]
  return (
    <p className="answer">
      <b>That’s how it will work.</b> When accounts are connected, {next} Nothing was sent or saved now.
    </p>
  )
}

function DrawLink({ children }: { children: ReactNode }) {
  const link = useRef<HTMLAnchorElement>(null)
  useEffect(() => swallowInto(link.current!), [])
  return (
    <a ref={link} href="/draw/">
      {children}
    </a>
  )
}
