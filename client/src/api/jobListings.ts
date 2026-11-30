// Shape returned by GET /api/job-listings. Field names follow the
// job_listings table; company_name and post_count come from joins.
export type JobListing = {
  id: number
  title: string
  company_name: string | null
  city: string | null
  state: string | null
  location: string | null
  employment_type: string | null
  url: string | null
  created_at: string
  post_count: number
  // Needs the logged-in user, so the backend doesn't send it until auth exists
  in_tracker?: boolean
}

// "Charlotte, NC", or "Remote", or whatever part of the place we have
export function formatPlace(listing: JobListing) {
  if (listing.city && listing.state) return `${listing.city}, ${listing.state}`
  return listing.location ?? listing.city ?? listing.state ?? ''
}

export async function fetchJobListings(signal?: AbortSignal): Promise<JobListing[]> {
  const res = await fetch('/api/job-listings', { signal })
  if (!res.ok) {
    throw new Error(`Could not load job listings (${res.status})`)
  }
  return res.json()
}

export async function fetchJobListing(id: number, signal?: AbortSignal): Promise<JobListing> {
  const res = await fetch(`/api/job-listings/${id}`, { signal })
  if (res.status === 404) throw new Error('Job listing not found')
  if (!res.ok) {
    throw new Error(`Could not load the job listing (${res.status})`)
  }
  return res.json()
}

// Body for POST /api/job-listings. The backend finds or creates the company by name.
export type NewJobListing = {
  title: string
  company_name: string
  city?: string
  state?: string
  location?: string
  employment_type?: string
  url?: string
  // Temporary until sessions exist, see auth/currentUser.ts
  user_id: number
}

export async function createJobListing(listing: NewJobListing): Promise<JobListing> {
  const res = await fetch('/api/job-listings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(listing),
  })
  if (!res.ok) {
    // The backend sends { error: "..." } for 4xx responses
    const body = await res.json().catch(() => null)
    throw new Error(body?.error ?? `Could not add the listing (${res.status})`)
  }
  return res.json()
}
