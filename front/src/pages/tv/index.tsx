import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { io, type Socket } from 'socket.io-client'
import { AnimatePresence, motion } from 'framer-motion'
import { Trophy, Medal, Award, Target, Users, Volume2, VolumeX, Hourglass, Maximize, Music, CheckCircle2 } from 'lucide-react'
import type { Board, GroupRow, SalePayload, SellerRow } from '@/lib/types'
import { API_BASE } from '@/lib/api'
import { fmtCountdown, fmtValue, parseYouTubeId } from '@/lib/format'
import { Celebration, Avatar } from './celebration'
import { Waves } from './waves'
import { playCelebration, stopCelebration, unlockAudio } from './youtube'

const YT_ID = 'yt-celebration'

export default function TvPage() {
  const { campaignId = '' } = useParams()
  const [board, setBoard] = useState<Board | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [sound, setSound] = useState(false)
  const [queue, setQueue] = useState<SalePayload[]>([])
  const [current, setCurrent] = useState<SalePayload | null>(null)
  const [now, setNow] = useState(Date.now())
  const seen = useRef(new Set<string>())

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/tv/${campaignId}/board`)
      if (!res.ok) throw new Error(`${res.status}`)
      setBoard(await res.json()); setErr(null)
    } catch (e) { setErr(String(e)) }
  }, [campaignId])

  // Carga inicial + polling de segurança + socket (fonte principal)
  useEffect(() => { load() }, [load])
  useEffect(() => {
    const ms = (board?.campaign.refreshSeconds ?? 30) * 1000
    const t = window.setInterval(load, ms)
    return () => window.clearInterval(t)
  }, [load, board?.campaign.refreshSeconds])
  useEffect(() => {
    const s: Socket = io(API_BASE || '/', { transports: ['websocket', 'polling'] })
    s.on('connect', () => s.emit('join', campaignId))
    s.on('board:changed', load)
    s.on('sale:new', (p: SalePayload) => {
      if (seen.current.has(p.id)) return
      seen.current.add(p.id)
      setQueue((q) => [...q, p])
    })
    return () => { s.disconnect() }
  }, [campaignId, load])
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])

  // Fila de celebrações: uma por vez
  useEffect(() => {
    if (current || queue.length === 0) return
    const [next, ...rest] = queue
    setQueue(rest); setCurrent(next)
    const vid = parseYouTubeId(next.seller.youtubeUrl)
    if (sound && vid) playCelebration(YT_ID, vid, next.seller.youtubeStartSec, next.celebrationSeconds)
  }, [queue, current, sound])
  const finish = useCallback(() => { stopCelebration(); setCurrent(null) }, [])

  const toggleSound = async () => {
    if (!sound) await unlockAudio(YT_ID)
    setSound((v) => !v)
  }
  const fullscreen = () => document.documentElement.requestFullscreen?.().catch(() => {})

  const c = board?.campaign
  const msLeft = useMemo(() => (c ? Math.max(0, new Date(c.period.to).getTime() - now) : 0), [c, now])
  const unit = c?.unit ?? 'R$'
  const kind = c?.metricKind ?? 'VALUE'
  const fv = (v: number) => fmtValue(v, unit, kind)

  if (err && !board) return <Center>Campanha não encontrada ({err})</Center>
  if (!board || !c) return <Center>Carregando placar…</Center>

  return (
    <div className="tv-bg relative h-full w-full overflow-hidden select-none">
      <Waves />
      <div id={YT_ID} className="absolute -left-[9999px] top-0" />

      {/* Header */}
      <header className="relative z-50 flex items-center gap-[1vw] px-[1.5vw] pt-[1vw]">
        <div className="flex items-center gap-2 mr-[0.5vw]">
          <div className="w-[2.4vw] h-[2.4vw] rounded-lg flex items-center justify-center font-black text-[1.2vw]" style={{ background: 'var(--violet)' }}>L</div>
          <div className="font-semibold text-[1.2vw]">LAI Placar</div>
        </div>
        <Stat label={`Total · ${c.metricLabel}`} value={fv(board.totals.total)} color="var(--violet)" />
        <Stat label="Top 3" value={fv(board.totals.top3)} color="var(--gold)" icon={<Trophy size="0.9vw" />} />
        <Stat label="Hoje" value={`${board.totals.todaySellers} vend. · ${board.totals.todayEvents} ${c.metricLabel.toLowerCase()}`} color="var(--green)" />
        <Stat label="Metas batidas" value={`${board.totals.goalsHit} 🎯`} color="#c48cff" icon={<Target size="0.9vw" />} />
        <Stat label="Meta geral" value={c.goalTotal != null ? `${c.pct ?? 0}% de ${fv(c.goalTotal)}` : 'sem meta'} color="#2fd3ff" />
        <Stat label="Tempo limite" value={fmtCountdown(msLeft)} color={msLeft < 864e5 ? 'var(--orange)' : '#ffd166'} icon={<Hourglass size="0.9vw" />} />
        <div className="ml-auto text-right leading-tight">
          <div className="text-[1.5vw] font-mono num">{new Date(now).toLocaleTimeString('pt-BR')}</div>
          <div className="text-[0.8vw] text-white/60 capitalize">{new Date(now).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        </div>
        <button onClick={toggleSound} className="chip flex items-center gap-2 text-[0.9vw] cursor-pointer">{sound ? <Volume2 size="1vw" /> : <VolumeX size="1vw" />} {sound ? 'Som' : 'Ativar som'}</button>
        <button onClick={fullscreen} className="chip cursor-pointer"><Maximize size="1vw" /></button>
        <div className="chip flex items-center gap-2 text-[0.9vw]" style={{ borderColor: 'rgba(61,220,132,0.4)', color: 'var(--green)' }}><span className="live-dot w-2 h-2 rounded-full bg-current" /> AO VIVO</div>
      </header>

      <div className="relative z-10 text-center mt-[0.8vw]">
        <div className="text-[1.6vw] font-bold tracking-wide">🏆 {c.name.toUpperCase()} 🏆</div>
        <div className="text-[0.85vw] text-white/55">{c.metricLabel} · {c.period.label}: {fmtDay(c.period.from)} a {fmtDay(c.period.to)}{c.period.kind !== 'CUSTOM' && ` · renova ${c.period.kind === 'MONTHLY' ? `todo dia ${c.period.startDay}` : 'toda semana'}`}</div>
      </div>

      {/* Corpo: aba maior = grupos, aba menor = vendedores */}
      <main className="relative z-10 grid gap-[1.2vw] px-[1.5vw] mt-[1vw]" style={{ gridTemplateColumns: '2fr 1fr', height: 'calc(100% - 9.5vw)' }}>
        <section className="panel p-[1.2vw] overflow-hidden flex flex-col">
          <div className="flex items-center gap-2 text-[1.1vw] font-semibold mb-[0.8vw]"><Users size="1.1vw" className="text-[var(--violet)]" /> Ranking por Grupos <span className="text-white/45 text-[0.8vw] font-normal ml-2">quem coloca a métrica é a diretoria</span></div>
          <div className="grid gap-[1vw] overflow-auto" style={{ gridTemplateColumns: board.groups.length >= 2 ? '1fr 1fr' : '1fr' }}>
            {board.groups.map((g) => <GroupCard key={g.id} g={g} fv={fv} />)}
            {board.groups.length === 0 && <div className="text-white/50 text-[1vw]">Nenhum grupo cadastrado.</div>}
          </div>
        </section>
        <section className="panel p-[1.2vw] overflow-hidden flex flex-col">
          <div className="flex items-center gap-2 text-[1.1vw] font-semibold mb-[0.3vw]"><Trophy size="1.1vw" className="text-[var(--gold)]" /> Ranking de Vendedores</div>
          <div className="flex items-center justify-between text-[0.75vw] text-white/55 mb-[0.7vw] px-1">
            <span className="flex items-center gap-1"><Hourglass size="0.75vw" /> {c.period.label} · {fmtDay(c.period.from)} a {fmtDay(c.period.to)}</span>
            <span className="font-semibold num" style={{ color: msLeft < 864e5 ? 'var(--orange)' : '#ffd166' }}>faltam {fmtCountdown(msLeft)}</span>
          </div>
          <div className="flex flex-col gap-[0.5vw] overflow-auto">
            {board.sellers.map((s) => <SellerRowView key={s.id} s={s} fv={fv} groupColor={board.groups.find((g) => g.id === s.groupId)?.color} />)}
          </div>
        </section>
      </main>

      <AnimatePresence>
        {current && <Celebration key={current.id} sale={current} unit={unit} kind={kind} seconds={current.celebrationSeconds} musicOn={sound} onDone={finish} />}
      </AnimatePresence>
    </div>
  )
}

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

function Center({ children }: { children: React.ReactNode }) {
  return <div className="tv-bg h-full flex items-center justify-center text-[1.5vw] text-white/70">{children}</div>
}

function Stat({ label, value, color, icon }: { label: string; value: string; color: string; icon?: React.ReactNode }) {
  return (
    <div className="chip whitespace-nowrap" style={{ borderColor: `${color}55`, background: `${color}12` }}>
      <div className="text-[0.65vw] uppercase tracking-wider text-white/60 flex items-center gap-1" style={{ color }}>{icon}{label}</div>
      <div className="text-[1.05vw] font-bold num" style={{ color }}>{value}</div>
    </div>
  )
}

function RankBadge({ rank }: { rank: number }) {
  const Icon = rank === 1 ? Trophy : rank === 2 ? Medal : rank === 3 ? Award : null
  const color = rank === 1 ? 'var(--gold)' : rank === 2 ? '#c9d1d9' : rank === 3 ? '#d08a4b' : 'rgba(255,255,255,0.4)'
  return <div className="flex items-center gap-1 w-[3vw] text-[0.95vw] font-bold" style={{ color }}>{Icon && <Icon size="1vw" />}{rank}º</div>
}

function Bar({ pct, color }: { pct: number | null; color: string }) {
  return (
    <div className="h-[0.45vw] rounded-full bg-white/10 overflow-hidden">
      <motion.div className="h-full rounded-full" animate={{ width: `${Math.min(100, pct ?? 0)}%` }} style={{ background: `linear-gradient(90deg, ${color}, var(--gold))` }} />
    </div>
  )
}

function GroupCard({ g, fv }: { g: GroupRow; fv: (v: number) => string }) {
  return (
    <motion.div layout className="rounded-2xl p-[1vw] border" style={{ borderColor: g.rank === 1 ? 'rgba(245,180,0,0.45)' : 'var(--line)', background: g.rank === 1 ? 'linear-gradient(135deg, rgba(245,180,0,0.10), rgba(0,0,0,0))' : 'rgba(255,255,255,0.02)' }}>
      <div className="flex items-center gap-2">
        <RankBadge rank={g.rank} />
        <span className="w-[0.8vw] h-[0.8vw] rounded-full" style={{ background: g.color }} />
        <span className="text-[1.15vw] font-bold">{g.name}</span>
        {g.goalHit && <CheckCircle2 size="1vw" className="text-[var(--green)]" />}
        <span className="ml-auto text-[0.8vw] text-white/50 flex items-center gap-1"><Users size="0.8vw" /> {g.members}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-[0.6vw] text-center">
        <div><div className="text-[0.65vw] uppercase text-white/50">Total</div><div className="text-[1.05vw] font-bold num whitespace-nowrap" style={{ color: 'var(--violet)' }}>{fv(g.total)}</div></div>
        <div><div className="text-[0.65vw] uppercase text-white/50">Hoje</div><div className="text-[1.05vw] font-bold num whitespace-nowrap" style={{ color: 'var(--gold)' }}>{fv(g.today)}</div></div>
        <div><div className="text-[0.65vw] uppercase text-white/50">Meta</div><div className="text-[1.2vw] font-bold num" style={{ color: g.goalHit ? 'var(--green)' : '#2fd3ff' }}>{g.goal != null ? `${g.pct}%` : '—'}</div>{g.goal != null && <div className="text-[0.65vw] text-white/40 num">de {fv(g.goal)}</div>}</div>
      </div>
      <div className="mt-[0.6vw]"><Bar pct={g.pct} color={g.color} /></div>
      <div className="flex flex-col gap-[0.35vw] mt-[0.7vw]">
        {g.top.map((s, i) => (
          <div key={s.id} className="flex items-center gap-2 rounded-lg px-2 py-[0.3vw] bg-white/[0.03] text-[0.85vw]">
            <span className="w-[1.2vw] text-white/50">{i + 1}º</span>
            <Avatar name={s.name} url={s.avatarUrl} size="1.6vw" />
            <span className="font-medium">{s.name}</span>
            {s.goalHit && <CheckCircle2 size="0.8vw" className="text-[var(--green)]" />}
            <span className="ml-auto font-semibold num" style={{ color: 'var(--violet)' }}>{fv(s.total)}</span>
          </div>
        ))}
      </div>
    </motion.div>
  )
}

function SellerRowView({ s, fv, groupColor }: { s: SellerRow; fv: (v: number) => string; groupColor?: string }) {
  return (
    <motion.div layout className="flex items-center gap-2 rounded-xl px-[0.7vw] py-[0.45vw] border" style={{ borderColor: s.rank <= 3 ? 'rgba(245,180,0,0.25)' : 'var(--line)', background: s.rank === 1 ? 'rgba(245,180,0,0.08)' : 'rgba(255,255,255,0.02)' }}>
      <RankBadge rank={s.rank} />
      <Avatar name={s.name} url={s.avatarUrl} size="2.2vw" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1 text-[0.95vw] font-semibold truncate">
          <span className="w-[0.55vw] h-[0.55vw] rounded-full shrink-0" style={{ background: groupColor ?? 'transparent' }} />
          {s.name}
          {s.goalHit && <CheckCircle2 size="0.85vw" className="text-[var(--green)]" />}
          {s.hasMusic && <Music size="0.75vw" className="text-white/35" />}
        </div>
        <div className="text-[0.65vw] text-white/45">{s.count} {s.count === 1 ? 'venda' : 'vendas'}{s.goal != null ? ` · ${s.pct}% da meta` : ''}</div>
        <div className="mt-[0.25vw] w-[8vw]"><Bar pct={s.pct} color={groupColor ?? 'var(--violet)'} /></div>
      </div>
      <div className="text-[1vw] font-bold num" style={{ color: 'var(--violet)' }}>{fv(s.total)}</div>
    </motion.div>
  )
}
