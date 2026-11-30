import { useState, type FormEvent } from 'react'
import { createJobListing, type JobListing } from '../api/jobListings'
import { useCurrentUserId } from '../auth/currentUser'

const EMPLOYMENT_TYPES = ['Internship', 'Full-time', 'Part-time', 'Co-op']

type Props = {
  onCreated: (listing: JobListing) => void
  onCancel: () => void
}

export default function AddListingForm({ onCreated, onCancel }: Props) {
  const currentUserId = useCurrentUserId()

  const [title, setTitle] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [location, setLocation] = useState('')
  const [employmentType, setEmploymentType] = useState('')
  const [url, setUrl] = useState('')

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      // Required fields are checked by the backend, which sends back the message shown below
      const listing = await createJobListing({
        title,
        company_name: companyName,
        city,
        state,
        location,
        employment_type: employmentType,
        url,
        user_id: currentUserId,
      })
      onCreated(listing)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the listing')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        <label className="field">
          Title *
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        </label>

        <label className="field">
          Company name *
          <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
        </label>

        <label className="field">
          City
          <input type="text" value={city} onChange={(e) => setCity(e.target.value)} />
        </label>

        <label className="field">
          State
          <input type="text" value={state} onChange={(e) => setState(e.target.value)} />
        </label>

        <label className="field">
          Location
          <input
            type="text"
            placeholder="e.g. Remote"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </label>

        <label className="field">
          Employment type
          <select value={employmentType} onChange={(e) => setEmploymentType(e.target.value)}>
            <option value="">Not specified</option>
            {EMPLOYMENT_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>

        <label className="field">
          URL
          <input
            type="url"
            placeholder="https://"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
      </div>

      <div className="card-footer">
        <p className="form-error" role="alert">{error}</p>
        <div className="danger-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Adding…' : 'Add listing'}
          </button>
        </div>
      </div>
    </form>
  )
}
