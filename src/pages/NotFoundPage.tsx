import { ArrowLeft, CircleHelp } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <main className="not-found-page">
      <div className="not-found-icon"><CircleHelp size={30} /></div>
      <p className="not-found-code">ERROR 404</p>
      <h1>Page not found</h1>
      <p className="not-found-description">
        The page you are looking for doesn't exist or may have been moved.
      </p>
      <Link className="button-primary not-found-link" to="/">
        <ArrowLeft size={16} />
        Back to dashboard
      </Link>
    </main>
  )
}
