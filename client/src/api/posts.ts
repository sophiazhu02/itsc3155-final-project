// Shape returned by GET /api/posts?job_listing_id= and POST /api/posts.
// author_name comes from a join on users.
export type Post = {
  id: number
  // null once the author deletes their account
  user_id: number | null
  job_listing_id: number
  title: string
  content: string
  created_at: string
  updated_at: string
  // "Deleted user" when user_id is null
  author_name: string
}

export type NewPost = {
  job_listing_id: number
  title: string
  content: string
}

// Newest first
export async function fetchPostsForListing(
  jobListingId: number,
  signal?: AbortSignal,
): Promise<Post[]> {
  const res = await fetch(`/api/posts?job_listing_id=${jobListingId}`, { signal })
  if (!res.ok) {
    throw new Error(`Could not load posts (${res.status})`)
  }
  return res.json()
}

export async function createPost(post: NewPost): Promise<Post> {
  const res = await fetch('/api/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(post),
  })
  if (!res.ok) {
    // The backend sends { error: "..." } for 4xx responses
    const body = await res.json().catch(() => null)
    throw new Error(body?.error ?? `Could not add the post (${res.status})`)
  }
  return res.json()
}

// Reads the backend's { error: "..." } message from a failed response
async function errorFrom(res: Response, fallback: string): Promise<Error> {
  const body = await res.json().catch(() => null)
  return new Error(body?.error ?? `${fallback} (${res.status})`)
}

// Only the fields given are changed. Returns the post with author_name.
export async function updatePost(
  id: number,
  changes: { title?: string; content?: string },
): Promise<Post> {
  const res = await fetch(`/api/posts/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes),
  })
  if (!res.ok) throw await errorFrom(res, 'Could not save the post')
  return res.json()
}

export async function deletePost(id: number): Promise<void> {
  const res = await fetch(`/api/posts/${id}`, { method: 'DELETE' })
  if (!res.ok) throw await errorFrom(res, 'Could not delete the post')
}
