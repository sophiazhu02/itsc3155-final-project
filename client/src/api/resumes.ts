import { request } from './request'

// Shape returned by GET /api/resumes
export type Resume = {
  id: number
  name: string
  original_filename: string
  content_type: string
  uploaded_at: string
}

export const MAX_RESUME_NAME_LENGTH = 100
export const MAX_RESUME_BYTES = 5 * 1024 * 1024

export function resumeFileUrl(id: number) {
  return `/api/resumes/${id}/download`
}

export async function fetchResumes(signal?: AbortSignal): Promise<Resume[]> {
  const fallback = 'Unable to load resumes. Please try again.'
  const res = await request('/api/resumes', { signal }, fallback)
  return res.json()
}

export async function uploadResume(file: File, name: string): Promise<Resume> {
  // The browser sets the multipart Content-Type, including its boundary
  const body = new FormData()
  body.append('file', file)
  body.append('name', name)
  const res = await request(
    '/api/resumes',
    { method: 'POST', body },
    'Unable to upload resume. Please try again.',
  )
  return res.json()
}

export async function renameResume(id: number, name: string): Promise<Resume> {
  const res = await request(
    `/api/resumes/${id}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    },
    'Unable to rename resume. Please try again.',
  )
  return res.json()
}

export async function deleteResume(id: number): Promise<void> {
  await request(
    `/api/resumes/${id}`,
    { method: 'DELETE' },
    'Unable to delete resume. Please try again.',
  )
}
