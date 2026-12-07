import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { createComment, fetchCommentsForPost, type Comment } from '../api/comments'
import { useCurrentUserId } from '../auth/currentUser'
import CommentItem from './CommentItem'

type Props = {
  postId: number
}

export default function CommentThread({ postId }: Props) {
  const currentUserId = useCurrentUserId()

  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetchCommentsForPost(postId, controller.signal)
      .then((data) => {
        setComments(data)
        setLoadError(null)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setLoadError(err instanceof Error ? err.message : 'Could not load comments')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [postId])

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      // Blank content is rejected by the backend, which sends back the message shown below
      const comment = await createComment(postId, { content })
      setComments((current) => [...current, comment])
      setContent('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the comment')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="comment-thread" aria-label="Comments">
      <h4 className="comment-thread-title">
        Comments{!loading && !loadError && ` (${comments.length})`}
      </h4>

      {loading ? (
        <p className="listing-meta">Loading comments…</p>
      ) : loadError ? (
        <p className="form-error" role="alert">{loadError}</p>
      ) : comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              onUpdated={(updated) =>
                setComments((current) => current.map((c) => (c.id === updated.id ? updated : c)))
              }
              onDeleted={(deletedId) =>
                setComments((current) => current.filter((c) => c.id !== deletedId))
              }
            />
          ))}
        </ul>
      )}

      {currentUserId === null ? (
        <p className="listing-meta">
          <Link to="/login">Log in</Link> to add a comment.
        </p>
      ) : (
        <form className="comment-form" onSubmit={handleSubmit} noValidate>
          <label className="field">
            <span className="visually-hidden">Add a comment</span>
            <textarea
              className="comment-input"
              placeholder="Add a comment…"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </label>
          <div className="comment-footer">
            <p className="form-error" role="alert">{error}</p>
            <button type="submit" className="btn btn-primary btn-small" disabled={saving}>
              {saving ? 'Commenting…' : 'Comment'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
