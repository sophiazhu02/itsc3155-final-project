import { useState, type FormEvent } from 'react'
import { deletePost, updatePost, type Post } from '../api/posts'
import { useCurrentUserId } from '../auth/currentUser'
import CommentThread from './CommentThread'

type Props = {
  post: Post
  onUpdated: (post: Post) => void
  onDeleted: (id: number) => void
}

function formatPostDate(timestamp: string) {
  return new Date(timestamp).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function PostCard({ post, onUpdated, onDeleted }: Props) {
  const currentUserId = useCurrentUserId()
  // Anonymized posts have user_id null, so a logged-out visitor (null) must not match
  const isOwner = currentUserId !== null && post.user_id === currentUserId

  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(post.title)
  const [content, setContent] = useState(post.content)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function startEditing() {
    setTitle(post.title)
    setContent(post.content)
    setError(null)
    setEditing(true)
  }

  function cancelEditing() {
    setError(null)
    setEditing(false)
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!title.trim() || !content.trim()) return
    setSaving(true)
    setError(null)
    try {
      const updated = await updatePost(post.id, { title, content })
      onUpdated(updated)
      setEditing(false)
    } catch (err) {
      // Keep the form open so nothing typed is lost
      setError(err instanceof Error ? err.message : 'Could not save the post')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!window.confirm('Delete this post?')) return
    setDeleting(true)
    setError(null)
    try {
      await deletePost(post.id)
      onDeleted(post.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the post')
      setDeleting(false)
    }
  }

  if (editing) {
    return (
      <li className="card post-card">
        <form className="post-form" onSubmit={handleSave} noValidate>
          <label className="field">
            Title
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>

          <label className="field">
            Content
            <textarea value={content} onChange={(e) => setContent(e.target.value)} />
          </label>

          <div className="card-footer">
            <p className="form-error" role="alert">{error}</p>
            <div className="post-actions">
              <button type="button" className="btn btn-secondary" onClick={cancelEditing} disabled={saving}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving || !title.trim() || !content.trim()}
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </li>
    )
  }

  const edited = post.updated_at !== post.created_at

  return (
    <li className="card post-card">
      <div className="post-header">
        <h3 className="post-title">{post.title}</h3>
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
      <p className="listing-meta">
        {post.author_name} · {formatPostDate(post.created_at)}
        {edited && ' (edited)'}
      </p>
      <p className="post-content">{post.content}</p>
      {error && <p className="form-error post-error" role="alert">{error}</p>}
      <CommentThread postId={post.id} />
    </li>
  )
}
