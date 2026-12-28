export class HttpError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const badRequest = (message: string) => new HttpError(400, 'BAD_REQUEST', message)
export const unauthorized = (message = 'Authentication required') => new HttpError(401, 'UNAUTHORIZED', message)
export const forbidden = (message = 'Not allowed') => new HttpError(403, 'FORBIDDEN', message)
export const notFound = (message = 'Not found') => new HttpError(404, 'NOT_FOUND', message)
export const conflict = (message: string) => new HttpError(409, 'CONFLICT', message)
export const tooMany = (message = 'Too many attempts') => new HttpError(429, 'RATE_LIMITED', message)
