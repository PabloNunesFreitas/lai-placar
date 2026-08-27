import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Trophy, ThumbsUp, Music } from 'lucide-react'
import type { SalePayload, MetricKind } from '@/lib/types'
import { fmtValue } from '@/lib/format'

type Props = { sale: SalePayload; unit: string; kind: MetricKind; seconds: number; musicOn: boolean; onDone: () => void }

/** Momento da venda: card central + barra de tempo da celebração. */
export function Celebration({ sale, unit, kind, seconds, musicOn, onDone }: Props) {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    setLeft(seconds)
    const t = window.setInterval(() => setLeft((l) => l - 1), 1000)
    const end = window.setTimeout(onDone, seconds * 1000)
    return () => { window.clearInterval(t); window.clearTimeout(end) }
  }, [sale.id, seconds, onDone])

  const ordinal = sale.seller.rank ? `${sale.seller.rank}º Lugar` : 'Nova venda'
  return (
    <motion.div className="absolute inset-0 z-40 flex flex-col items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}
      style={{ background: 'radial-gradient(900px 500px at 50% 45%, rgba(34,230,200,0.10), rgba(0,0,0,0.78) 70%)' }}>
      {musicOn && sale.seller.youtubeUrl && (
        <motion.div initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="absolute top-[6vw] right-10 panel px-5 py-3 text-[1.35vw] flex items-center gap-3">
          <Music className="text-[var(--neon)]" /> Música do vendedor toca!
        </motion.div>
      )}
      <motion.div initial={{ scale: 0.7, opacity: 0, y: 40 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 18 }}
        className="panel flex items-center gap-[3vw] px-[3.5vw] py-[2.5vw] w-[62vw] relative" style={{ boxShadow: '0 0 80px rgba(245,180,0,0.18), 0 0 0 1px rgba(245,180,0,0.25)' }}>
        <div className="flex flex-col items-center gap-3">
          <div className="rounded-full p-[3px]" style={{ background: 'conic-gradient(var(--gold), #fff2b0, var(--gold))', boxShadow: '0 0 40px rgba(245,180,0,0.55)' }}>
            <Avatar name={sale.seller.name} url={sale.seller.avatarUrl} size="11vw" />
          </div>
          <div className="chip text-[1.3vw] font-semibold">{ordinal}</div>
        </div>
        <div className="flex-1 text-center">
          <div className="text-[3.2vw] font-bold leading-none">{sale.seller.name}</div>
          <div className="text-[1.15vw] tracking-[0.3em] uppercase text-white/60 mt-2">{sale.label ?? 'Nova venda'}{sale.group ? ` · ${sale.group.name}` : ''}</div>
          <div className="text-[3.6vw] font-extrabold leading-none mt-3 num whitespace-nowrap" style={{ color: 'var(--green)', textShadow: '0 0 30px rgba(61,220,132,0.5)' }}>
            {fmtValue(sale.value, unit, kind)}
          </div>
          <div className="mt-3 text-[1.5vw] font-semibold" style={{ color: '#2fd3ff' }}>
            {sale.seller.pct != null ? `${sale.seller.pct}% DA META` : 'SEM META DEFINIDA'}
            {sale.group?.pct != null && <span className="text-white/60 font-normal"> · {sale.group.name} em {sale.group.pct}%</span>}
          </div>
          <div className="inline-flex items-center gap-2 mt-4 px-6 py-2 rounded-full text-[1.2vw] font-bold" style={{ background: 'linear-gradient(90deg,#ff8a1f,#ffb347)', color: '#1a0e00' }}>
            <ThumbsUp size="1.3vw" /> Parabéns!
          </div>
        </div>
        <Trophy className="glow-gold" style={{ width: '9vw', height: '9vw', color: 'var(--gold)' }} strokeWidth={1.6} />
      </motion.div>
      <div className="mt-8 w-[36vw]">
        <div className="h-[0.6vw] rounded-full bg-white/10 overflow-hidden">
          <div className="h-full rounded-full transition-[width] duration-1000 ease-linear" style={{ width: `${Math.max(0, (left / seconds) * 100)}%`, background: 'linear-gradient(90deg,#ff8a1f,var(--gold))' }} />
        </div>
        <div className="text-center text-white/60 text-[1vw] mt-2">Ranking volta em {Math.max(0, left)}s</div>
      </div>
    </motion.div>
  )
}

export function Avatar({ name, url, size }: { name: string; url: string | null; size: string }) {
  const initials = name.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase()
  return url ? (
    <img src={url} alt={name} className="rounded-full object-cover bg-white/10" style={{ width: size, height: size }} />
  ) : (
    <div className="rounded-full flex items-center justify-center font-bold bg-white/10" style={{ width: size, height: size, fontSize: `calc(${size} * 0.38)` }}>{initials}</div>
  )
}
