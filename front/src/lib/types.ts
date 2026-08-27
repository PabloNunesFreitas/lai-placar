export type MetricKind = 'VALUE' | 'COUNT'

export type SellerRow = {
  id: string; name: string; avatarUrl: string | null; groupId: string | null; hasMusic: boolean
  total: number; today: number; count: number; lastAt: string | null
  goal: number | null; pct: number | null; goalHit: boolean; rank: number
}
export type GroupRow = {
  id: string; name: string; color: string; members: number
  total: number; today: number; count: number; goal: number | null; pct: number | null; goalHit: boolean
  top: SellerRow[]; rank: number
}
export type Board = {
  campaign: {
    id: string; name: string; metricKind: MetricKind; metricLabel: string; unit: string
    startAt: string; endAt: string; celebrationSeconds: number; refreshSeconds: number
    period: { kind: 'CUSTOM' | 'MONTHLY' | 'WEEKLY'; label: string; from: string; to: string; startDay: number }
    goalTotal: number | null; pct: number | null; msLeft: number; started: boolean; ended: boolean
  }
  totals: { total: number; today: number; todayEvents: number; todaySellers: number; top3: number; goalsHit: number }
  groups: GroupRow[]
  sellers: SellerRow[]
  recent: { id: string; sellerId: string; value: number; label: string | null; occurredAt: string }[]
}
export type SalePayload = {
  id: string; campaignId: string; value: number; label: string | null; occurredAt: string
  seller: { id: string; name: string; avatarUrl: string | null; youtubeUrl: string | null; youtubeStartSec: number; rank: number | null; total: number; goal: number | null; pct: number | null }
  group: { id: string; name: string; color: string; rank: number | null; pct: number | null } | null
  celebrationSeconds: number
}

export type Campaign = {
  id: string; name: string; metricKind: MetricKind; metricLabel: string; unit: string; goalTotal: string | null
  startAt: string; endAt: string; periodKind: 'CUSTOM' | 'MONTHLY' | 'WEEKLY'; periodStartDay: number; celebrationSeconds: number; refreshSeconds: number; webhookToken: string; active: boolean
  goals: { id: string; groupId: string | null; sellerId: string | null; value: string }[]
}
export type Group = { id: string; name: string; color: string; externalId: string | null; _count?: { sellers: number } }
export type Seller = { id: string; name: string; groupId: string | null; avatarUrl: string | null; youtubeUrl: string | null; youtubeStartSec: number; externalId: string | null; active: boolean }
