import 'dotenv/config'
import { prisma } from './prisma'

/** Dados de demonstração (espelho da tela de referência). */
async function main() {
  const company = (await prisma.company.findFirst()) ?? (await prisma.company.create({ data: { name: 'LAI Demo' } }))
  const a = await prisma.group.create({ data: { companyId: company.id, name: 'Comercial A', color: '#7c5cff' } })
  const b = await prisma.group.create({ data: { companyId: company.id, name: 'Comercial B', color: '#ff8a1f' } })
  const mk = (name: string, groupId: string, yt?: string) =>
    prisma.seller.create({ data: { companyId: company.id, name, groupId, youtubeUrl: yt, avatarUrl: `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(name)}` } })
  const [amanda, diogo, aroldo, leonardo, fabio, nasc] = await Promise.all([
    mk('Amanda', a.id, 'https://www.youtube.com/watch?v=btPJPFnesV4'),
    mk('Diogo', b.id, 'https://www.youtube.com/watch?v=04854XqcfCY'),
    mk('Aroldo', a.id), mk('Leonardo', a.id), mk('Fabio', b.id), mk('Nascimento', b.id),
  ])
  const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0)
  const end = new Date(start); end.setMonth(end.getMonth() + 1); end.setMilliseconds(-1)
  const c = await prisma.campaign.create({
    data: {
      companyId: company.id, name: 'Ranking do Mês', metricKind: 'VALUE', metricLabel: 'Vendas', unit: 'R$',
      goalTotal: 1_500_000, startAt: start, endAt: end,
      goals: { create: [
        { groupId: a.id, value: 500_000 }, { groupId: b.id, value: 400_000 },
        { sellerId: amanda.id, value: 250_000 }, { sellerId: diogo.id, value: 200_000 }, { sellerId: aroldo.id, value: 150_000 },
        { sellerId: leonardo.id, value: 150_000 }, { sellerId: fabio.id, value: 120_000 }, { sellerId: nasc.id, value: 80_000 },
      ] },
    },
  })
  const ev = (sellerId: string, value: number, daysAgo: number) =>
    prisma.saleEvent.create({ data: { campaignId: c.id, sellerId, value, occurredAt: new Date(Date.now() - daysAgo * 864e5) } })
  await Promise.all([
    ev(amanda.id, 120_000, 0), ev(amanda.id, 53_000, 3), ev(diogo.id, 87_000, 1), ev(diogo.id, 65_000, 5),
    ev(aroldo.id, 110_000, 2), ev(leonardo.id, 37_000, 0), ev(leonardo.id, 60_000, 4), ev(fabio.id, 40_000, 6), ev(nasc.id, 8_000, 2),
  ])
  console.log(`Seed ok. Campanha: ${c.id}\nTV: http://localhost:5180/tv/${c.id}\nWebhook: POST /api/webhook/${c.webhookToken}`)
}
main().finally(() => prisma.$disconnect())
