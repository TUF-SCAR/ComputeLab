import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { experiments, laboratories } from './registry'

export function LabCards() {
  return (
    <div className="lab-grid">
      {laboratories.map(({ id, name, description, icon: Icon, color }) => (
        <Link className="card lab-card" key={id} to={`/laboratories/${id}`}>
          <div className="flex justify-between items-start">
            <span className={`lab-icon ${color}`}>
              <Icon size={22} aria-hidden="true" />
            </span>
            <ArrowRight className="lab-arrow" size={18} aria-hidden="true" />
          </div>
          <h2>{name}</h2>
          <p>{description}</p>
          <span className="status-label">
            <span aria-hidden="true" />
            {experiments.some((entry) => entry.labId === id)
              ? 'Experiments available'
              : 'In development'}
          </span>
        </Link>
      ))}
    </div>
  )
}
