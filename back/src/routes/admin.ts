import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../prisma'
import { adminAuth } from '../auth'
import { registerEvent } from '../events'
import { notifyBoardChanged } from '../realtime'

export const adminRouter = Router()
adminRouter.use(adminAuth)

/** Empresa única no standalone (no Connect vira o companyId do usuário logado). */
async function companyId() {
  const c = (await prisma.company.findFirst()) ?? (await prisma.company.create({ data: { name: 'Minha Empresa' } }))
  return c.id
}

adminRouter.get('/me', (_req, res) => { res.json({ ok: true }) })

// ---------- Campanhas (a métrica que a diretoria define) ----------
const CampaignBody = z.object({
  name: z.string().min(1).max(80),
  metricKind: z.enum(['VALUE', 'COUNT']).default('VALUE'),
  metricLabel: z.string().min(1).max(40).default('Vendas'),
  unit: z.string().max(10).default('R$'),
  goalTotal: z.coerce.number().nonnegative().nullable().optional(),
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  periodKind: z.enum(['CUSTOM', 'MONTHLY', 'WEEKLY']).default('CUSTOM'),
  periodStartDay: z.coerce.number().int().min(0).max(28).default(1),
  celebrationSeconds: z.coerce.number().int().min(5).max(600).default(90),
  refreshSeconds: z.coerce.number().int().min(5).max(600).default(30),
  active: z.boolean().default(true),
})

adminRouter.get('/campaigns', async (_req, res) => {
  res.json(await prisma.campaign.findMany({ where: { companyId: await companyId() }, orderBy: { createdAt: 'desc' }, include: { goals: true } }))
})
adminRouter.post('/campaigns', async (req, res) => {
  const p = CampaignBody.safeParse(req.body)
  if (!p.success) { res.status(400).json({ error: p.error.flatten() }); return }
  if (p.data.endAt <= p.data.startAt) { res.status(400).json({ error: 'endAt deve ser depois de startAt' }); return }
  res.status(201).json(await prisma.campaign.create({ data: { ...p.data, companyId: await companyId() } }))
})
adminRouter.put('/campaigns/:id', async (req, res) => {
  const p = CampaignBody.partial().safeParse(req.body)
  if (!p.success) { res.status(400).json({ error: p.error.flatten() }); return }
  const c = await prisma.campaign.update({ where: { id: req.params.id }, data: p.data })
  notifyBoardChanged(c.id)
  res.json(c)
})
adminRouter.delete('/campaigns/:id', async (req, res) => {
  await prisma.campaign.delete({ where: { id: req.params.id } })
  res.json({ ok: true })
})

// Metas por campanha (grupo ou vendedor). value null = remove.
adminRouter.put('/campaigns/:id/goals', async (req, res) => {
  const p = z.object({ groupId: z.string().optional(), sellerId: z.string().optional(), value: z.coerce.number().nonnegative().nullable() }).safeParse(req.body)
  if (!p.success || (!p.data.groupId && !p.data.sellerId)) { res.status(400).json({ error: 'groupId ou sellerId + value' }); return }
  const campaignId = req.params.id
  const where = p.data.groupId ? { campaignId_groupId: { campaignId, groupId: p.data.groupId } } : { campaignId_sellerId: { campaignId, sellerId: p.data.sellerId! } }
  if (p.data.value == null) {
    await prisma.campaignGoal.deleteMany({ where: { campaignId, groupId: p.data.groupId, sellerId: p.data.sellerId } })
  } else {
    await prisma.campaignGoal.upsert({
      where,
      create: { campaignId, groupId: p.data.groupId, sellerId: p.data.sellerId, value: p.data.value },
      update: { value: p.data.value },
    })
  }
  notifyBoardChanged(campaignId)
  res.json({ ok: true })
})

