import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../prisma'
import { registerEvent } from '../events'

export const webhookRouter = Router()

const Body = z.object({
  sellerId: z.string().optional(),
  sellerExternalId: z.string().optional(),
  sellerName: z.string().optional(),
  value: z.coerce.number().nonnegative().default(1),
  label: z.string().max(200).optional(),
  youtubeUrl: z.string().max(500).optional(),
  youtubeStartSec: z.coerce.number().int().min(0).optional(),
  externalId: z.string().max(200).optional(),
  occurredAt: z.coerce.date().optional(),
})

/**
 * POST /api/webhook/:token  — ponto de encaixe do Connect (ou qualquer sistema).
 * Identifica o vendedor por id, externalId (User.id do Connect) ou nome.
 * `externalId` do evento = idempotência (mesmo dealId não conta duas vezes).
 */
webhookRouter.post('/:token', async (req, res) => {
  const campaign = await prisma.campaign.findUnique({ where: { webhookToken: req.params.token } })
  if (!campaign || !campaign.active) { res.status(404).json({ error: 'campaign not found' }); return }
  const parsed = Body.safeParse(req.body)
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return }
  const b = parsed.data

  const seller = await prisma.seller.findFirst({
    where: {
      companyId: campaign.companyId,
      active: true,
      OR: [
        ...(b.sellerId ? [{ id: b.sellerId }] : []),
        ...(b.sellerExternalId ? [{ externalId: b.sellerExternalId }] : []),
        ...(b.sellerName ? [{ name: { equals: b.sellerName, mode: 'insensitive' as const } }] : []),
      ],
    },
  })
  if (!seller) { res.status(404).json({ error: 'seller not found' }); return }

  const result = await registerEvent({
    campaignId: campaign.id,
    sellerId: seller.id,
    value: b.value,
    label: b.label,
    youtubeUrl: b.youtubeUrl,
    youtubeStartSec: b.youtubeStartSec,
    externalId: b.externalId,
    occurredAt: b.occurredAt,
    source: 'WEBHOOK',
  })
  res.status(result.duplicate ? 200 : 201).json(result)
})
