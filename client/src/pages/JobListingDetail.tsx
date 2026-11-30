import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { fetchJobListing, formatPlace, type JobListing } from '../api/jobListings'
import { fetchPostsForListing, type Post } from '../api/posts'
import NewPostForm from '../components/NewPostForm'
import './jobListings.css'

function formatPostDate(timestamp: string) {
  return new Date(timestamp).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function JobListingDetail() {
  const { id } = useParams()
  const listingId = Number(id)
  const validId = Number.isInteger(listingId) && listingId > 0

  const [listing, setListing] = useState<JobListing | null>(null)
  const [listingError, setListingError] = useState<string | null>(null)

  const [posts, setPosts] = useState<Post[]>([])
  const [postsLoading, setPostsLoading] = useState(true)
  const [postsError, setPostsError] = useState<string | null>(null)

  useEffect(() => {
    if (!validId) return
    const controller = new AbortController()

    fetchJobListing(listingId, controller.signal)
      .then(setListing)
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setListingError(err instanceof Error ? err.message : 'Could not load the job listing')
      })

    fetchPostsForListing(listingId, controller.signal)
      .then((data) => {
        setPosts(data)
        setPostsError(null)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setPostsError(err instanceof Error ? err.message : 'Could not load posts')
      })
      .finally(() => {
        if (!controller.signal.aborted) setPostsLoading(false)
      })

    return () => controller.abort()
  }, [listingId, validId])

  const error = validId ? listingError : 'Job listing not found'

  return (
    <div className="page page-narrow">
      <Link to="/jobs" className="back-link">← All job listings</Link>

      {error ? (
        <div className="card empty-state" role="alert">{error}</div>
      ) : !listing ? (
        <div className="card empty-state">Loading job listing…</div>
      ) : (
        <>
          <header className="listing-header">
            <h1 className="page-title">{listing.title}</h1>
            <p className="page-subtitle">
              {[listing.company_name, formatPlace(listing), listing.employment_type]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {listing.url && (
              <a href={listing.url} target="_blank" rel="noopener noreferrer">
                View original posting ↗
              </a>
            )}
          </header>

          <section aria-labelledby="discussion-title">
            <h2 id="discussion-title" className="section-title">
              Discussion{!postsLoading && !postsError && ` (${posts.length})`}
            </h2>

            <NewPostForm
              jobListingId={listing.id}
              onCreated={(post) => setPosts((current) => [post, ...current])}
            />

            {postsLoading ? (
              <div className="card empty-state">Loading posts…</div>
            ) : postsError ? (
              <div className="card empty-state" role="alert">{postsError}</div>
            ) : posts.length === 0 ? (
              <div className="card empty-state">No posts yet. Start the discussion above.</div>
            ) : (
              <ul className="listing-list">
                {posts.map((post) => (
                  <li key={post.id} className="card post-card">
                    <h3 className="post-title">{post.title}</h3>
                    <p className="listing-meta">
                      {post.author_name ?? 'Unknown user'} · {formatPostDate(post.created_at)}
                    </p>
                    <p className="post-content">{post.content}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
