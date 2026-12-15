import { Link, useParams, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/context'
import { DraftSource } from '../../learning/experiment-tools'
import { Loading, PageHeading } from '../../shared/ui'
import { NotFound } from '../pages'
import { isSqlLesson, sqlExperiments } from './catalog'
import { SqlWorkbench } from './workbench'
import './workbench.css'

export function DatabaseExperiment() {
  const { experimentId } = useParams()
  const [params] = useSearchParams()
  const { status, session } = useAuth()
  const savedId = params.get('saved')
  const experiment = sqlExperiments.find(({ id }) => id === experimentId)
  if (!experiment || !experimentId || !isSqlLesson(experimentId)) return <NotFound />
  return (
    <>
      <Link className="back-link" to="/laboratories/databases">
        ← Databases and SQL
      </Link>
      <PageHeading title={experiment.title}>Browser-local SQLite</PageHeading>
      {status === 'loading' ? (
        <Loading>Opening workspace…</Loading>
      ) : (
        <DraftSource
          key={`${experiment.id}:${session?.user.id ?? 'guest'}:${savedId ?? ''}`}
          experiment={experiment}
          savedId={savedId}
        >
          {(restored, store) => (
            <SqlWorkbench
              id={experimentId}
              experiment={experiment}
              restored={restored}
              store={store}
            />
          )}
        </DraftSource>
      )}
    </>
  )
}
