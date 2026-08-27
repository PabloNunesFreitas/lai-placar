import express from 'express'
import cors from 'cors'
import { adminRouter } from './routes/admin'
import { tvRouter } from './routes/tv'
import { webhookRouter } from './routes/webhook'

export function createApp(origin: string) {
  const app = express()
  app.use(cors({ origin }))
  app.use(express.json({ limit: '1mb' }))
  app.get('/health', (_req, res) => { res.json({ ok: true }) })
  app.use('/api/admin', adminRouter)
  app.use('/api/tv', tvRouter)
  app.use('/api/webhook', webhookRouter)
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err)
    res.status(500).json({ error: 'internal' })
  })
  return app
}
