/**
 * Janela do ranking. Quem define é a diretoria (Campaign.periodKind):
 * - CUSTOM: de startAt a endAt (uma vez só).
 * - MONTHLY: renova todo mês; começa no dia `periodStartDay` e vai até a véspera do próximo.
 * - WEEKLY: renova toda semana; começa no dia da semana `periodStartDay` (0=dom).
 * A janela nunca passa de startAt/endAt da campanha (limite global).
 */
export type PeriodKind = 'CUSTOM' | 'MONTHLY' | 'WEEKLY'

export function resolveWindow(c: { periodKind: PeriodKind; periodStartDay: number; startAt: Date; endAt: Date }, now = new Date()) {
  let from = c.startAt, to = c.endAt
  if (c.periodKind === 'MONTHLY') {
    const day = Math.min(Math.max(1, c.periodStartDay), 28)
    from = new Date(now.getFullYear(), now.getMonth(), day, 0, 0, 0, 0)
    if (from > now) from = new Date(now.getFullYear(), now.getMonth() - 1, day)
    to = new Date(from.getFullYear(), from.getMonth() + 1, day, 0, 0, 0, -1)
  } else if (c.periodKind === 'WEEKLY') {
    const wd = ((c.periodStartDay % 7) + 7) % 7
    from = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
    from.setDate(from.getDate() - ((from.getDay() - wd + 7) % 7))
    to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7, 0, 0, 0, -1)
  }
  if (from < c.startAt) from = c.startAt
  if (to > c.endAt) to = c.endAt
  const label = c.periodKind === 'MONTHLY' ? 'Mensal' : c.periodKind === 'WEEKLY' ? 'Semanal' : 'Período'
  return { kind: c.periodKind, from, to, label }
}
