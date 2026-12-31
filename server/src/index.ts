import { createServer } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createApp } from './app.ts'
import { config } from './config.ts'
import { openDb } from './db.ts'
import { applySecurityHeaders } from './security.ts'

const db = openDb()
const handle = createApp(db)
const dist = path.join(config.root, 'dist')

function contentType(file: string) {
  if (file.endsWith('.html')) return 'text/html; charset=utf-8'
  if (file.endsWith('.js')) return 'text/javascript; charset=utf-8'
  if (file.endsWith('.css')) return 'text/css; charset=utf-8'
  if (file.endsWith('.svg')) return 'image/svg+xml'
  if (file.endsWith('.png')) return 'image/png'
  if (file.endsWith('.ico')) return 'image/x-icon'
  if (file.endsWith('.json')) return 'application/json; charset=utf-8'
  if (file.endsWith('.woff2')) return 'font/woff2'
  if (file.endsWith('.woff')) return 'font/woff'
  return 'application/octet-stream'
}

const server = createServer(async (req, res) => {
  applySecurityHeaders(res)
  const url = req.url || '/'
  if (url.startsWith('/api')) return handle(req, res)
  if (config.isProd && fs.existsSync(dist)) {
    const file = url === '/' ? '/index.html' : url.split('?')[0]
    const resolved = path.normalize(path.join(dist, file))
    if (resolved.startsWith(dist) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      res.writeHead(200, { 'Content-Type': contentType(resolved) })
      fs.createReadStream(resolved).pipe(res)
      return
    }
    const index = path.join(dist, 'index.html')
    if (fs.existsSync(index)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      fs.createReadStream(index).pipe(res)
      return
    }
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
  res.end('Not found')
})

server.requestTimeout = 20 * 60 * 1000
server.headersTimeout = 20 * 60 * 1000
server.listen(config.port, config.host, () => {
  console.log(`Code Tinder API listening on http://${config.host}:${config.port}`)
})
