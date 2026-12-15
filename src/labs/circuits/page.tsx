import { Link, useParams, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/context'
import { DraftSource } from '../../learning/experiment-tools'
import { useExperimentLearning } from '../../learning/use-learning'
import { Loading, PageHeading } from '../../shared/ui'
import { NotFound } from '../pages'
import { circuitExperiments } from './catalog'
import { CircuitEditor } from './workbench'
import { gateLessons } from './lessons'
import { combinationalLessons } from './combinational'
import { expandedLessons } from './expanded'
import type { Lesson } from './lessons'
import type { ExperimentDefinition } from '../registry'
import type { Json } from '../../supabase/types'
import './workbench.css'

const lessons: Record<string, Lesson> = {
  ...gateLessons,
  ...combinationalLessons,
  ...expandedLessons,
}

export function CircuitExperiment() {
  const { experimentId } = useParams()
  const [params] = useSearchParams()
  const { status, session } = useAuth()
  const savedId = params.get('saved')
  const experiment = circuitExperiments.find((entry) => entry.id === experimentId)
  if (!experiment) return <NotFound />
  const lesson = lessons[experiment.id]

  return (
    <>
      <Link className="back-link" to="/laboratories/digital-circuits">
        ← Digital Circuits
      </Link>
      <PageHeading title={experiment.title}>Build and test one-bit digital logic.</PageHeading>
      {status === 'loading' ? (
        <Loading>Opening workspace…</Loading>
      ) : (
        <DraftSource
          experiment={experiment}
          savedId={savedId}
          key={`${experiment.id}:${session?.user.id ?? 'guest'}:${savedId ?? ''}`}
        >
          {(restored, store) =>
            lesson ? (
              <LessonEditor
                experiment={experiment}
                restored={restored}
                store={store}
                lesson={lesson}
              />
            ) : (
              <CircuitEditor experiment={experiment} restored={restored} store={store} />
            )
          }
        </DraftSource>
      )}
    </>
  )
}

function LessonEditor({
  experiment,
  restored,
  store,
  lesson,
}: {
  experiment: ExperimentDefinition
  restored: Json | undefined
  store: (value: Json) => void
  lesson: Lesson
}) {
  const learning = useExperimentLearning(experiment.id, 'digital-circuits')
  return (
    <CircuitEditor
      experiment={experiment}
      restored={restored}
      store={store}
      instruction={{ lesson, learning }}
    />
  )
}
