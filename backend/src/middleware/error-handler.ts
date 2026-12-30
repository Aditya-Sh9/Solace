import type { NextFunction, Request, Response } from 'express'

const SERVER_ERROR = 'Something went wrong. Please try again.'
const TOO_LARGE    = 'That was longer than we can take in one go. Mind making it a little shorter?'
const UNREADABLE   = 'Something looks off with that request — try again in a moment?'

/** 400–499 when the request itself was the problem (broken JSON, body too large), otherwise null. */
function requestFault(err: unknown): number | null {
  const status = (err as { status?: unknown } | null)?.status
  return typeof status === 'number' && status >= 400 && status < 500 ? status : null
}

/** The last stop for anything a route throws. Details go to our log, never to the person. */
export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) { next(err); return } // too late to answer; Express closes the connection

  const where = `[${new Date().toISOString()}] ERROR ${req.method} ${req.path}`
  const fault = requestFault(err)
  if (fault !== null) {
    // The status only: the JSON parser's message quotes the body, which can hold someone's notes.
    console.error(`${where}: request refused (${fault})`)
    res.status(fault).json({ data: null, error: fault === 413 ? TOO_LARGE : UNREADABLE })
    return
  }

  console.error(`${where}: ${err instanceof Error ? err.message : String(err)}`)
  if (err instanceof Error && err.stack) console.error(err.stack)
  res.status(500).json({ data: null, error: SERVER_ERROR })
}
