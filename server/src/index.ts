import { createServer } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createApp } from './app.ts'
import { config } from './config.ts'
import { openDb } from './db.ts'

const db = openDb()
const handle = createApp(db)
const dist = path.join(config.root, 'dist')

const server = createServer(async (req, res) => {
  const url = req.url || '/'
  if (url.startsWith('/api')) return handle(req, res)
  if (config.isProd && fs.existsSync(dist)) {
    const file = url === '/' ? '/index.html' : url.split('?')[0]
    const resolved = path.normalize(path.join(dist, file))
    if (resolved.startsWith(dist) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      res.writeHead(200)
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
  res.writeHead(404)
  res.end('Not found')
})

server.requestTimeout = 10 * 60 * 1000
server.headersTimeout = 10 * 60 * 1000
server.listen(config.port, config.host, () => {
  console.log(`Code Tinder API listening on http://${config.host}:${config.port}`)
})
