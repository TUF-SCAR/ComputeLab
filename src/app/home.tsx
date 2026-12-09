import { ArrowRight, BookOpen, FlaskConical, LayoutDashboard, Monitor } from 'lucide-react'
import { LazyMotion, domAnimation, useReducedMotion } from 'motion/react'
import { section as MotionSection } from 'motion/react-m'
import { LabCards } from '../labs/cards'
import { Action } from '../shared/ui'

export function Home() {
  const reduceMotion = useReducedMotion()
  return (
    <>
      <LazyMotion features={domAnimation} strict>
        <MotionSection
          className="hero"
          initial={reduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
        >
          <div className="hero-copy">
            <span className="hero-kicker">
              <FlaskConical size={16} aria-hidden="true" /> Virtual engineering laboratory
            </span>
            <h1>Explore computer engineering through experiments.</h1>
            <p>
              Investigate algorithms, program execution, SQL, and digital logic in one browser-based
              workspace.
            </p>
            <div className="flex flex-wrap gap-3">
              <Action to="/laboratories">
                Browse laboratories <ArrowRight size={17} aria-hidden="true" />
              </Action>
              <Action to="/dashboard" secondary>
                Learning dashboard
              </Action>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="hero-orbit">
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className="hero-core">
              <Monitor size={51} strokeWidth={1.35} />
            </div>
          </div>
        </MotionSection>
      </LazyMotion>
      <section className="home-section" aria-labelledby="laboratories-heading">
        <div className="section-heading">
          <BookOpen size={20} aria-hidden="true" />
          <h2 id="laboratories-heading">Laboratories</h2>
        </div>
        <LabCards />
      </section>
      <section className="card home-account">
        <LayoutDashboard size={23} aria-hidden="true" />
        <div>
          <h2>Your learning space</h2>
          <p>
            Sign in to view your progress and saved experiments as laboratories become available.
          </p>
        </div>
      </section>
    </>
  )
}
