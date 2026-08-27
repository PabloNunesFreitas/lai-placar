import { prisma } from './prisma'
import { buildSalePayload } from './board'
import { notifyBoardChanged, notifySale } from './realtime'

type Input = {
  campaignId: string
  sellerId: string
  value: number
  label?: string
  externalId?: string
  occurredAt?: Date
  source: 'MANUAL' | 'WEBHOOK' | 'CONNECT'
}

/** Única porta de entrada de evento: grava, avisa o placar e dispara o momento. */
export async function registerEvent(input: Input) {
  if (input.externalId) {
    const dup = await prisma.saleEvent.findUnique({ where: { externalId: input.externalId } })
    if (dup) return { duplicate: true, id: dup.id }
  }
  const e = await prisma.saleEvent.create({
    data: {
      campaignId: input.campaignId,
      sellerId: input.sellerId,
      value: input.value,
      label: input.label,
      externalId: input.externalId,
      occurredAt: input.occurredAt ?? new Date(),
      source: input.source,
    },
  })
  notifyBoardChanged(input.campaignId)
  const payload = await buildSalePayload(e.id)
  if (payload) notifySale(input.campaignId, payload)
  return { duplicate: false, id: e.id }
}
