import { Link } from 'react-router-dom'
import { ArrowLeft, NotebookPen } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageTransition } from '../components/PageTransition'

export function NotFoundPage() {
  return (
    <PageTransition>
      <EmptyState
        icon={NotebookPen}
        title="This page is not in the logbook"
        description="The address may be mistyped or the page may have moved. Head back to the dashboard to find your students and schools."
        action={
          <Link to="/" className="btn btn-primary">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to dashboard
          </Link>
        }
      />
    </PageTransition>
  )
}