// ---------- Grupos ----------
const GroupBody = z.object({ name: z.string().min(1).max(60), color: z.string().max(20).default('#7c5cff'), externalId: z.string().max(100).nullable().optional() })
adminRouter.get('/groups', async (_req, res) => {
  res.json(await prisma.group.findMany({ where: { companyId: await companyId() }, orderBy: { name: 'asc' }, include: { _count: { select: { sellers: true } } } }))
})
adminRouter.post('/groups', async (req, res) => {
  const p = GroupBody.safeParse(req.body)
  if (!p.success) { res.status(400).json({ error: p.error.flatten() }); return }
  res.status(201).json(await prisma.group.create({ data: { ...p.data, companyId: await companyId() } }))
  await broadcastAll()
})
adminRouter.put('/groups/:id', async (req, res) => {
  const p = GroupBody.partial().safeParse(req.body)
  if (!p.success) { res.status(400).json({ error: p.error.flatten() }); return }
  res.json(await prisma.group.update({ where: { id: req.params.id }, data: p.data }))
  await broadcastAll()
})
adminRouter.delete('/groups/:id', async (req, res) => {
  await prisma.group.delete({ where: { id: req.params.id } })
  res.json({ ok: true })
  await broadcastAll()
})

// ---------- Vendedores ----------
const SellerBody = z.object({
  name: z.string().min(1).max(60),
  groupId: z.string().nullable().optional(),
  avatarUrl: z.string().max(500).refine((v) => /^(https?:\/\/|\/uploads\/)/.test(v), 'URL inválida').nullable().optional().or(z.literal('').transform(() => null)),
  youtubeUrl: z.string().max(500).nullable().optional().or(z.literal('').transform(() => null)),
  youtubeStartSec: z.coerce.number().int().min(0).default(0),
  externalId: z.string().max(100).nullable().optional(),
  active: z.boolean().default(true),
})
adminRouter.get('/sellers', async (_req, res) => {
  res.json(await prisma.seller.findMany({ where: { companyId: await companyId() }, orderBy: { name: 'asc' } }))
})
adminRouter.post('/sellers', async (req, res) => {
  const p = SellerBody.safeParse(req.body)
  if (!p.success) { res.status(400).json({ error: p.error.flatten() }); return }
  res.status(201).json(await prisma.seller.create({ data: { ...p.data, companyId: await companyId() } }))
  await broadcastAll()
})
adminRouter.put('/sellers/:id', async (req, res) => {
  const p = SellerBody.partial().safeParse(req.body)
  if (!p.success) { res.status(400).json({ error: p.error.flatten() }); return }
  res.json(await prisma.seller.update({ where: { id: req.params.id }, data: p.data }))
  await broadcastAll()
})
adminRouter.delete('/sellers/:id', async (req, res) => {
  await prisma.seller.delete({ where: { id: req.params.id } })
  res.json({ ok: true })
  await broadcastAll()
})

// ---------- Lançar evento (venda) ----------
adminRouter.post('/campaigns/:id/events', async (req, res) => {
  const p = z.object({ sellerId: z.string(), value: z.coerce.number().nonnegative(), label: z.string().max(200).optional(), youtubeUrl: z.string().max(500).nullable().optional(), youtubeStartSec: z.coerce.number().int().min(0).nullable().optional(), occurredAt: z.coerce.date().optional() }).safeParse(req.body)
  if (!p.success) { res.status(400).json({ error: p.error.flatten() }); return }
  res.status(201).json(await registerEvent({ campaignId: req.params.id, source: 'MANUAL', ...p.data }))
})
adminRouter.get('/campaigns/:id/events', async (req, res) => {
  res.json(await prisma.saleEvent.findMany({ where: { campaignId: req.params.id }, orderBy: { occurredAt: 'desc' }, take: 200, include: { seller: { select: { name: true } } } }))
})
adminRouter.delete('/events/:id', async (req, res) => {
  const e = await prisma.saleEvent.delete({ where: { id: req.params.id } })
  notifyBoardChanged(e.campaignId)
  res.json({ ok: true })
})

async function broadcastAll() {
  const cs = await prisma.campaign.findMany({ where: { active: true }, select: { id: true } })
  cs.forEach((c) => notifyBoardChanged(c.id))
}
