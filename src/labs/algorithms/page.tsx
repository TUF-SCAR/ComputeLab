import { Link, useParams, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/context'
import { Loading, PageHeading } from '../../shared/ui'
import { NotFound } from '../pages'
import { algorithmExperiments } from './catalog'
import { isArrayExperiment } from './array-engine'
import { ArrayWorkbench } from './array-workbench'
import { DraftSource } from '../../learning/experiment-tools'
import { isLinearId } from './linear-config'
import { LinearWorkbench } from './linear-workbench'
import { BstWorkbench, HeapWorkbench } from './tree-workbenches'
import { isGraphId } from './graph-input'
import { GraphWorkbench } from './graph-workbench'
import './workbench.css'

export function AlgorithmExperiment() {
  const { experimentId } = useParams()
  const [params] = useSearchParams()
  const { status, session } = useAuth()
  const experiment = algorithmExperiments.find((entry) => entry.id === experimentId)
  if (!experiment || !experimentId) return <NotFound />
  const savedId = params.get('saved')
  return (
    <>
      <Link className="back-link" to="/laboratories/algorithms">
        ← Algorithms and Data Structures
      </Link>
      <PageHeading title={experiment.title}>{experiment.category}</PageHeading>
      {status === 'loading' ? (
        <Loading>Opening workspace…</Loading>
      ) : (
        <DraftSource
          key={`${experiment.id}:${session?.user.id ?? 'guest'}:${savedId ?? ''}`}
          experiment={experiment}
          savedId={savedId}
        >
          {(configuration, store) => {
            if (isArrayExperiment(experimentId))
              return (
                <ArrayWorkbench
                  id={experimentId}
                  experiment={experiment}
                  restored={configuration}
                  store={store}
                />
              )
            if (isLinearId(experimentId))
              return (
                <LinearWorkbench
                  id={experimentId}
                  experiment={experiment}
                  restored={configuration}
                  store={store}
                />
              )
            if (experimentId === 'binary-search-tree')
              return <BstWorkbench experiment={experiment} restored={configuration} store={store} />
            if (experimentId === 'binary-min-heap')
              return (
                <HeapWorkbench experiment={experiment} restored={configuration} store={store} />
              )
            if (isGraphId(experimentId))
              return (
                <GraphWorkbench
                  id={experimentId}
                  experiment={experiment}
                  restored={configuration}
                  store={store}
                />
              )
            return <NotFound />
          }}
        </DraftSource>
      )}
    </>
  )
}
