import { Router } from 'express'
import { buildBoard, buildSalePayload } from '../board'
import { prisma } from '../prisma'

export const tvRouter = Router()

tvRouter.get('/campaigns', async (_req, res) => {
  const rows = await prisma.campaign.findMany({ where: { active: true }, orderBy: { createdAt: 'desc' }, select: { id: true, name: true, endAt: true } })
  res.json(rows)
})

tvRouter.get('/:campaignId/board', async (req, res) => {
  const board = await buildBoard(req.params.campaignId)
  if (!board) { res.status(404).json({ error: 'campaign not found' }); return }
  res.json(board)
})

/** Última venda (pra TV que abriu depois do evento poder mostrar/testar). */
tvRouter.get('/:campaignId/last-sale', async (req, res) => {
  const e = await prisma.saleEvent.findFirst({ where: { campaignId: req.params.campaignId }, orderBy: { occurredAt: 'desc' } })
  res.json(e ? await buildSalePayload(e.id) : null)
})
