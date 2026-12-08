// Shape returned by GET/POST /api/posts/:id/comments and PATCH /api/comments/:id.
// author_name comes from a join on users.
export type Comment = {
  id: number
  // null once the author deletes their account
  user_id: number | null
  post_id: number
  content: string
  created_at: string
  updated_at: string
  // "Deleted user" when user_id is null
  author_name: string
}

export type NewComment = {
  content: string
}

// Reads the backend's { error: "..." } message from a failed response
async function errorFrom(res: Response, fallback: string): Promise<Error> {
  const body = await res.json().catch(() => null)
  return new Error(body?.error ?? `${fallback} (${res.status})`)
}

// Oldest first
export async function fetchCommentsForPost(
  postId: number,
  signal?: AbortSignal,
): Promise<Comment[]> {
  const res = await fetch(`/api/posts/${postId}/comments`, { signal })
  if (!res.ok) throw await errorFrom(res, 'Could not load comments')
  return res.json()
}

export async function createComment(postId: number, comment: NewComment): Promise<Comment> {
  const res = await fetch(`/api/posts/${postId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(comment),
  })
  if (!res.ok) throw await errorFrom(res, 'Could not add the comment')
  return res.json()
}

// Returns the comment with author_name
export async function updateComment(id: number, content: string): Promise<Comment> {
  const res = await fetch(`/api/comments/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  })
  if (!res.ok) throw await errorFrom(res, 'Could not save the comment')
  return res.json()
}

export async function deleteComment(id: number): Promise<void> {
  const res = await fetch(`/api/comments/${id}`, { method: 'DELETE' })
  if (!res.ok) throw await errorFrom(res, 'Could not delete the comment')
}
