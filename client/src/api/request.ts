// fetch that throws the server's { error } text, or the fallback when there is
// no readable reply (network failure, HTML error page)
export async function request(
  url: string,
  init: RequestInit,
  fallback: string,
): Promise<Response> {
  let res: Response
  try {
    res = await fetch(url, init)
  } catch (err) {
    if (init.signal?.aborted) throw err
    throw new Error(fallback, { cause: err })
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    const message = body?.error
    throw new Error(typeof message === 'string' && message ? message : fallback)
  }
  return res
}
