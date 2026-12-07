export const fixtureActors = ['student', 'student-2', 'ta', 'professor', 'admin'] as const

export type FixtureActor = typeof fixtureActors[number]
export type Actor = FixtureActor | null
export type AuthMethods = { google: boolean; google_admin?: boolean; test_login: boolean; fixtures: boolean }
export type Case = { input: number[]; expected: number[]; public: boolean }
export type Challenge = {
  sample?: boolean
  replacement?: string
  id: string
  title: string
  description: string
  template: 'merge-sort'
  publication_id: string
  version: number
  cases?: Case[]
}
export type Draft = {
  id: string
  title: string
  description: string
  template: 'merge-sort'
  cases: Case[]
  revision: number
  published_version: number | null
}
export type Receipt = {
  submission_id: string
  challenge_id: string
  publication_id: string
  status: 'scored' | 'failed'
  score: number | null
  scored_cases?: number
  total_cases?: number
}
export type Profile = { id: string; name: string; roles: string[]; fixture: boolean }

export function canTeach(profile?: Profile) {
  return !!profile?.roles.some(role => ['ta', 'professor', 'admin'].includes(role))
}

export function canRequestTeachingAccess(profile?: Profile) {
  return !!profile?.roles.includes('student') && !canTeach(profile)
}

export class RequestError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

export function authHeaders(actor: Actor, method = 'GET') {
  const headers = new Headers()
  if (actor) headers.set('X-Studio-Actor', actor)
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) headers.set('X-Studio-Request', '1')
  return headers
}

export async function request<T>(actor: Actor, path: string, method = 'GET', body?: unknown): Promise<T> {
  const headers = authHeaders(actor, method)
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  const response = await fetch('/api' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    const message = typeof data?.detail === 'string'
      ? data.detail
      : response.status === 422 ? 'Check the fields and try again.' : 'The request could not be completed.'
    throw new RequestError(response.status, message)
  }
  return data as T
}

export function parseIntegers(value: string): number[] {
  const values = value.trim().split(/\s*,\s*/)
  if (values.length > 30 || values.some(entry => !/^-?\d+$/.test(entry))) {
    throw new Error('Enter 1 to 30 whole numbers separated by commas.')
  }
  const numbers = values.map(Number)
  if (!numbers.every(Number.isSafeInteger)) throw new Error('Use smaller whole numbers.')
  return numbers
}
