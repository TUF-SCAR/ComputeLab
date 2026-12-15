import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router'
import {
  Bookmark,
  FlaskConical,
  House,
  Info,
  LayoutDashboard,
  Menu,
  Settings,
  UserRound,
  X,
} from 'lucide-react'
import { Home } from './home'
import { AuthProvider, useAuth } from '../auth/context'
import { Loading, Notice } from '../shared/ui'

const Labs = lazy(() =>
  import('../labs/pages').then((module) => ({ default: module.Laboratories })),
)
const Lab = lazy(() => import('../labs/pages').then((module) => ({ default: module.Laboratory })))
const AlgorithmExperiment = lazy(() =>
  import('../labs/algorithms/page').then((module) => ({ default: module.AlgorithmExperiment })),
)
const DatabaseExperiment = lazy(() =>
  import('../labs/databases/page').then((module) => ({ default: module.DatabaseExperiment })),
)
const CircuitExperiment = lazy(() =>
  import('../labs/circuits/page').then((module) => ({ default: module.CircuitExperiment })),
)
const About = lazy(() => import('../labs/pages').then((module) => ({ default: module.About })))
const NotFound = lazy(() =>
  import('../labs/pages').then((module) => ({ default: module.NotFound })),
)
const AuthForm = lazy(() =>
  import('../auth/pages').then((module) => ({ default: module.AuthForm })),
)
const Protected = lazy(() =>
  import('../auth/pages').then((module) => ({ default: module.Protected })),
)
const ConfirmEmail = lazy(() =>
  import('../auth/pages').then((module) => ({ default: module.ConfirmEmail })),
)
const ResetPassword = lazy(() =>
  import('../auth/pages').then((module) => ({ default: module.ResetPassword })),
)
const Dashboard = lazy(() =>
  import('../learning/pages').then((module) => ({ default: module.Dashboard })),
)
const Saved = lazy(() =>
  import('../learning/pages').then((module) => ({ default: module.SavedExperiments })),
)
const Profile = lazy(() =>
  import('../account/pages').then((module) => ({ default: module.ProfilePage })),
)
const SettingsPage = lazy(() =>
  import('../account/pages').then((module) => ({ default: module.SettingsPage })),
)

const publicLinks = [
  { to: '/', name: 'Overview', icon: House },
  { to: '/laboratories', name: 'Laboratories', icon: FlaskConical },
  { to: '/about', name: 'About', icon: Info },
]
const accountLinks = [
  { to: '/dashboard', name: 'Dashboard', icon: LayoutDashboard },
  { to: '/saved-experiments', name: 'Saved experiments', icon: Bookmark },
  { to: '/profile', name: 'Profile', icon: UserRound },
  { to: '/settings', name: 'Settings', icon: Settings },
]

class RouteError extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <>
        <h1>Page unavailable</h1>
        <Notice error>This page could not load. Refresh to try again.</Notice>
      </>
    ) : (
      this.props.children
    )
  }
}

function Shell() {
  const { session } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const main = useRef<HTMLElement>(null)
  const menu = useRef<HTMLButtonElement>(null)
  const lastPath = useRef(location.pathname)
  useEffect(() => {
    if (lastPath.current !== location.pathname) {
      main.current?.focus()
      window.scrollTo(0, 0)
      lastPath.current = location.pathname
    }
  }, [location.pathname])

  function navLinks(links: typeof publicLinks) {
    return links.map(({ to, name, icon: Icon }) => (
      <NavLink key={to} end={to === '/'} to={to} onClick={() => setOpen(false)}>
        <Icon size={18} aria-hidden="true" />
        {name}
      </NavLink>
    ))
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <Link className="brand" to="/" onClick={() => setOpen(false)}>
            <span className="brand-mark">
              <FlaskConical size={20} aria-hidden="true" />
            </span>
            ComputeLab
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to={session ? '/profile' : '/login'}
              className="header-account"
              onClick={() => setOpen(false)}
            >
              <UserRound size={17} aria-hidden="true" />
              {session ? 'My account' : 'Sign in'}
            </Link>
            <button
              ref={menu}
              className="icon-button mobile-menu"
              aria-label={open ? 'Close navigation' : 'Open navigation'}
              aria-controls="site-navigation"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
      </header>
      <div className="app-layout">
        <aside
          className={`sidebar ${open ? 'open' : ''}`}
          onKeyDown={(event) => {
            if (open && event.key === 'Escape') {
              setOpen(false)
              menu.current?.focus()
            }
          }}
        >
          <nav id="site-navigation" aria-label="Main navigation">
            <div className="nav-group">
              <span>Explore</span>
              {navLinks(publicLinks)}
            </div>
            <div className="nav-group">
              <span>Your account</span>
              {navLinks(accountLinks)}
            </div>
          </nav>
        </aside>
        <div className="content-column">
          <main id="main" ref={main} tabIndex={-1} className="main-content">
            <RouteError key={location.pathname}>
              <Suspense fallback={<Loading />}>
                <Routes>
                  <Route index element={<Home />} />
                  <Route path="laboratories" element={<Labs />} />
                  <Route path="laboratories/:labId" element={<Lab />} />
                  <Route
                    path="laboratories/algorithms/:experimentId"
                    element={<AlgorithmExperiment />}
                  />
                  <Route
                    path="laboratories/databases/:experimentId"
                    element={<DatabaseExperiment />}
                  />
                  <Route
                    path="laboratories/digital-circuits/:experimentId"
                    element={<CircuitExperiment />}
                  />
                  <Route path="about" element={<About />} />
                  <Route path="login" element={<AuthForm key="login" mode="login" />} />
                  <Route
                    path="register"
                    element={<AuthForm key="registration" mode="registration" />}
                  />
                  <Route
                    path="forgot-password"
                    element={<AuthForm key="recovery" mode="recovery" />}
                  />
                  <Route path="reset-password" element={<ResetPassword />} />
                  <Route path="auth/confirm" element={<ConfirmEmail />} />
                  <Route element={<Protected />}>
                    <Route path="dashboard" element={<Dashboard />} />
                    <Route path="saved-experiments" element={<Saved />} />
                    <Route path="profile" element={<Profile />} />
                  </Route>
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </RouteError>
          </main>
          <footer>
            <span>ComputeLab</span>
            <span>Diploma in Computer Engineering project</span>
          </footer>
        </div>
      </div>
    </>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </BrowserRouter>
  )
}
