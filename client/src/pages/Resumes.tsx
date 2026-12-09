import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  deleteResume,
  fetchResumes,
  MAX_RESUME_BYTES,
  MAX_RESUME_NAME_LENGTH,
  renameResume,
  resumeFileUrl,
  uploadResume,
  type Resume,
} from '../api/resumes'

function fileProblem(file: File) {
  if (!/\.(pdf|docx)$/i.test(file.name)) return 'Only PDF and DOCX files are allowed.'
  if (file.size > MAX_RESUME_BYTES) return 'File is too large (max 5 MB).'
  return ''
}

function nameFromFile(file: File) {
  return file.name.replace(/\.[^.]*$/, '').trim().slice(0, MAX_RESUME_NAME_LENGTH)
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function Resumes() {
  const [resumes, setResumes] = useState<Resume[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [file, setFile] = useState<File | null>(null)
  const [name, setName] = useState('')
  const [nameTyped, setNameTyped] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [renamingId, setRenamingId] = useState<number | null>(null)
  const [newName, setNewName] = useState('')
  const [actionError, setActionError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetchResumes(controller.signal)
      .then(setResumes)
      .catch((err: Error) => {
        if (!controller.signal.aborted) setLoadError(err.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null
    const problem = picked ? fileProblem(picked) : ''
    const accepted = problem ? null : picked
    if (problem) e.target.value = ''

    setMessage('')
    setUploadError(problem)
    setFile(accepted)
    if (!nameTyped) setName(accepted ? nameFromFile(accepted) : '')
  }

  function handleNameChange(value: string) {
    setName(value)
    setNameTyped(value.trim() !== '')
  }

  async function handleUpload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!file || loading || uploading) return

    setMessage('')
    setUploadError('')
    setUploading(true)
    try {
      const uploaded = await uploadResume(file, name.trim())
      setResumes((current) => [...current, uploaded])
      setFile(null)
      setName('')
      setNameTyped(false)
      if (fileInput.current) fileInput.current.value = ''
      setMessage('Resume uploaded')
    } catch (err) {
      setUploadError((err as Error).message)
    } finally {
      setUploading(false)
    }
  }

  function startRename(resume: Resume) {
    setActionError('')
    setRenamingId(resume.id)
    setNewName(resume.name)
  }

  async function handleRename(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (renamingId === null || busy || !newName.trim()) return

    setActionError('')
    setMessage('')
    setBusy(true)
    try {
      const updated = await renameResume(renamingId, newName.trim())
      setResumes((current) => current.map((r) => (r.id === updated.id ? updated : r)))
      setRenamingId(null)
    } catch (err) {
      setActionError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(resume: Resume) {
    if (busy) return
    if (
      !window.confirm(
        `Are you sure you want to delete "${resume.name}"? Applications using it will show "None".`,
      )
    ) {
      return
    }

    setActionError('')
    setMessage('')
    setBusy(true)
    try {
      await deleteResume(resume.id)
      setResumes((current) => current.filter((r) => r.id !== resume.id))
    } catch (err) {
      setActionError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Resumes</h1>
          <p className="page-subtitle">Upload resumes and attach them to your applications.</p>
        </div>
      </div>

      <form className="card" onSubmit={handleUpload}>
        <div className="form-grid">
          <label className="field">
            File
            <input
              ref={fileInput}
              type="file"
              accept=".pdf,.docx"
              onChange={handleFileChange}
              disabled={uploading}
            />
            <span className="field-hint">PDF or DOCX, up to 5 MB.</span>
          </label>

          <label className="field">
            Name
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              maxLength={MAX_RESUME_NAME_LENGTH}
              disabled={uploading}
            />
            <span className="field-hint">If left blank, the filename is used.</span>
          </label>
        </div>

        <div className="card-footer">
          <p className={uploadError ? 'form-error' : 'form-success'} role="status">
            {uploadError || message}
          </p>
          <button type="submit" className="btn btn-primary" disabled={!file || loading || uploading}>
            {uploading ? 'Uploading…' : 'Upload resume'}
          </button>
        </div>
      </form>

      {loading && <p>Loading resumes...</p>}
      {loadError && (
        <p className="form-error" role="alert">
          {loadError}
        </p>
      )}
      {!loading && !loadError && resumes.length === 0 && (
        <p className="card empty-state">No resumes yet. Upload one to get started.</p>
      )}

      {actionError && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}

      {resumes.length > 0 && (
        <table className="applications-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>File</th>
              <th>Uploaded</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {resumes.map((resume) => (
              <tr key={resume.id}>
                <td className="application-notes">
                  {renamingId === resume.id ? (
                    <form id="rename-resume" className="field" onSubmit={handleRename}>
                      <input
                        type="text"
                        aria-label="Resume name"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape' && !busy) setRenamingId(null)
                        }}
                        maxLength={MAX_RESUME_NAME_LENGTH}
                        disabled={busy}
                        autoFocus
                      />
                    </form>
                  ) : (
                    <strong>{resume.name}</strong>
                  )}
                </td>
                <td className="application-notes">{resume.original_filename}</td>
                <td>{formatDate(resume.uploaded_at)}</td>
                <td>
                  <div className="application-actions">
                    <a href={resumeFileUrl(resume.id)} target="_blank" rel="noreferrer">
                      {resume.content_type === 'application/pdf' ? 'Open' : 'Download'}
                    </a>
                    {renamingId === resume.id ? (
                      <>
                        <button
                          key="save"
                          type="submit"
                          form="rename-resume"
                          disabled={busy || !newName.trim()}
                        >
                          Save
                        </button>
                        <button
                          key="cancel"
                          type="button"
                          onClick={() => setRenamingId(null)}
                          disabled={busy}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          key="rename"
                          type="button"
                          onClick={() => startRename(resume)}
                          disabled={busy}
                        >
                          Rename
                        </button>
                        <button
                          key="delete"
                          type="button"
                          className="delete-button"
                          onClick={() => handleDelete(resume)}
                          disabled={busy}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
