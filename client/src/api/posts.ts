// Shape returned by GET /api/posts?job_listing_id= and POST /api/posts.
// author_name comes from a join on users.
export type Post = {
  id: number
  user_id: number
  job_listing_id: number
  title: string
  content: string
  created_at: string
  updated_at: string
  author_name: string | null
}

export type NewPost = {
  job_listing_id: number
  title: string
  content: string
  // Temporary until sessions exist, see auth/currentUser.ts
  user_id: number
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
