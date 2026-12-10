import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { request } from '../api/request'
import { resumeFileUrl, type Resume } from '../api/resumes'

type Application = {
  id: number
  jobListingId: number
  role: string
  company: string
  status: string
  appliedAt: string
  resumeId: number | null
  resume: string
  notes: string
}

type ApiApplication = {
  id: number
  job_listing_id: number
  status: string
  applied_at: string | null
  resume_id: number | null
  notes: string | null
}

type JobListing = {
  id: number
  company_id: number | null
  title: string
}

type Company = {
  id: number
  name: string
}

const statuses = [
  'All',
  'Saved',
  'Applied',
  'Online Assessment',
  'Interviewing',
  'Offer',
  'Rejected',
]

export default function Applications() {
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)

  const [jobListingId, setJobListingId] = useState('')
  const [jobListings, setJobListings] = useState<JobListing[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [resumes, setResumes] = useState<Resume[] | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('Saved')
  const [appliedAt, setAppliedAt] = useState('')
  const [resumeId, setResumeId] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    async function loadApplications() {
      try {
        const responses = await Promise.all([
          fetch('/api/applications'),
          fetch('/api/job-listings'),
          fetch('/api/companies'),
          fetch('/api/resumes'),
        ])

        if (responses.some((response) => !response.ok)) {
          throw new Error('Failed to load applications')
        }

        const [applicationData, jobData, companyData, resumeData]:
          [ApiApplication[], JobListing[], Company[], Resume[]] =
          await Promise.all(
            responses.map((response) => response.json())
          ) as [ApiApplication[], JobListing[], Company[], Resume[]]

        setJobListings(jobData)
        setCompanies(companyData)
        setResumes(resumeData)

        const formattedApplications = applicationData.map((app) => {
          const job = jobData.find(
            (job) => job.id === app.job_listing_id
          )

          const company = companyData.find(
            (company) => company.id === job?.company_id
          )

          const resume = resumeData.find(
            (resume) => resume.id === app.resume_id
          )

          return {
            id: app.id,
            jobListingId: app.job_listing_id,
            role: job?.title ?? 'Unknown Job',
            company: company?.name ?? 'Unknown Company',
            status: app.status,
            appliedAt: app.applied_at?.slice(0, 10) ?? '',
            resumeId: resume?.id ?? null,
            resume: resume?.name ?? 'None',
            notes: app.notes ?? '',
          }
        })

        setApplications(formattedApplications)
      } catch {
        setError('Unable to load applications. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    loadApplications()
  }, [refreshKey])

  const filteredApplications = applications.filter(
    (application) =>
      statusFilter === 'All' || application.status === statusFilter
  )


  async function handleSaveApplication(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (!jobListingId || saving || loading) {
      return
    }

    setSaving(true)
    setError('')

    try {
      const isEditing = editingId !== null

      await request(
        isEditing
          ? `/api/applications/${editingId}`
          : '/api/applications',
        {
          method: isEditing ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(
            isEditing
              ? {
                  status,
                  applied_at: appliedAt || null,
                  resume_id: resumeId ? Number(resumeId) : null,
                  notes: notes.trim() || null,
                }
              : {
                  job_listing_id: Number(jobListingId),
                  status,
                  applied_at: appliedAt || null,
                  resume_id: resumeId ? Number(resumeId) : null,
                  notes: notes.trim() || null,
                }
          ),
        },
        'Unable to save application. Please try again.'
      )

      resetForm()
      setStatusFilter('All')
      setLoading(true)
      setRefreshKey((current) => current + 1)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  function handleEditApplication(application: Application) {
    setEditingId(application.id)
    setJobListingId(String(application.jobListingId))
    setStatus(application.status)
    setAppliedAt(application.appliedAt)
    setResumeId(String(application.resumeId ?? ''))
    setShowForm(true)
    setNotes(application.notes)
  }

  async function handleDeleteApplication(id: number) {
    if (saving || loading) {
      return
    }

    if (!window.confirm('Are you sure you want to delete this application?')) {
      return
    }

    setSaving(true)
    setError('')

    try {
      const response = await fetch(`/api/applications/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Failed to delete application')
      }

      if (editingId === id) {
        resetForm()
      }

      setLoading(true)
      setRefreshKey((current) => current + 1)
    } catch {
      setError('Unable to delete application. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  function resetForm() {
    setJobListingId('')
    setStatus('Saved')
    setAppliedAt('')
    setResumeId('')
    setEditingId(null)
    setShowForm(false)
    setNotes('')
  }


  return (
    <section className="applications-page">
      <h1>My Applications</h1>
      <p>Track and manage your job applications.</p>
      {loading && <p>Loading applications...</p>}
      {error && <p role="alert">{error}</p>}

      <button
        type="button"
        className="add-application-button"
        onClick={() => {
          if (showForm) {
            resetForm()
          } else {
            setShowForm(true)
          }
        }}
      >
        + Add Application
      </button>

      {showForm && (
        <form className="application-form" onSubmit={handleSaveApplication}>
          <h2>{editingId !== null ? 'Edit Application' : 'Add Application'}</h2>

          <label htmlFor="application-job">Job Listing</label>
          <select
            id="application-job"
            value={jobListingId}
            onChange={(event) => setJobListingId(event.target.value)}
            disabled={editingId !== null || saving}
            required
          >
            <option value="">Select a job listing</option>

            {jobListings.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title} — {
                  companies.find(
                    (company) => company.id === job.company_id
                  )?.name ?? 'Unknown Company'
                }
              </option>
            ))}
          </select>

          <label htmlFor="application-status">Status</label>
          <select
            id="application-status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            {statuses.filter((s) => s !== 'All').map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <label htmlFor="application-date">Date Applied</label>
          <input
            id="application-date"
            type="date"
            value={appliedAt}
            onChange={(event) => setAppliedAt(event.target.value)}
          />

          <label htmlFor="application-resume">Resume</label>
          <select
            id="application-resume"
            value={resumeId}
            onChange={(event) => setResumeId(event.target.value)}
          >
            <option value="">None</option>
            {resumes?.map((resume) => (
              <option key={resume.id} value={resume.id}>
                {resume.name}
              </option>
            ))}
          </select>
          {resumes?.length === 0 && (
            <span className="field-hint">
              No resumes yet. <Link to="/resumes">Upload one</Link>
            </span>
          )}

          <label htmlFor="application-notes">Notes</label>
          <textarea
            id="application-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={4}
            placeholder="Add notes about this application"
          />
            <div className="form-actions">
            <button type="submit" disabled={saving || loading}>
              {saving
                ? 'Saving...'
                : editingId !== null
                  ? 'Save Changes'
                  : 'Save Application'}
            </button>

            <button type="button" onClick={resetForm}>
                Cancel
            </button>
            </div>
        </form>
      )}

      <div className="status-filters">
        {statuses.map((s) => (
          <button
            key={s}
            type="button"
            className={statusFilter === s ? 'active' : ''}
            onClick={() => setStatusFilter(s)}
          >
            {s} ({
              s === 'All'
                ? applications.length
                : applications.filter((app) => app.status === s).length
            })
          </button>
        ))}
      </div>

      <table className="applications-table">
        <thead>
          <tr>
            <th>Role</th>
            <th>Status</th>
            <th>Applied</th>
            <th>Resume</th>
            <th>Notes</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {filteredApplications.map((application) => (
            <tr key={application.id}>
              <td>
                <strong>
                  <Link to={`/jobs/${application.jobListingId}`}>
                    {application.role}
                  </Link>
                </strong>
                <div>{application.company}</div>
              </td>
              <td>
                <span className={`status-badge status-${(application.status ?? '').toLowerCase().replaceAll(' ', '-')}`}>
                  {application.status}
                </span>
              </td>
              <td>{application.appliedAt || '—'}</td>
              <td className="application-notes">
                {application.resumeId === null ? (
                  'None'
                ) : (
                  <a
                    href={resumeFileUrl(application.resumeId)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {application.resume}
                  </a>
                )}
              </td>
              <td className="application-notes">
                {application.notes || '—'}
              </td>
                <td>
                <div className="application-actions">
                    <button
                    type="button"
                    onClick={() => handleEditApplication(application)}
                    >
                    Edit
                    </button>

                    <button
                    type="button"
                    className="delete-button"
                    onClick={() => handleDeleteApplication(application.id)}
                    >
                    Delete
                    </button>
                </div>
                </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

