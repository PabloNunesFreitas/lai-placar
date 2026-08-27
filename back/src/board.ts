import { prisma } from './prisma'
import { resolveWindow } from './period'

const num = (d: { toString(): string } | null | undefined) => (d == null ? null : Number(d.toString()))
const pct = (total: number, goal: number | null) => (goal && goal > 0 ? Math.round((total / goal) * 100) : null)

/**
 * Monta o placar de uma campanha: ranking de grupos (aba maior), ranking de
 * vendedores (aba menor), totais do header e tempo limite. Tudo derivado dos
 * SaleEvent dentro da janela da campanha — nada é acumulado em coluna.
 */
export async function buildBoard(campaignId: string) {
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, include: { goals: true } })
  if (!campaign) return null

  const now0 = new Date()
  const win = resolveWindow(campaign, now0)
  const [groups, sellers, events] = await Promise.all([
    prisma.group.findMany({ where: { companyId: campaign.companyId }, orderBy: { name: 'asc' } }),
    prisma.seller.findMany({ where: { companyId: campaign.companyId, active: true }, orderBy: { name: 'asc' } }),
    prisma.saleEvent.findMany({
      where: { campaignId, occurredAt: { gte: win.from, lte: win.to } },
      orderBy: { occurredAt: 'desc' },
    }),
  ])

  const isCount = campaign.metricKind === 'COUNT'
  const weight = (v: { toString(): string }) => (isCount ? 1 : Number(v.toString()))

  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)

  const bySeller = new Map<string, { total: number; today: number; count: number; last: Date | null }>()
  for (const e of events) {
    const cur = bySeller.get(e.sellerId) ?? { total: 0, today: 0, count: 0, last: null }
    const w = weight(e.value)
    cur.total += w
    cur.count += 1
    if (e.occurredAt >= startOfToday) cur.today += w
    if (!cur.last || e.occurredAt > cur.last) cur.last = e.occurredAt
    bySeller.set(e.sellerId, cur)
  }

  const goalOf = (key: 'groupId' | 'sellerId', id: string) => num(campaign.goals.find((g) => g[key] === id)?.value)

  const sellerRows = sellers
    .map((s) => {
      const agg = bySeller.get(s.id) ?? { total: 0, today: 0, count: 0, last: null }
      const goal = goalOf('sellerId', s.id)
      return {
        id: s.id,
        name: s.name,
        avatarUrl: s.avatarUrl,
        groupId: s.groupId,
        hasMusic: !!s.youtubeUrl,
        total: agg.total,
        today: agg.today,
        count: agg.count,
        lastAt: agg.last,
        goal,
        pct: pct(agg.total, goal),
        goalHit: goal != null && agg.total >= goal,
      }
    })
    .sort((a, b) => b.total - a.total || (b.lastAt?.getTime() ?? 0) - (a.lastAt?.getTime() ?? 0))
    .map((s, i) => ({ ...s, rank: i + 1 }))

  const groupRows = groups
    .map((g) => {
      const members = sellerRows.filter((s) => s.groupId === g.id)
      const total = members.reduce((a, s) => a + s.total, 0)
      const today = members.reduce((a, s) => a + s.today, 0)
      const goal = goalOf('groupId', g.id)
      return {
        id: g.id,
        name: g.name,
        color: g.color,
        members: members.length,
        total,
        today,
        count: members.reduce((a, s) => a + s.count, 0),
        goal,
        pct: pct(total, goal),
        goalHit: goal != null && total >= goal,
        top: members.slice(0, 3),
      }
    })
    .sort((a, b) => b.total - a.total)
    .map((g, i) => ({ ...g, rank: i + 1 }))

  const total = sellerRows.reduce((a, s) => a + s.total, 0)
  const goalTotal = num(campaign.goalTotal)
  const now = Date.now()

  return {
    campaign: {
      id: campaign.id,
      name: campaign.name,
      metricKind: campaign.metricKind,
      metricLabel: campaign.metricLabel,
      unit: campaign.unit,
      startAt: campaign.startAt,
      endAt: campaign.endAt,
      celebrationSeconds: campaign.celebrationSeconds,
      refreshSeconds: campaign.refreshSeconds,
      goalTotal,
      pct: pct(total, goalTotal),
      period: { kind: win.kind, label: win.label, from: win.from, to: win.to, startDay: campaign.periodStartDay },
      msLeft: Math.max(0, win.to.getTime() - now),
      started: campaign.startAt.getTime() <= now,
      ended: campaign.endAt.getTime() < now,
    },
    totals: {
      total,
      today: sellerRows.reduce((a, s) => a + s.today, 0),
      todayEvents: events.filter((e) => e.occurredAt >= startOfToday).length,
      todaySellers: new Set(events.filter((e) => e.occurredAt >= startOfToday).map((e) => e.sellerId)).size,
      top3: sellerRows.slice(0, 3).reduce((a, s) => a + s.total, 0),
      goalsHit: sellerRows.filter((s) => s.goalHit).length + groupRows.filter((g) => g.goalHit).length,
    },
    groups: groupRows,
    sellers: sellerRows,
    recent: events.slice(0, 10).map((e) => ({
      id: e.id,
      sellerId: e.sellerId,
      value: Number(e.value.toString()),
      label: e.label,
      occurredAt: e.occurredAt,
    })),
  }
}

/** Payload do momento da venda (card da TV). */
export async function buildSalePayload(eventId: string) {
  const e = await prisma.saleEvent.findUnique({ where: { id: eventId }, include: { seller: { include: { group: true } } } })
  if (!e) return null
  const board = await buildBoard(e.campaignId)
  const row = board?.sellers.find((s) => s.id === e.sellerId)
  const grp = board?.groups.find((g) => g.id === e.seller.groupId)
  return {
    id: e.id,
    campaignId: e.campaignId,
    value: Number(e.value.toString()),
    label: e.label,
    occurredAt: e.occurredAt,
    seller: {
      id: e.seller.id,
      name: e.seller.name,
      avatarUrl: e.seller.avatarUrl,
      youtubeUrl: e.youtubeUrl ?? e.seller.youtubeUrl,
      youtubeStartSec: e.youtubeUrl ? (e.youtubeStartSec ?? 0) : e.seller.youtubeStartSec,
      rank: row?.rank ?? null,
      total: row?.total ?? 0,
      goal: row?.goal ?? null,
      pct: row?.pct ?? null,
    },
    group: e.seller.group
      ? { id: e.seller.group.id, name: e.seller.group.name, color: e.seller.group.color, rank: grp?.rank ?? null, pct: grp?.pct ?? null }
      : null,
    celebrationSeconds: board?.campaign.celebrationSeconds ?? 90,
  }
}
