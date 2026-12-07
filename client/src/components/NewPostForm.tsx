import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { createPost, type Post } from '../api/posts'
import { useCurrentUserId } from '../auth/currentUser'

type Props = {
  jobListingId: number
  onCreated: (post: Post) => void
}

export default function NewPostForm({ jobListingId, onCreated }: Props) {
  const currentUserId = useCurrentUserId()

  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (currentUserId === null) {
    return (
      <div className="card empty-state">
        <Link to="/login">Log in</Link> to start a discussion post.
      </div>
    )
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      // Required fields are checked by the backend, which sends back the message shown below
      const post = await createPost({
        job_listing_id: jobListingId,
        title,
        content,
      })
      onCreated(post)
      setTitle('')
      setContent('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the post')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="card post-form" onSubmit={handleSubmit} noValidate>
      <label className="field">
        Title *
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>

      <label className="field">
        Content *
        <textarea
          placeholder="Share interview timelines, questions, tips…"
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
      </label>

      <div className="card-footer">
        <p className="form-error" role="alert">{error}</p>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Posting…' : 'Post'}
        </button>
      </div>
    </form>
  )
}
