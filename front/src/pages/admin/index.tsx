import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, API_BASE, getToken, setToken } from '@/lib/api'
import type { Campaign, Group, Seller } from '@/lib/types'
import { parseYouTubeId } from '@/lib/format'

type Tab = 'campanha' | 'grupos' | 'vendedores' | 'lancar' | 'integracao'

export default function AdminPage() {
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [tab, setTab] = useState<Tab>('campanha')
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [groups, setGroups] = useState<Group[]>([])
  const [sellers, setSellers] = useState<Seller[]>([])
  const [selected, setSelected] = useState<string>('')
  const [msg, setMsg] = useState<string | null>(null)

  const reload = useCallback(async () => {
    const [c, g, s] = await Promise.all([api<Campaign[]>('/api/admin/campaigns'), api<Group[]>('/api/admin/groups'), api<Seller[]>('/api/admin/sellers')])
    setCampaigns(c); setGroups(g); setSellers(s)
    setSelected((cur) => cur || c[0]?.id || '')
  }, [])

  useEffect(() => {
    api('/api/admin/me').then(() => { setAuthed(true); reload() }).catch(() => setAuthed(false))
  }, [reload])

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(null), 2500) }
  const run = async (fn: () => Promise<unknown>, ok = 'Salvo') => {
    try { await fn(); await reload(); flash(ok) } catch (e) { flash(`Erro: ${(e as Error).message}`) }
  }

  if (authed === null) return <Shell><p className="text-white/60">Carregando…</p></Shell>
  if (!authed) return <Shell><Login onOk={() => { setAuthed(true); reload() }} /></Shell>

  const campaign = campaigns.find((c) => c.id === selected) ?? null
  const tabs: [Tab, string][] = [['campanha', 'Campanha & Métrica'], ['grupos', 'Grupos'], ['vendedores', 'Vendedores'], ['lancar', 'Lançar venda'], ['integracao', 'Integração']]

  return (
    <Shell>
      <div className="flex items-center gap-3 flex-wrap">
        <label className="text-sm text-white/60">Campanha ativa</label>
        <select className="inp w-auto" value={selected} onChange={(e) => setSelected(e.target.value)}>
          {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' (inativa)'}</option>)}
        </select>
        {campaign && <a className="btn-ghost" href={`/tv/${campaign.id}`} target="_blank" rel="noreferrer">📺 Abrir TV</a>}
        {msg && <span className="ml-auto text-sm px-3 py-1 rounded-lg bg-white/10">{msg}</span>}
      </div>
      <nav className="flex gap-1 mt-5 border-b border-white/10">
        {tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 text-sm rounded-t-lg cursor-pointer ${tab === k ? 'bg-white/10 text-white' : 'text-white/55 hover:text-white'}`}>{l}</button>)}
      </nav>
      <div className="mt-6">
        {tab === 'campanha' && <CampaignTab campaign={campaign} groups={groups} sellers={sellers} run={run} onCreated={setSelected} />}
        {tab === 'grupos' && <GroupsTab groups={groups} run={run} />}
        {tab === 'vendedores' && <SellersTab sellers={sellers} groups={groups} run={run} />}
        {tab === 'lancar' && campaign && <LaunchTab campaign={campaign} sellers={sellers} run={run} />}
        {tab === 'integracao' && campaign && <IntegrationTab campaign={campaign} sellers={sellers} />}
      </div>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full p-6 md:p-10 max-w-6xl mx-auto">
      <style>{`
        .inp{width:100%;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:8px 12px;color:#fff;font-size:14px}
        .inp:focus{outline:none;border-color:var(--violet)}
        .btn{background:var(--violet);color:#fff;border-radius:10px;padding:8px 16px;font-weight:600;font-size:14px;cursor:pointer}
        .btn-ghost{border:1px solid rgba(255,255,255,.15);border-radius:10px;padding:6px 12px;font-size:13px;cursor:pointer;color:#fff}
        .btn-danger{color:#ff7b7b;font-size:13px;cursor:pointer}
        .card{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:20px}
        label.f{display:block;font-size:12px;color:rgba(255,255,255,.55);margin-bottom:4px}
        select.inp option{color:#000}
      `}</style>
      <header className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center font-black" style={{ background: 'var(--violet)' }}>L</div>
        <div><div className="font-bold text-lg leading-tight">LAI Placar · Diretoria</div><div className="text-xs text-white/50">Quem coloca a métrica é a diretoria. A TV só mostra.</div></div>
      </header>
      {children}
    </div>
  )
}

function Login({ onOk }: { onOk: () => void }) {
  const [t, setT] = useState(getToken())
  const [err, setErr] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setToken(t)
    try { await api('/api/admin/me'); onOk() } catch { setErr('Senha inválida') }
  }
  return (
    <form onSubmit={submit} className="card max-w-sm">
      <label className="f">Senha da diretoria (ADMIN_TOKEN)</label>
      <input className="inp" type="password" value={t} onChange={(e) => setT(e.target.value)} />
      {err && <p className="text-red-400 text-sm mt-2">{err}</p>}
      <button className="btn mt-4">Entrar</button>
    </form>
  )
}

type Run = (fn: () => Promise<unknown>, ok?: string) => Promise<void>
const toLocal = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16) }

function CampaignTab({ campaign, groups, sellers, run, onCreated }: { campaign: Campaign | null; groups: Group[]; sellers: Seller[]; run: Run; onCreated: (id: string) => void }) {
  const blank = { name: '', metricKind: 'VALUE', metricLabel: 'Vendas', unit: 'R$', goalTotal: '', startAt: toLocal(new Date().toISOString()), endAt: toLocal(new Date(Date.now() + 365 * 864e5).toISOString()), periodKind: 'MONTHLY', periodStartDay: 1, celebrationSeconds: 90, refreshSeconds: 30, active: true }
  const [f, setF] = useState<Record<string, unknown>>(blank)
  const [editing, setEditing] = useState<string | null>(null)
  useEffect(() => {
    if (campaign) { setEditing(campaign.id); setF({ ...campaign, goalTotal: campaign.goalTotal ?? '', startAt: toLocal(campaign.startAt), endAt: toLocal(campaign.endAt) }) }
    else { setEditing(null); setF(blank) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign?.id])
  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }))
  const body = () => ({ ...f, goalTotal: f.goalTotal === '' ? null : Number(f.goalTotal), startAt: new Date(String(f.startAt)).toISOString(), endAt: new Date(String(f.endAt)).toISOString() })
  const save = () => run(async () => {
    if (editing) await api(`/api/admin/campaigns/${editing}`, { method: 'PUT', body: JSON.stringify(body()) })
    else { const c = await api<Campaign>('/api/admin/campaigns', { method: 'POST', body: JSON.stringify(body()) }); onCreated(c.id) }
  })
  const goal = (key: 'groupId' | 'sellerId', id: string) => campaign?.goals.find((g) => g[key] === id)?.value ?? ''
  const setGoal = (key: 'groupId' | 'sellerId', id: string, value: string) =>
    run(() => api(`/api/admin/campaigns/${campaign!.id}/goals`, { method: 'PUT', body: JSON.stringify({ [key]: id, value: value === '' ? null : Number(value) }) }), 'Meta salva')

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="card">
        <div className="flex items-center justify-between mb-4"><h2 className="font-semibold">{editing ? 'Editar campanha' : 'Nova campanha'}</h2>
          {editing && <button className="btn-ghost" onClick={() => { setEditing(null); setF(blank) }}>+ Nova</button>}</div>
        <div className="grid gap-3">
          <div><label className="f">Nome (aparece na TV)</label><input className="inp" value={String(f.name)} onChange={(e) => set('name', e.target.value)} placeholder="Ranking do Mês" /></div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="f">Métrica</label><select className="inp" value={String(f.metricKind)} onChange={(e) => set('metricKind', e.target.value)}><option value="VALUE">Soma de valor</option><option value="COUNT">Contagem</option></select></div>
            <div><label className="f">Nome da métrica</label><input className="inp" value={String(f.metricLabel)} onChange={(e) => set('metricLabel', e.target.value)} placeholder="Vendas / Agendamentos" /></div>
            <div><label className="f">Unidade</label><input className="inp" value={String(f.unit)} onChange={(e) => set('unit', e.target.value)} placeholder="R$ / un" /></div>
          </div>
          <div><label className="f">Meta geral (opcional)</label><input className="inp" type="number" value={String(f.goalTotal)} onChange={(e) => set('goalTotal', e.target.value)} /></div>
          <div className="grid grid-cols-[1fr_1fr] gap-3">
            <div><label className="f">Período do ranking</label><select className="inp" value={String(f.periodKind)} onChange={(e) => set('periodKind', e.target.value)}><option value="MONTHLY">Mensal (renova todo mês)</option><option value="WEEKLY">Semanal (renova toda semana)</option><option value="CUSTOM">Personalizado (de/até)</option></select></div>
            {f.periodKind === 'MONTHLY' && <div><label className="f">Começa no dia</label><select className="inp" value={String(f.periodStartDay)} onChange={(e) => set('periodStartDay', Number(e.target.value))}>{Array.from({ length: 28 }, (_, i) => <option key={i + 1} value={i + 1}>dia {i + 1} até dia {i === 0 ? 'último' : i} do mês seguinte</option>)}</select></div>}
            {f.periodKind === 'WEEKLY' && <div><label className="f">Começa na</label><select className="inp" value={String(f.periodStartDay)} onChange={(e) => set('periodStartDay', Number(e.target.value))}>{['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'].map((d, i) => <option key={i} value={i}>{d}</option>)}</select></div>}
          </div>
          <p className="text-xs text-white/45 -mt-1">{f.periodKind === 'CUSTOM' ? 'O ranking vale uma vez só, de Início até Tempo limite.' : 'O ranking zera e recomeça a cada período. Início/Tempo limite abaixo são o limite geral da campanha.'}</p>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="f">Início</label><input className="inp" type="datetime-local" value={String(f.startAt)} onChange={(e) => set('startAt', e.target.value)} /></div>
            <div><label className="f">{f.periodKind === 'CUSTOM' ? 'Tempo limite (fim)' : 'Fim da campanha (limite geral)'}</label><input className="inp" type="datetime-local" value={String(f.endAt)} onChange={(e) => set('endAt', e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="f">Música toca por (s)</label><input className="inp" type="number" value={String(f.celebrationSeconds)} onChange={(e) => set('celebrationSeconds', Number(e.target.value))} /></div>
            <div><label className="f">Atualiza TV a cada (s)</label><input className="inp" type="number" value={String(f.refreshSeconds)} onChange={(e) => set('refreshSeconds', Number(e.target.value))} /></div>
            <div className="flex items-end pb-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!f.active} onChange={(e) => set('active', e.target.checked)} /> Ativa</label></div>
          </div>
          <button className="btn mt-2" onClick={save}>Salvar campanha</button>
        </div>
      </div>
      {campaign && (
        <div className="card">
          <h2 className="font-semibold mb-1">Metas desta campanha</h2>
          <p className="text-xs text-white/50 mb-4">Grupo (aba maior) e vendedor (aba menor). A % da meta aparece no card da venda.</p>
          <h3 className="text-sm font-semibold text-white/70 mb-2">Grupos</h3>
          {groups.map((g) => <GoalRow key={g.id} name={g.name} color={g.color} initial={goal('groupId', g.id)} onSave={(v) => setGoal('groupId', g.id, v)} />)}
          <h3 className="text-sm font-semibold text-white/70 mt-5 mb-2">Vendedores</h3>
          {sellers.filter((s) => s.active).map((s) => <GoalRow key={s.id} name={s.name} initial={goal('sellerId', s.id)} onSave={(v) => setGoal('sellerId', s.id, v)} />)}
        </div>
      )}
    </div>
  )
}

function GoalRow({ name, color, initial, onSave }: { name: string; color?: string; initial: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(initial)
  useEffect(() => setV(initial), [initial])
  return (
    <div className="flex items-center gap-2 py-1">
      {color && <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />}
      <span className="flex-1 text-sm">{name}</span>
      <input className="inp" style={{ width: 150 }} type="number" placeholder="sem meta" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== initial && onSave(v)} />
    </div>
  )
}

function GroupsTab({ groups, run }: { groups: Group[]; run: Run }) {
  const [name, setName] = useState(''); const [color, setColor] = useState('#7c5cff')
  return (
    <div className="card max-w-2xl">
      <form className="flex gap-2 items-end mb-5" onSubmit={(e) => { e.preventDefault(); run(() => api('/api/admin/groups', { method: 'POST', body: JSON.stringify({ name, color }) })).then(() => setName('')) }}>
        <div className="flex-1"><label className="f">Novo grupo</label><input className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="Comercial A" required /></div>
        <div><label className="f">Cor</label><input type="color" className="inp h-[38px] w-14 p-1" value={color} onChange={(e) => setColor(e.target.value)} /></div>
        <button className="btn">Adicionar</button>
      </form>
      {groups.map((g) => (
        <div key={g.id} className="flex items-center gap-3 py-2 border-t border-white/5">
          <input type="color" value={g.color} className="w-8 h-8 bg-transparent" onChange={(e) => run(() => api(`/api/admin/groups/${g.id}`, { method: 'PUT', body: JSON.stringify({ color: e.target.value }) }))} />
          <input className="inp flex-1" defaultValue={g.name} onBlur={(e) => e.target.value !== g.name && run(() => api(`/api/admin/groups/${g.id}`, { method: 'PUT', body: JSON.stringify({ name: e.target.value }) }))} />
          <span className="text-xs text-white/50">{g._count?.sellers ?? 0} vendedores</span>
          <button className="btn-danger" onClick={() => confirm(`Remover ${g.name}?`) && run(() => api(`/api/admin/groups/${g.id}`, { method: 'DELETE' }), 'Removido')}>remover</button>
        </div>
      ))}
    </div>
  )
}

function SellersTab({ sellers, groups, run }: { sellers: Seller[]; groups: Group[]; run: Run }) {
  const empty = { name: '', groupId: '', avatarUrl: '', youtubeUrl: '', youtubeStartSec: 0, externalId: '' }
  const [f, setF] = useState<Record<string, string | number>>(empty)
  const [editing, setEditing] = useState<string | null>(null)
  const set = (k: string, v: string | number) => setF((x) => ({ ...x, [k]: v }))
  const save = () => run(async () => {
    const body = { ...f, groupId: f.groupId || null, externalId: f.externalId || null }
    if (editing) await api(`/api/admin/sellers/${editing}`, { method: 'PUT', body: JSON.stringify(body) })
    else await api('/api/admin/sellers', { method: 'POST', body: JSON.stringify(body) })
  }).then(() => { setF(empty); setEditing(null) })
  const ytOk = !f.youtubeUrl || !!parseYouTubeId(String(f.youtubeUrl))
  const [uploading, setUploading] = useState(false)
  const uploadPhoto = async (file: File) => {
    setUploading(true)
    try {
      const fd = new FormData(); fd.append('file', file)
      const res = await fetch(`${API_BASE}/api/admin/upload`, { method: 'POST', headers: { 'x-admin-token': getToken() }, body: fd })
      if (!res.ok) throw new Error((await res.json()).error ?? res.status)
      set('avatarUrl', (await res.json()).url)
    } catch (e) { alert(`Erro no upload: ${(e as Error).message}`) } finally { setUploading(false) }
  }
  return (
    <div className="grid md:grid-cols-[1fr_1.2fr] gap-6">
      <div className="card">
        <h2 className="font-semibold mb-4">{editing ? 'Editar vendedor' : 'Novo vendedor'}</h2>
        <div className="grid gap-3">
          <div><label className="f">Nome</label><input className="inp" value={String(f.name)} onChange={(e) => set('name', e.target.value)} /></div>
          <div><label className="f">Grupo</label><select className="inp" value={String(f.groupId)} onChange={(e) => set('groupId', e.target.value)}><option value="">— sem grupo —</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
          <div>
            <label className="f">Foto de perfil</label>
            <div className="flex items-center gap-3">
              {f.avatarUrl ? <img src={String(f.avatarUrl)} alt="" className="w-14 h-14 rounded-full object-cover bg-white/10" /> : <div className="w-14 h-14 rounded-full bg-white/10" />}
              <label className="btn-ghost">{uploading ? 'Enviando…' : 'Escolher foto'}<input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])} /></label>
              {f.avatarUrl ? <button className="btn-danger" onClick={() => set('avatarUrl', '')}>remover</button> : null}
            </div>
            <input className="inp mt-2" value={String(f.avatarUrl)} onChange={(e) => set('avatarUrl', e.target.value)} placeholder="ou cole uma URL https://…" />
          </div>
          <div><label className="f">🎵 Música de celebração (qualquer link do YouTube)</label><input className="inp" value={String(f.youtubeUrl)} onChange={(e) => set('youtubeUrl', e.target.value)} placeholder="https://www.youtube.com/watch?v=…" style={{ borderColor: ytOk ? undefined : '#ff7b7b' }} />{!ytOk && <p className="text-xs text-red-400 mt-1">Link do YouTube inválido</p>}</div>
          <div><label className="f">Começar a música em (segundos)</label><input className="inp" type="number" min={0} value={Number(f.youtubeStartSec)} onChange={(e) => set('youtubeStartSec', Number(e.target.value))} /></div>
          <div><label className="f">ID externo (User.id do Connect, opcional)</label><input className="inp" value={String(f.externalId)} onChange={(e) => set('externalId', e.target.value)} /></div>
          <div className="flex gap-2"><button className="btn" onClick={save} disabled={!f.name || !ytOk}>{editing ? 'Salvar' : 'Adicionar'}</button>{editing && <button className="btn-ghost" onClick={() => { setEditing(null); setF(empty) }}>Cancelar</button>}</div>
        </div>
      </div>
      <div className="card">
        <h2 className="font-semibold mb-3">Vendedores ({sellers.length})</h2>
        {sellers.map((s) => (
          <div key={s.id} className="flex items-center gap-3 py-2 border-t border-white/5 text-sm">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: groups.find((g) => g.id === s.groupId)?.color ?? 'transparent' }} />
            {s.avatarUrl ? <img src={s.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover bg-white/10" /> : <div className="w-8 h-8 rounded-full bg-white/10" />}
            <span className={`flex-1 ${s.active ? '' : 'line-through text-white/40'}`}>{s.name} <span className="text-white/40 text-xs">{groups.find((g) => g.id === s.groupId)?.name ?? 'sem grupo'}</span></span>
            <span className="text-xs">{s.youtubeUrl ? '🎵' : <span className="text-white/30">sem música</span>}</span>
            <button className="btn-ghost" onClick={() => { setEditing(s.id); setF({ name: s.name, groupId: s.groupId ?? '', avatarUrl: s.avatarUrl ?? '', youtubeUrl: s.youtubeUrl ?? '', youtubeStartSec: s.youtubeStartSec, externalId: s.externalId ?? '' }) }}>editar</button>
            <button className="btn-ghost" onClick={() => run(() => api(`/api/admin/sellers/${s.id}`, { method: 'PUT', body: JSON.stringify({ active: !s.active }) }))}>{s.active ? 'inativar' : 'ativar'}</button>
          </div>
        ))}
      </div>
    </div>
  )
}

function LaunchTab({ campaign, sellers, run }: { campaign: Campaign; sellers: Seller[]; run: Run }) {
  const [sellerId, setSellerId] = useState(''); const [value, setValue] = useState(''); const [label, setLabel] = useState('')
  const [yt, setYt] = useState(''); const [ytStart, setYtStart] = useState(0)
  const pickSeller = (id: string) => { setSellerId(id); const s = sellers.find((x) => x.id === id); setYt(s?.youtubeUrl ?? ''); setYtStart(s?.youtubeStartSec ?? 0) }
  const ytOk = !yt || !!parseYouTubeId(yt)
  const [events, setEvents] = useState<{ id: string; value: string; label: string | null; occurredAt: string; seller: { name: string } }[]>([])
  const load = useCallback(() => api<typeof events>(`/api/admin/campaigns/${campaign.id}/events`).then(setEvents), [campaign.id])
  useEffect(() => { load() }, [load])
  const isCount = campaign.metricKind === 'COUNT'
  const submit = (e: FormEvent) => {
    e.preventDefault()
    run(() => api(`/api/admin/campaigns/${campaign.id}/events`, { method: 'POST', body: JSON.stringify({ sellerId, value: isCount ? 1 : Number(value), label: label || undefined, youtubeUrl: yt || null, youtubeStartSec: ytStart }) }), '🎉 Lançado! A TV vai tocar a música.').then(() => { setValue(''); setLabel(''); load() })
  }
  return (
    <div className="grid md:grid-cols-2 gap-6">
      <form onSubmit={submit} className="card">
        <h2 className="font-semibold mb-1">Lançar {campaign.metricLabel.toLowerCase()}</h2>
        <p className="text-xs text-white/50 mb-4">Dispara o momento na TV na hora: card + música do vendedor por {campaign.celebrationSeconds}s.</p>
        <div className="grid gap-3">
          <div><label className="f">Vendedor</label><select className="inp" required value={sellerId} onChange={(e) => pickSeller(e.target.value)}><option value="">Selecione…</option>{sellers.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}{s.youtubeUrl ? ' 🎵' : ''}</option>)}</select></div>
          {!isCount && <div><label className="f">Valor ({campaign.unit})</label><input className="inp" type="number" step="0.01" min={0} required value={value} onChange={(e) => setValue(e.target.value)} /></div>}
          <div><label className="f">Descrição (opcional)</label><input className="inp" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Cliente / produto" /></div>
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <div><label className="f">🎵 Música desta venda (link do YouTube)</label><input className="inp" value={yt} onChange={(e) => setYt(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" style={{ borderColor: ytOk ? undefined : '#ff7b7b' }} /><p className="text-xs text-white/40 mt-1">{!ytOk ? <span className="text-red-400">Link inválido</span> : yt ? 'Vem da música do vendedor; pode trocar só pra esta venda.' : 'Sem música: só o card aparece.'}</p></div>
            <div><label className="f">Começar em (s)</label><input className="inp" type="number" min={0} value={ytStart} onChange={(e) => setYtStart(Number(e.target.value))} /></div>
          </div>
          <button className="btn" disabled={!ytOk}>🚀 Lançar</button>
        </div>
      </form>
      <div className="card">
        <h2 className="font-semibold mb-3">Últimos lançamentos</h2>
        <div className="max-h-[420px] overflow-auto">
          {events.map((e) => (
            <div key={e.id} className="flex items-center gap-3 py-2 border-t border-white/5 text-sm">
              <span className="text-white/40 text-xs w-28">{new Date(e.occurredAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
              <span className="flex-1">{e.seller.name} {e.label && <span className="text-white/40">· {e.label}</span>}</span>
              <span className="num font-semibold">{isCount ? '+1' : Number(e.value).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              <button className="btn-danger" onClick={() => confirm('Apagar este lançamento?') && run(() => api(`/api/admin/events/${e.id}`, { method: 'DELETE' }), 'Apagado').then(load)}>✕</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function IntegrationTab({ campaign, sellers }: { campaign: Campaign; sellers: Seller[] }) {
  const base = window.location.origin
  const url = `${base}/api/webhook/${campaign.webhookToken}`
  const example = JSON.stringify({ sellerName: sellers[0]?.name ?? 'Amanda', value: 120000, label: 'Nova venda', externalId: 'deal-123' }, null, 2)
  return (
    <div className="card max-w-3xl">
      <h2 className="font-semibold mb-1">Webhook desta campanha</h2>
      <p className="text-xs text-white/50 mb-4">Qualquer sistema (Connect, CRM, n8n, planilha) lança a métrica com um POST. O <code>externalId</code> garante que o mesmo negócio não conta duas vezes. Identifique o vendedor por <code>sellerName</code>, <code>sellerId</code> ou <code>sellerExternalId</code> (User.id do Connect).</p>
      <label className="f">URL</label><pre className="inp overflow-auto text-xs mb-3">POST {url}</pre>
      <label className="f">Corpo (JSON)</label><pre className="inp overflow-auto text-xs mb-3">{example}</pre>
      <label className="f">curl</label><pre className="inp overflow-auto text-xs">{`curl -X POST '${url}' -H 'content-type: application/json' -d '${example.replace(/\n\s*/g, ' ')}'`}</pre>
    </div>
  )
}
