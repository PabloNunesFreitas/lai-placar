import type { Request, Response, NextFunction } from 'express'

/** Diretoria: token simples via header/query. Ao encaixar no Connect vira o auth de lá. */
export function adminAuth(req: Request, res: Response, next: NextFunction) {
  const token = (req.header('x-admin-token') ?? req.query.token) as string | undefined
  if (!process.env.ADMIN_TOKEN || token !== process.env.ADMIN_TOKEN) {
    res.status(401).json({ error: 'unauthorized' })
    return
  }
  next()
}
