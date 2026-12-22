import type { components } from './api/schema'

// One place that knows where the API is and how errors come back.
//
// Dev: VITE_API_BASE is unset, so requests go to "/api/..." and Vite's proxy
// (vite.config.ts) forwards them to the API: same origin, no CORS.
// Deployed: VITE_API_BASE is the API root, and requests go straight there.
export const API_BASE: string = import.meta.env.VITE_API_BASE ?? '/api'

/** Turns an API path such as "/files/…" or "/flyer" into a URL the browser can open. */
export function apiUrl(path: string): string {
  return `${API_BASE}${path}`
}

export class ApiError extends Error {
  readonly status: number

  /**
   * Field errors from a ValidationProblem, keyed by the camelCase field name the
   * client posted. The messages are already Romanian, written for the visitor.
   */
  readonly fields: Readonly<Record<string, string>>

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
  }
}

export interface RequestOptions extends RequestInit {
  /** Bearer token for admin calls. */
  token?: string | null
}

export async function request<T>(path: string, init: RequestOptions = {}): Promise<T> {
  const { token, ...rest } = init
  const headers = new Headers(rest.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (rest.body && !(rest.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let res: Response
  try {
    res = await fetch(apiUrl(path), { ...rest, headers })
  } catch {
    throw new ApiError(0, 'Nu ne-am putut conecta. Verificați legătura la internet și încercați din nou.')
  }

  if (!res.ok) {
    let message = res.statusText
    const fields: Record<string, string> = {}
    try {
      const body = await res.json()
      message = body.title ?? message
      if (body.errors && typeof body.errors === 'object') {
        for (const [key, value] of Object.entries(body.errors)) {
          const first = Array.isArray(value) ? value[0] : value
          if (typeof first === 'string') fields[key] = first
        }
      }
    } catch {
      /* not JSON */
    }
    if (res.status === 429) {
      message = 'Ați trimis prea multe formulare într-un timp scurt. Încercați din nou peste câteva minute.'
    }
    throw new ApiError(res.status, message, fields)
  }

  // 204, and Identity's empty 200s, carry no body.
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

// ---- Shapes: generated from speranta-api's contract ------------------------------
//
// schema.d.ts is generated from the API's committed openapi/v1.json (`bun run api:types`), so a
// field the API renames or drops fails the build here instead of breaking a page. Never write a
// shape by hand: alias it from the contract (the API's names on the right).

/** A shape from the API's contract, by its schema name. */
export type Schema<Name extends keyof components['schemas']> = components['schemas'][Name]

export type DayOfWeek = Schema<'DayOfWeek'>
/** start / end are "HH:mm:ss". */
export type ServiceTime = Schema<'ServiceTimeDto'>
export type KidsGroup = Schema<'KidsGroupDto'>
/** url is API-relative: "/flyer". */
export type Flyer = Schema<'FlyerDto'>
/** coverUrl is API-relative; null for the six launch books, whose covers ship with this client. */
export type BookInfo = Schema<'BookDto'>
/** Everything a book's page shows (GET /books/{slug}). */
export type BookPageData = Schema<'BookPage'>
export type SiteInfo = Schema<'SiteInfo'>
export type AnnouncementSummary = Schema<'AnnouncementSummary'>
export type AnnouncementDetail = Schema<'AnnouncementDetail'>
export type AnnouncementPage = Schema<'PageOfAnnouncementSummary'>

export type AgeGroup = Schema<'AgeGroup'>
export type DeliveryMethod = Schema<'DeliveryMethod'>
export type BookOrderRequest = Schema<'BookOrderRequest'>
export type KidsSignupRequest = Schema<'KidsSignupRequest'>
export type ContactMessageRequest = Schema<'ContactMessageRequest'>
export type SubmissionReceipt = Schema<'SubmissionReceipt'>

const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body) })

export const api = {
  site: () => request<SiteInfo>('/site'),

  book: (slug: string) => request<BookPageData>(`/books/${encodeURIComponent(slug)}`),

  announcements: (page = 1, pageSize = 9, home = false) => {
    const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (home) query.set('home', 'true')
    return request<AnnouncementPage>(`/announcements?${query}`)
  },

  announcement: (slug: string) => request<AnnouncementDetail>(`/announcements/${encodeURIComponent(slug)}`),

  orderBook: (body: BookOrderRequest) => post<SubmissionReceipt>('/forms/book-orders', body),
  signUpChild: (body: KidsSignupRequest) => post<SubmissionReceipt>('/forms/kids-signups', body),
  sendMessage: (body: ContactMessageRequest) => post<SubmissionReceipt>('/forms/contact', body),
}
