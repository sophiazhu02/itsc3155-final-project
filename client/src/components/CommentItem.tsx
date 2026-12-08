import { useState, type FormEvent } from 'react'
import { deleteComment, updateComment, type Comment } from '../api/comments'
import { useCurrentUserId } from '../auth/currentUser'

type Props = {
  comment: Comment
  onUpdated: (comment: Comment) => void
  onDeleted: (id: number) => void
}

function formatCommentDate(timestamp: string) {
  return new Date(timestamp).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function CommentItem({ comment, onUpdated, onDeleted }: Props) {
  const currentUserId = useCurrentUserId()
  // Anonymized comments have user_id null, so a logged-out visitor (null) must not match
  const isOwner = currentUserId !== null && comment.user_id === currentUserId

  const [editing, setEditing] = useState(false)
  const [content, setContent] = useState(comment.content)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function startEditing() {
    setContent(comment.content)
    setError(null)
    setEditing(true)
  }

  function cancelEditing() {
    setError(null)
    setEditing(false)
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!content.trim()) return
    setSaving(true)
    setError(null)
    try {
      const updated = await updateComment(comment.id, content)
      onUpdated(updated)
      setEditing(false)
    } catch (err) {
      // Keep the form open so nothing typed is lost
      setError(err instanceof Error ? err.message : 'Could not save the comment')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!window.confirm('Delete this comment?')) return
    setDeleting(true)
    setError(null)
    try {
      await deleteComment(comment.id)
      onDeleted(comment.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the comment')
      setDeleting(false)
    }
  }

  if (editing) {
    return (
      <li className="comment">
        <form onSubmit={handleSave} noValidate>
          <label className="field">
            <span className="visually-hidden">Edit comment</span>
            <textarea className="comment-input" value={content} onChange={(e) => setContent(e.target.value)} />
          </label>
          <div className="comment-footer">
            <p className="form-error" role="alert">{error}</p>
            <div className="post-actions">
              <button type="button" className="btn btn-secondary btn-small" onClick={cancelEditing} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-small" disabled={saving || !content.trim()}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </li>
    )
  }

  const edited = comment.updated_at !== comment.created_at

  return (
    <li className="comment">
      <div className="post-header">
        <p className="listing-meta comment-meta">
          <strong>{comment.author_name}</strong> · {formatCommentDate(comment.created_at)}
          {edited && ' (edited)'}
        </p>
        {isOwner && (
          <div className="post-actions">
            <button type="button" className="btn btn-secondary btn-small" onClick={startEditing} disabled={deleting}>
              Edit
            </button>
            <button type="button" className="btn btn-secondary btn-small" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        )}
      </div>
      <p className="comment-content">{comment.content}</p>
      {error && <p className="form-error" role="alert">{error}</p>}
    </li>
  )
}
