import type { IncomingMessage, ServerResponse } from 'node:http'
import { parseCookies } from './cookies.ts'
import { config } from './config.ts'
import type { Db } from './db.ts'
import { Domain } from './domain.ts'
import { errorBody, json, readBody, requireJsonContentType, Router } from './http.ts'
import { bindLlmSettings } from './llm/settings.ts'
import { bindPineconeSettings } from './memory/settings.ts'
import { bindSpriteSettings } from './execution/settings.ts'
import { bindBoxSettings } from './box/settings.ts'
import { bindRepoConnections } from './repos/store.ts'
import { registerRoutes } from './routes.ts'
import { applySecurityHeaders } from './security.ts'
import { runWithUser } from './request-user.ts'

export function createApp(db: Db) {
  bindLlmSettings(db)
  bindPineconeSettings(db)
  bindSpriteSettings(db)
  bindBoxSettings(db)
  bindRepoConnections(db)
  const domain = new Domain(db)
  const router = new Router()
  registerRoutes(router, domain)

  return async function handle(req: IncomingMessage, res: ServerResponse) {
    try {
      applySecurityHeaders(res)
      const host = req.headers.host || 'localhost'
      const url = new URL(req.url || '/', `http://${host}`)
      if (req.method === 'OPTIONS') {
        res.writeHead(204)
        res.end()
        return
      }
      const matched = router.match(req.method || 'GET', url.pathname)
      if (!matched) {
        json(res, 404, { error: { code: 'NOT_FOUND', message: 'Route not found' } })
        return
      }
      const userId = domain.userFromToken(parseCookies(req)[config.cookieName])
      if (matched.route.auth && !userId) {
        json(res, 401, { error: { code: 'UNAUTHORIZED', message: 'Authentication required' } })
        return
      }
      if (req.method !== 'GET' && req.method !== 'DELETE') requireJsonContentType(req)
      const body = req.method === 'GET' || req.method === 'DELETE' ? null : await readBody(req)
      const run = async () => {
        const result = await matched.route.handler({ req, res, url, params: matched.params, body, userId })
        if (!res.headersSent) json(res, 200, result ?? { ok: true })
      }
      if (userId) await runWithUser(userId, run)
      else await run()
    } catch (err) {
      const { status, body } = errorBody(err)
      if (!res.headersSent) json(res, status, body)
    }
  }
}
