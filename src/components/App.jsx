'use client'
import { useState, useEffect, useRef, useCallback } from 'react'
import * as db from '@/lib/db'

/* ─── CONSTANTS ─── */
const LEVELS = ['Principiante', 'Intermedio', 'Avanzato']
const GOALS = ['5K', '10K', 'Mezza Maratona', 'Maratona', 'Trail', 'Fitness Generale']
const SHOES = ['Nike', 'Adidas', 'ASICS', 'Hoka', 'New Balance', 'Saucony', 'Brooks', 'On', 'Altra', 'Altro']
const WTYPES = ['Corsa lenta', 'Fondo medio', 'Ripetute', 'Fartlek', 'Lungo', 'Recupero', 'Tempo run', 'Gara', 'Trail', 'Altro']
const CATS = { GARA: '#FF5722', GEAR: '#42A5F5', SCIENZA: '#B388FF', NUTRIZIONE: '#00E676', TRAIL: '#FFD740', COMMUNITY: '#FF80AB' }

const DISCLAIMER = `DISCLAIMER MEDICO — RUNCOACH AI

1. NATURA DEL SERVIZIO — RunCoach AI è un servizio di coaching basato su AI. NON sostituisce il parere di un medico o preparatore certificato.

2. RISCHI — La corsa comporta rischi di infortunio. Si raccomanda una visita medico-sportiva prima di iniziare.

3. LIMITAZIONI AI — I piani sono indicativi e basati sulle informazioni fornite.

4. RESPONSABILITÀ — L'utente si impegna a consultare un medico, interrompere in caso di dolore, fornire info accurate.

5. ESONERO — RunCoach AI non è responsabile per infortuni derivanti dall'utilizzo.

6. DATI — I dati sanitari sono usati solo per personalizzare il piano e non condivisi con terzi.`

const FALLBACK_NEWS = [
  { id: '1', category: 'GARA', title: 'Milano Marathon 2026: record iscrizioni e percorso rinnovato', source_name: 'RunningMag.it', published_at: new Date().toISOString(), is_hot: true },
  { id: '2', category: 'GEAR', title: 'Nike Vaporfly 5 — piastra in carbonio completamente riprogettata', source_name: 'LetsRun.com', published_at: new Date().toISOString(), is_hot: true },
  { id: '3', category: 'SCIENZA', title: 'Studio BJSM: il fartlek migliora il VO2max del 12%', source_name: 'PubMed', published_at: new Date().toISOString(), is_hot: false },
  { id: '4', category: 'TRAIL', title: 'UTMB 2026 conferma nuovo tracciato con 1200m D+ aggiuntivi', source_name: 'UTMB.world', published_at: new Date().toISOString(), is_hot: true },
  { id: '5', category: 'NUTRIZIONE', title: 'Doppio carico glucidico pre-gara: la nuova strategia', source_name: 'TrailRunner', published_at: new Date().toISOString(), is_hot: false },
  { id: '6', category: 'GEAR', title: 'Garmin Forerunner 975: GPS dual-band e training load', source_name: 'DC Rainmaker', published_at: new Date().toISOString(), is_hot: true },
]

const todayStr = () => new Date().toISOString().split('T')[0]
const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : ''
const timeAgo = d => {
  if (!d) return ''
  const h = Math.floor((Date.now() - new Date(d).getTime()) / 3600000)
  return h < 1 ? 'ora' : `${h}h fa`
}

/* ═══ HERO SECTION ═══ */
function HeroSection({ user }) {
  const daysLeft = user.goal?.includes('Maratona') ? 47 : user.goal === 'Trail' ? 62 : 30
  return (
    <div className="relative overflow-hidden rounded-2xl p-8 mb-5" style={{ background: 'linear-gradient(135deg, #0f0c29 0%, #1a1a3e 40%, #24243e 100%)' }}>
      <div className="absolute -top-10 -right-10 w-44 h-44 rounded-full blur-3xl" style={{ background: 'radial-gradient(circle, rgba(255,87,34,0.15), transparent 70%)' }} />
      <div className="relative z-10">
        <div className="flex justify-between items-start mb-5">
          <div>
            <p className="font-mono text-[10px] tracking-[3px] text-rc-accent font-bold mb-2">IL TUO OBIETTIVO</p>
            <h2 className="font-black text-2xl text-white leading-tight">{user.goal || 'Running'}</h2>
          </div>
          <div className="text-right">
            <div className="font-black text-4xl text-rc-accent leading-none">{daysLeft}</div>
            <div className="font-mono text-[10px] text-white/40 tracking-wider mt-1">GIORNI</div>
          </div>
        </div>
        <div className="flex gap-2.5">
          {[
            { l: 'Settimana', v: '6/12', c: '#42A5F5' },
            { l: 'Km/sett', v: user.km_per_week || '—', c: '#00E676' },
            { l: 'Livello', v: user.level || '—', c: '#FFD740' },
          ].map((s, i) => (
            <div key={i} className="flex-1 rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <div className="font-mono text-[9px] text-white/40 tracking-widest mb-1">{s.l.toUpperCase()}</div>
              <div className="font-extrabold text-lg" style={{ color: s.c }}>{s.v}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ═══ REGISTRATION ═══ */
function Registration({ onComplete }) {
  const [step, setStep] = useState(0)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)
  const [f, sf] = useState({
    name: '', email: '', password: '', age: '', weight: '', height: '', gender: '',
    level: '', goal: '', days_per_week: 3, km_per_week: '', injuries: '', medical_notes: '',
    shoes_model: '', shoes_brand: '', disclaimer_accepted: false,
    strava_connected: false, garmin_connected: false,
  })
  const u = (k, v) => sf(p => ({ ...p, [k]: v }))

  const next = () => {
    setErr('')
    if (step === 0 && (!f.name || !f.email || !f.password)) return setErr('Compila tutti i campi')
    if (step === 0 && f.password.length < 6) return setErr('Password min 6 caratteri')
    if (step === 1 && (!f.age || !f.gender)) return setErr('Età e genere obbligatori')
    if (step === 2 && (!f.level || !f.goal)) return setErr('Seleziona livello e obiettivo')
    if (step === 4 && !f.disclaimer_accepted) return setErr('Accetta il disclaimer')
    if (step === 4) return finish()
    setStep(s => s + 1)
  }

  const finish = async () => {
    setLoading(true)
    setErr('')
    try {
      const authData = await db.signUp(f.email, f.password, f.name)
      if (authData.user) {
        // Wait a moment for the trigger to create the profile
        await new Promise(r => setTimeout(r, 1000))
        const profile = await db.completeOnboarding(authData.user.id, {
          name: f.name, age: parseInt(f.age), weight: parseFloat(f.weight) || null,
          height: parseFloat(f.height) || null, gender: f.gender, level: f.level,
          goal: f.goal, days_per_week: f.days_per_week, km_per_week: parseFloat(f.km_per_week) || null,
          injuries: f.injuries, medical_notes: f.medical_notes,
          shoes_brand: f.shoes_brand, shoes_model: f.shoes_model,
          strava_connected: f.strava_connected, garmin_connected: f.garmin_connected,
        })
        await db.signIn(f.email, f.password) // auto-login
        onComplete(profile)
      }
    } catch (e) {
      setErr(e.message || 'Errore durante la registrazione')
    }
    setLoading(false)
  }

  const Sel = ({ opts, val, onChange, cols = 3 }) => (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {opts.map(o => (
        <button key={o} onClick={() => onChange(o)} className="font-semibold text-sm py-2.5 px-3 rounded-xl cursor-pointer transition-all"
          style={{ border: val === o ? '2px solid #FF5722' : '1.5px solid #2D2D42', background: val === o ? 'rgba(255,87,34,0.15)' : '#181824', color: val === o ? '#FF5722' : '#9999B0' }}>
          {o}
        </button>
      ))}
    </div>
  )

  const titles = ['Crea il tuo account', 'Profilo fisico', 'Il tuo running', 'Salute & Dispositivi', 'Disclaimer medico']

  return (
    <div className="min-h-screen bg-rc-bg flex items-center justify-center p-5">
      <div className="w-full max-w-lg animate-fadeIn">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-rc-accent inline-flex items-center justify-center mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="white"><path d="M13.49 5.48c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-3.6 13.9l1-4.4 2.1 2v6h2v-7.5l-2.1-2 .6-3c1.3 1.5 3.3 2.5 5.5 2.5v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-.7-1-.3 0-.5.1-.8.1L6 10v4h2V11l1.8-.7-1.6 8.1-4.9-1-.4 2 7 1.4z"/></svg>
          </div>
          <div className="font-mono text-[10px] tracking-[3px] text-rc-accent font-bold">RUNCOACH AI</div>
        </div>
        <div className="flex gap-1 mb-7">{[0,1,2,3,4].map(i => <div key={i} className="flex-1 h-1 rounded-sm transition-all" style={{ background: i <= step ? '#FF5722' : '#262638' }} />)}</div>
        <h2 className="font-extrabold text-2xl text-rc-text mb-1">{titles[step]}</h2>
        <p className="text-rc-textSoft text-sm mb-7">Step {step + 1} di 5</p>

        {step === 0 && <div className="flex flex-col gap-4">
          {[['name','Nome completo','text'],['email','Email','email'],['password','Password','password']].map(([k,l,t]) => (
            <div key={k}><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">{l.toUpperCase()}</label>
            <input type={t} className="w-full bg-rc-surface border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" value={f[k]} onChange={e => u(k, e.target.value)} /></div>
          ))}
        </div>}

        {step === 1 && <div className="flex flex-col gap-4">
          <div className="flex gap-3">
            {[['age','Età'],['weight','Peso (kg)'],['height','Altezza (cm)']].map(([k,l]) => (
              <div key={k} className="flex-1"><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">{l.toUpperCase()}</label>
              <input type="number" className="w-full bg-rc-surface border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" value={f[k]} onChange={e => u(k, e.target.value)} /></div>
            ))}
          </div>
          <div><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">GENERE</label><Sel opts={['Uomo','Donna','Altro']} val={f.gender} onChange={v => u('gender', v)} /></div>
        </div>}

        {step === 2 && <div className="flex flex-col gap-5">
          <div><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">LIVELLO</label><Sel opts={LEVELS} val={f.level} onChange={v => u('level', v)} /></div>
          <div><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">OBIETTIVO</label><Sel opts={GOALS} val={f.goal} onChange={v => u('goal', v)} cols={2} /></div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">GIORNI/SETT</label>
              <div className="flex gap-1.5">{[2,3,4,5,6].map(n => (
                <button key={n} onClick={() => u('days_per_week', n)} className="flex-1 font-bold text-sm py-2.5 rounded-xl cursor-pointer transition-all"
                  style={{ border: f.days_per_week === n ? '2px solid #FF5722' : '1.5px solid #2D2D42', background: f.days_per_week === n ? 'rgba(255,87,34,0.15)' : '#181824', color: f.days_per_week === n ? '#FF5722' : '#9999B0' }}>{n}</button>
              ))}</div>
            </div>
            <div className="flex-1"><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">KM/SETT</label>
            <input type="number" className="w-full bg-rc-surface border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" value={f.km_per_week} onChange={e => u('km_per_week', e.target.value)} /></div>
          </div>
          <div><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">SCARPE</label>
            <Sel opts={SHOES} val={f.shoes_brand} onChange={v => u('shoes_brand', v)} cols={5} />
            <input className="w-full mt-2.5 bg-rc-surface border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" value={f.shoes_model} onChange={e => u('shoes_model', e.target.value)} placeholder="Modello (es. Pegasus 41)" />
          </div>
        </div>}

        {step === 3 && <div className="flex flex-col gap-4">
          <div><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">INFORTUNI PREGRESSI</label>
          <textarea className="w-full bg-rc-surface border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text min-h-[80px] resize-y" value={f.injuries} onChange={e => u('injuries', e.target.value)} /></div>
          <div><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">NOTE MEDICHE</label>
          <textarea className="w-full bg-rc-surface border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text min-h-[80px] resize-y" value={f.medical_notes} onChange={e => u('medical_notes', e.target.value)} /></div>
        </div>}

        {step === 4 && <div>
          <div className="bg-rc-surface border border-rc-border rounded-2xl p-5 max-h-60 overflow-y-auto font-mono text-xs leading-relaxed text-rc-textSoft whitespace-pre-wrap mb-5">{DISCLAIMER}</div>
          <label className="flex items-start gap-3.5 cursor-pointer p-4 rounded-2xl transition-all" style={{ background: f.disclaimer_accepted ? 'rgba(255,87,34,0.15)' : '#181824', border: f.disclaimer_accepted ? '1.5px solid #FF5722' : '1.5px solid #2D2D42' }}>
            <input type="checkbox" checked={f.disclaimer_accepted} onChange={e => u('disclaimer_accepted', e.target.checked)} className="mt-1 w-5 h-5 shrink-0" style={{ accentColor: '#FF5722' }} />
            <span className="text-sm text-rc-text leading-relaxed">Ho letto e accetto il disclaimer medico. Confermo di aver effettuato o di voler effettuare una visita medico-sportiva.</span>
          </label>
        </div>}

        {err && <div className="mt-4 p-3.5 rounded-xl text-sm" style={{ background: 'rgba(255,82,82,0.08)', color: '#FF5252' }}>{err}</div>}
        <div className="flex gap-3 mt-8">
          {step > 0 && <button onClick={() => { setErr(''); setStep(s => s - 1) }} className="font-semibold text-sm py-3 px-6 rounded-xl bg-rc-surface3 text-rc-textSoft">← Indietro</button>}
          <button onClick={next} disabled={loading} className="flex-1 font-bold text-sm py-3 px-6 rounded-xl bg-rc-accent text-white">
            {loading ? 'Caricamento...' : step === 4 ? 'Inizia ad allenarti →' : 'Continua →'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ═══ LOGIN ═══ */
function Login({ onLogin, onRegister }) {
  const [email, setEmail] = useState(''); const [pass, setPass] = useState(''); const [err, setErr] = useState(''); const [ld, setLd] = useState(false)
  const go = async () => {
    setErr(''); if (!email || !pass) return setErr('Compila tutti i campi'); setLd(true)
    try { const { user } = await db.signIn(email, pass); const profile = await db.getProfile(user.id); onLogin(profile) }
    catch (e) { setErr(e.message || 'Credenziali non valide') }
    setLd(false)
  }
  return (
    <div className="min-h-screen bg-rc-bg flex items-center justify-center p-5">
      <div className="w-full max-w-md animate-fadeIn text-center">
        <div className="w-14 h-14 rounded-2xl bg-rc-accent inline-flex items-center justify-center mb-4 shadow-lg" style={{ boxShadow: '0 8px 32px rgba(255,87,34,0.15)' }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="white"><path d="M13.49 5.48c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-3.6 13.9l1-4.4 2.1 2v6h2v-7.5l-2.1-2 .6-3c1.3 1.5 3.3 2.5 5.5 2.5v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-.7-1-.3 0-.5.1-.8.1L6 10v4h2V11l1.8-.7-1.6 8.1-4.9-1-.4 2 7 1.4z"/></svg>
        </div>
        <h1 className="font-black text-3xl text-rc-text mb-1.5">Bentornato</h1>
        <p className="text-sm text-rc-textSoft mb-8">Accedi al tuo spazio di allenamento</p>
        <div className="flex flex-col gap-4 text-left">
          <div><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">EMAIL</label>
          <input type="email" className="w-full bg-rc-surface border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" value={email} onChange={e => setEmail(e.target.value)} /></div>
          <div><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">PASSWORD</label>
          <input type="password" className="w-full bg-rc-surface border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" value={pass} onChange={e => setPass(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} /></div>
        </div>
        {err && <div className="mt-3.5 p-3 rounded-xl text-sm text-left" style={{ background: 'rgba(255,82,82,0.08)', color: '#FF5252' }}>{err}</div>}
        <button onClick={go} disabled={ld} className="w-full font-bold text-base py-3.5 rounded-xl bg-rc-accent text-white mt-6">{ld ? 'Accesso...' : 'Accedi →'}</button>
        <p className="mt-6 text-sm text-rc-textSoft">Non hai un account? <span onClick={onRegister} className="text-rc-accent font-bold cursor-pointer">Registrati</span></p>
      </div>
    </div>
  )
}

/* ═══ NEWS FEED ═══ */
function NewsFeed() {
  const [news, setNews] = useState(FALLBACK_NEWS)
  const [filter, setFilter] = useState('TUTTO')
  useEffect(() => { db.getNews().then(d => { if (d.length) setNews(d) }).catch(() => {}) }, [])
  const list = filter === 'TUTTO' ? news : news.filter(n => n.category === filter)
  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-4">
        {['TUTTO', ...Object.keys(CATS)].map(c => (
          <button key={c} onClick={() => setFilter(c)} className="font-mono text-[10px] font-bold tracking-wider whitespace-nowrap px-3.5 py-2 rounded-xl transition-all"
            style={{ color: filter === c ? '#fff' : '#5A5A72', background: filter === c ? (CATS[c] || '#FF5722') : '#181824', border: filter === c ? 'none' : '1.5px solid #2D2D42' }}>{c}</button>
        ))}
      </div>
      <div className="flex flex-col gap-2.5">
        {list.map((item, i) => (
          <div key={item.id} className="bg-rc-surface border border-rc-border rounded-2xl p-5 flex gap-3.5 items-start animate-fadeUp" style={{ animationDelay: `${i * 0.05}s` }}>
            <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 font-mono text-[10px] font-bold"
              style={{ background: `${CATS[item.category] || '#FF5722'}12`, color: CATS[item.category] || '#FF5722', border: `1px solid ${CATS[item.category] || '#FF5722'}20` }}>
              {item.category?.slice(0, 3)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-rc-text leading-snug mb-1.5">{item.title}</div>
              <div className="font-mono text-[10px] text-rc-textDim">{item.source_name} • {timeAgo(item.published_at)}</div>
            </div>
            {item.is_hot && <div className="w-2 h-2 rounded-full bg-rc-accent shrink-0 mt-1.5" style={{ boxShadow: '0 0 12px #FF5722' }} />}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ═══ WORKOUT LOG ═══ */
function WorkoutLog({ user, session }) {
  const [workouts, setW] = useState([]); const [show, setShow] = useState(false); const [ld, setLd] = useState(true)
  const [f, sf] = useState({ date: todayStr(), type: 'Corsa lenta', distance: '', duration: '', avg_pace: '', heart_rate: '', notes: '', rpe: 5 })
  useEffect(() => { db.getWorkouts(user.id).then(setW).catch(() => {}).finally(() => setLd(false)) }, [user.id])
  const save = async () => {
    const w = await db.addWorkout(user.id, { ...f, distance: parseFloat(f.distance) || null, duration: parseInt(f.duration) || null, heart_rate: parseInt(f.heart_rate) || null, rpe: f.rpe })
    setW(prev => [w, ...prev]); setShow(false)
    sf({ date: todayStr(), type: 'Corsa lenta', distance: '', duration: '', avg_pace: '', heart_rate: '', notes: '', rpe: 5 })
  }
  const del = async id => { await db.deleteWorkout(id); setW(prev => prev.filter(w => w.id !== id)) }
  const totalKm = workouts.reduce((a, w) => a + (parseFloat(w.distance) || 0), 0)
  if (ld) return <div className="text-center py-10 text-rc-textDim font-mono text-xs">Caricamento...</div>
  return (
    <div>
      <div className="flex gap-3 mb-5">
        {[{ l: 'Km totali', v: totalKm.toFixed(1), c: '#00E676' }, { l: 'Sessioni', v: workouts.length, c: '#FF5722' }, { l: 'RPE medio', v: workouts.length ? (workouts.reduce((a, w) => a + (w.rpe || 0), 0) / workouts.length).toFixed(1) : '—', c: '#FFD740' }].map((s, i) => (
          <div key={i} className="flex-1 bg-rc-surface border border-rc-border rounded-2xl p-5 text-center">
            <div className="font-mono text-[9px] text-rc-textDim tracking-widest mb-1.5">{s.l.toUpperCase()}</div>
            <div className="font-black text-2xl" style={{ color: s.c }}>{s.v}</div>
          </div>
        ))}
      </div>
      <button onClick={() => setShow(!show)} className="w-full font-bold text-sm py-3 rounded-xl bg-rc-accent text-white">{show ? '✕ Chiudi' : '+ Registra allenamento'}</button>
      {show && (
        <div className="bg-rc-surface border border-rc-border rounded-2xl p-5 mt-4 animate-fadeUp">
          <div className="flex flex-wrap gap-3.5">
            <div className="flex-[1_1_140px]"><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">DATA</label><input type="date" className="w-full bg-rc-bg border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" value={f.date} onChange={e => sf(p => ({...p, date: e.target.value}))} /></div>
            <div className="flex-[1_1_140px]"><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">TIPO</label><select className="w-full bg-rc-bg border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text appearance-none" value={f.type} onChange={e => sf(p => ({...p, type: e.target.value}))}>{WTYPES.map(t => <option key={t}>{t}</option>)}</select></div>
            <div className="flex-[1_1_100px]"><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">KM</label><input type="number" step="0.1" className="w-full bg-rc-bg border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" value={f.distance} onChange={e => sf(p => ({...p, distance: e.target.value}))} placeholder="10.5" /></div>
            <div className="flex-[1_1_100px]"><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">MIN</label><input type="number" className="w-full bg-rc-bg border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" value={f.duration} onChange={e => sf(p => ({...p, duration: e.target.value}))} placeholder="55" /></div>
            <div className="flex-[1_1_100px]"><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">PASSO</label><input className="w-full bg-rc-bg border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" value={f.avg_pace} onChange={e => sf(p => ({...p, avg_pace: e.target.value}))} placeholder="5:30" /></div>
            <div className="flex-[1_1_100px]"><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">FC</label><input type="number" className="w-full bg-rc-bg border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" value={f.heart_rate} onChange={e => sf(p => ({...p, heart_rate: e.target.value}))} placeholder="145" /></div>
            <div className="flex-[1_1_100%]"><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">RPE: {f.rpe}/10</label><input type="range" min="1" max="10" value={f.rpe} onChange={e => sf(p => ({...p, rpe: +e.target.value}))} className="w-full" style={{ accentColor: '#FF5722' }} /></div>
            <div className="flex-[1_1_100%]"><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">NOTE</label><textarea className="w-full bg-rc-bg border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text min-h-[60px]" value={f.notes} onChange={e => sf(p => ({...p, notes: e.target.value}))} /></div>
          </div>
          <button onClick={save} className="w-full font-bold text-sm py-3 rounded-xl bg-rc-accent text-white mt-4">Salva allenamento</button>
        </div>
      )}
      <div className="flex flex-col gap-2.5 mt-5">
        {!workouts.length && <div className="text-center py-10 text-rc-textDim text-sm">Nessun allenamento registrato</div>}
        {workouts.map((w, i) => (
          <div key={w.id} className="bg-rc-surface border border-rc-border rounded-2xl p-5 flex justify-between items-center animate-fadeUp" style={{ animationDelay: `${i * 0.04}s` }}>
            <div className="flex-1">
              <div className="flex gap-2.5 items-center mb-2">
                <span className="font-mono text-[10px] font-bold tracking-wider text-rc-accent px-2.5 py-1 rounded-md" style={{ background: 'rgba(255,87,34,0.15)' }}>{w.type?.toUpperCase()}</span>
                <span className="font-mono text-[10px] text-rc-textDim">{fmtD(w.date)}</span>
              </div>
              <div className="flex gap-4 flex-wrap items-baseline">
                {w.distance && <span className="font-extrabold text-lg text-rc-text">{w.distance} km</span>}
                {w.duration && <span className="font-mono text-sm text-rc-textSoft">{w.duration} min</span>}
                {w.avg_pace && <span className="font-mono text-sm text-rc-green">{w.avg_pace}/km</span>}
                {w.heart_rate && <span className="font-mono text-sm text-rc-red">♥{w.heart_rate}</span>}
                <span className="font-mono text-sm text-rc-yellow">RPE {w.rpe}</span>
              </div>
              {w.notes && <div className="text-xs text-rc-textDim mt-2">{w.notes}</div>}
            </div>
            <button onClick={() => del(w.id)} className="text-rc-textDim text-lg p-2.5 bg-transparent border-none cursor-pointer">✕</button>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ═══ TRAINING PLAN ═══ */
function TrainingPlan({ user, session }) {
  const [plan, setPlan] = useState(null); const [gen, setGen] = useState(false); const [ld, setLd] = useState(true)
  useEffect(() => { db.getActivePlan(user.id).then(p => { if (p) setPlan(p.plan_data) }).catch(() => {}).finally(() => setLd(false)) }, [user.id])
  const generate = async () => {
    setGen(true)
    try {
      const workouts = await db.getWorkouts(user.id, 10)
      const res = await db.generatePlanAPI(user, workouts, session?.access_token)
      const text = (res.content?.map(c => c.text || '').join('') || '').replace(/```json|```/g, '').trim()
      const parsed = JSON.parse(text)
      parsed.generatedAt = new Date().toISOString()
      await db.savePlan(user.id, parsed)
      setPlan(parsed)
    } catch (e) { console.error(e) }
    setGen(false)
  }
  const tc = t => { if (!t) return '#5A5A72'; const s = t.toLowerCase(); if (s.includes('riposo')) return '#5A5A72'; if (s.includes('lungo') || s.includes('fondo')) return '#00E676'; if (s.includes('ripetut') || s.includes('fartlek')) return '#FF5722'; if (s.includes('tempo') || s.includes('medio')) return '#FFD740'; return '#42A5F5' }
  if (ld) return <div className="text-center py-10 text-rc-textDim font-mono text-xs">Caricamento...</div>
  return (
    <div>
      <button onClick={generate} disabled={gen} className="w-full font-bold text-sm py-3 rounded-xl bg-rc-accent text-white">{gen ? 'Generazione...' : plan ? 'Rigenera piano' : 'Genera piano con AI'}</button>
      {plan?.days && (
        <div className="mt-5">
          <h3 className="font-extrabold text-lg text-rc-text mb-1">{plan.weekTitle || 'Piano Settimanale'}</h3>
          <p className="font-mono text-[10px] text-rc-textDim mb-4">Generato il {fmtD(plan.generatedAt)}</p>
          <div className="flex flex-col gap-2">
            {plan.days.map((d, i) => { const rest = d.type?.toLowerCase().includes('riposo'); return (
              <div key={i} className="bg-rc-surface border border-rc-border rounded-2xl p-5 animate-fadeUp" style={{ opacity: rest ? 0.45 : 1, borderLeft: `4px solid ${tc(d.type)}`, animationDelay: `${i * 0.05}s` }}>
                <div className="flex justify-between items-center">
                  <div><span className="font-bold text-sm text-rc-text">{d.day}</span><span className="font-mono text-xs ml-3" style={{ color: tc(d.type) }}>{d.type}</span></div>
                  {d.distance && !rest && <span className="font-extrabold text-sm text-rc-green">{d.distance}</span>}
                </div>
                {!rest && d.description && <div className="text-sm text-rc-textSoft leading-relaxed mt-2">{d.description}</div>}
                {!rest && (d.pace || d.notes) && <div className="flex gap-4 mt-1.5">
                  {d.pace && <span className="font-mono text-[10px] text-rc-yellow">Passo: {d.pace}</span>}
                  {d.notes && <span className="font-mono text-[10px] text-rc-textDim">{d.notes}</span>}
                </div>}
              </div>
            )})}
          </div>
        </div>
      )}
    </div>
  )
}

/* ═══ AI COACH CHAT ═══ */
function CoachChat({ user, session }) {
  const [msgs, setMsgs] = useState([]); const [input, setInput] = useState(''); const [ld, setLd] = useState(false); const [init, setInit] = useState(true)
  const ref = useRef(null)
  useEffect(() => {
    db.getChatHistory(user.id).then(history => {
      if (history.length) setMsgs(history.map(m => ({ role: m.role, text: m.content })))
      else setMsgs([{ role: 'assistant', text: `Ciao ${user.name}! Sono il tuo coach AI.\n\nProfilo: ${user.level}, obiettivo ${user.goal}, ${user.days_per_week}gg/sett.\n\nChiedimi un piano, consigli, analisi dei tuoi allenamenti.` }])
    }).catch(() => {}).finally(() => setInit(false))
  }, [user.id])
  useEffect(() => { if (ref.current) ref.current.scrollTop = ref.current.scrollHeight }, [msgs, ld])

  const send = async () => {
    if (!input.trim() || ld) return; const txt = input.trim(); setInput('')
    const up = [...msgs, { role: 'user', text: txt }]; setMsgs(up); setLd(true)
    await db.addChatMessage(user.id, 'user', txt)
    try {
      const workouts = await db.getWorkouts(user.id, 10)
      const apiMsgs = up.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.text }))
      const res = await db.callCoachAPI(apiMsgs, user, workouts, session?.access_token)
      const reply = res.content?.map(c => c.text || '').join('') || 'Errore. Riprova!'
      setMsgs(prev => [...prev, { role: 'assistant', text: reply }])
      await db.addChatMessage(user.id, 'assistant', reply)
    } catch { setMsgs(m => [...m, { role: 'assistant', text: 'Connessione fallita.' }]) }
    setLd(false)
  }

  if (init) return <div className="text-center py-10 text-rc-textDim font-mono text-xs">Caricamento...</div>
  return (
    <div className="flex flex-col h-full bg-rc-surface rounded-2xl border border-rc-border overflow-hidden">
      <div className="p-4 border-b border-rc-border flex items-center gap-3.5 bg-rc-bg2">
        <div className="w-9 h-9 rounded-xl bg-rc-accent flex items-center justify-center">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="white"><path d="M13.49 5.48c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-3.6 13.9l1-4.4 2.1 2v6h2v-7.5l-2.1-2 .6-3c1.3 1.5 3.3 2.5 5.5 2.5v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-.7-1-.3 0-.5.1-.8.1L6 10v4h2V11l1.8-.7-1.6 8.1-4.9-1-.4 2 7 1.4z"/></svg>
        </div>
        <div>
          <div className="font-bold text-sm text-rc-text">RunCoach AI</div>
          <div className="font-mono text-[10px] text-rc-green flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-rc-green inline-block" style={{ boxShadow: '0 0 8px #00E676' }} />Profilo attivo
          </div>
        </div>
      </div>
      <div ref={ref} className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {msgs.map((m, i) => (
          <div key={i} className="animate-fadeUp" style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
            <div className="text-sm leading-relaxed text-rc-text whitespace-pre-wrap" style={{
              background: m.role === 'user' ? '#FF5722' : '#1E1E2E', padding: '12px 16px',
              borderRadius: m.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
              border: m.role === 'user' ? 'none' : '1px solid #2D2D42',
            }}>{m.text}</div>
          </div>
        ))}
        {ld && <div className="self-start bg-rc-surface2 border border-rc-border px-5 py-3 rounded-2xl flex gap-1.5">
          {[0,1,2].map(i => <div key={i} className="w-1.5 h-1.5 rounded-full bg-rc-accent opacity-50" style={{ animation: `bounce 1.2s ease ${i * 0.15}s infinite` }} />)}
        </div>}
      </div>
      <div className="p-3 border-t border-rc-border flex gap-2.5 items-center bg-rc-bg2">
        <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} placeholder="Chiedimi un piano, consigli..."
          className="flex-1 bg-rc-surface border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" />
        <button onClick={send} disabled={ld || !input.trim()} className="font-bold text-sm py-3 px-5 rounded-xl bg-rc-accent text-white" style={{ opacity: input.trim() ? 1 : 0.4 }}>Invia</button>
      </div>
    </div>
  )
}

/* ═══ PROFILE ═══ */
function ProfileView({ user, onUpdate, onLogout }) {
  const [editing, setEd] = useState(false); const [f, sf] = useState({ ...user })
  const save = async () => { const updated = await db.updateProfile(user.id, f); onUpdate(updated); setEd(false) }
  const Row = ({ l, v }) => <div className="flex justify-between py-3 border-b border-rc-border"><span className="font-mono text-xs text-rc-textDim tracking-wider">{l}</span><span className="text-sm text-rc-text font-medium">{v || '—'}</span></div>
  if (!editing) return (
    <div>
      <div className="bg-rc-surface border border-rc-border rounded-2xl p-5 mb-4">
        <div className="flex justify-between items-center mb-5">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-rc-accent flex items-center justify-center font-extrabold text-xl text-white" style={{width:52,height:52}}>{user.name?.[0]}</div>
            <div><h3 className="font-extrabold text-xl text-rc-text">{user.name}</h3><div className="font-mono text-[10px] text-rc-textDim mt-1">Dal {fmtD(user.created_at)}</div></div>
          </div>
          <button onClick={() => { sf({...user}); setEd(true) }} className="text-sm font-semibold py-2.5 px-5 rounded-xl bg-rc-surface3 text-rc-textSoft">Modifica</button>
        </div>
        <Row l="EMAIL" v={user.email} /><Row l="ETÀ" v={user.age} /><Row l="PESO" v={user.weight ? `${user.weight} kg` : null} /><Row l="GENERE" v={user.gender} />
      </div>
      <div className="bg-rc-surface border border-rc-border rounded-2xl p-5 mb-4">
        <h4 className="font-bold text-sm text-rc-accent mb-3">Running</h4>
        <Row l="LIVELLO" v={user.level} /><Row l="OBIETTIVO" v={user.goal} /><Row l="GG/SETT" v={user.days_per_week} /><Row l="KM/SETT" v={user.km_per_week} /><Row l="SCARPE" v={[user.shoes_brand, user.shoes_model].filter(Boolean).join(' ')} />
      </div>
      <div className="bg-rc-surface border border-rc-border rounded-2xl p-5 mb-4">
        <h4 className="font-bold text-sm text-rc-accent mb-3">Salute</h4>
        <Row l="INFORTUNI" v={user.injuries} /><Row l="NOTE" v={user.medical_notes} />
      </div>
      <button onClick={onLogout} className="w-full font-semibold text-sm py-3 rounded-xl text-rc-red" style={{ background: 'rgba(255,82,82,0.08)', border: '1.5px solid rgba(255,82,82,0.2)' }}>Esci</button>
    </div>
  )
  return (
    <div className="bg-rc-surface border border-rc-border rounded-2xl p-5">
      <h3 className="font-bold text-base text-rc-text mb-5">Modifica profilo</h3>
      <div className="flex flex-col gap-3.5">
        {[['name','Nome','text'],['age','Età','number'],['weight','Peso','number'],['km_per_week','Km/sett','number'],['shoes_model','Scarpe','text']].map(([k,l,t]) => (
          <div key={k}><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">{l.toUpperCase()}</label>
          <input type={t} className="w-full bg-rc-bg border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text" value={f[k] || ''} onChange={e => sf(p => ({...p, [k]: e.target.value}))} /></div>
        ))}
        <div><label className="font-mono text-[10px] font-bold tracking-widest text-rc-textDim block mb-2">INFORTUNI</label>
        <textarea className="w-full bg-rc-bg border-[1.5px] border-rc-border rounded-xl py-3 px-4 text-sm text-rc-text min-h-[60px]" value={f.injuries || ''} onChange={e => sf(p => ({...p, injuries: e.target.value}))} /></div>
      </div>
      <div className="flex gap-3 mt-6">
        <button onClick={() => setEd(false)} className="text-sm font-semibold py-3 px-6 rounded-xl bg-rc-surface3 text-rc-textSoft">Annulla</button>
        <button onClick={save} className="flex-1 font-bold text-sm py-3 rounded-xl bg-rc-accent text-white">Salva</button>
      </div>
    </div>
  )
}

/* ═══ MAIN APP ═══ */
export default function App() {
  const [screen, setScreen] = useState('loading')
  const [user, setUser] = useState(null)
  const [session, setSession] = useState(null)
  const [tab, setTab] = useState('home')

  useEffect(() => {
    const init = async () => {
      try {
        const s = await db.getSession()
        if (s?.user) {
          const profile = await db.getProfile(s.user.id)
          if (profile.disclaimer_accepted) {
            setUser(profile); setSession(s); setScreen('app')
          } else { setScreen('register') }
        } else { setScreen('login') }
      } catch { setScreen('login') }
    }
    init()
    const { data: { subscription } } = db.onAuthStateChange((event, s) => { setSession(s) })
    return () => subscription?.unsubscribe()
  }, [])

  const login = async (profile) => { const s = await db.getSession(); setSession(s); setUser(profile); setScreen('app') }
  const logout = async () => { await db.signOut(); setUser(null); setSession(null); setScreen('login') }

  if (screen === 'loading') return <div className="min-h-screen bg-rc-bg flex items-center justify-center"><div className="font-mono text-xs text-rc-accent" style={{ animation: 'pulse 1.5s infinite' }}>RUNCOACH AI</div></div>
  if (screen === 'register') return <Registration onComplete={login} />
  if (screen === 'login') return <Login onLogin={login} onRegister={() => setScreen('register')} />

  const tabs = [
    { id: 'home', l: 'Home', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg> },
    { id: 'plan', l: 'Piano', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg> },
    { id: 'log', l: 'Log', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg> },
    { id: 'coach', l: 'Coach', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg> },
    { id: 'news', l: 'News', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 22h16a2 2 0 002-2V4a2 2 0 00-2-2H8a2 2 0 00-2 2v16a2 2 0 01-2 2zm0 0a2 2 0 01-2-2v-9c0-1.1.9-2 2-2h2"/></svg> },
    { id: 'profile', l: 'Profilo', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> },
  ]

  return (
    <div className="bg-rc-bg min-h-screen text-rc-text font-sans">
      {/* Bottom tab bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-rc-bg2 border-t border-rc-border flex z-30" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0)' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} className="flex-1 flex flex-col items-center gap-1 py-2.5 bg-transparent border-none cursor-pointer relative transition-colors"
            style={{ color: tab === t.id ? '#FF5722' : '#5A5A72' }}>
            {tab === t.id && <div className="absolute top-0 left-1/4 right-1/4 h-0.5 rounded-sm bg-rc-accent" />}
            {t.icon}<span className="text-[10px] font-semibold">{t.l}</span>
          </button>
        ))}
      </div>

      <div className="pb-20 max-w-xl mx-auto">
        {/* Top bar */}
        <div className="px-5 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rc-accent flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="white"><path d="M13.49 5.48c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-3.6 13.9l1-4.4 2.1 2v6h2v-7.5l-2.1-2 .6-3c1.3 1.5 3.3 2.5 5.5 2.5v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-.7-1-.3 0-.5.1-.8.1L6 10v4h2V11l1.8-.7-1.6 8.1-4.9-1-.4 2 7 1.4z"/></svg>
            </div>
            <span className="font-extrabold text-base">RunCoach<span className="text-rc-accent"> AI</span></span>
          </div>
          <span className="text-sm text-rc-textSoft">Ciao, <span className="text-rc-text font-semibold">{user.name?.split(' ')[0]}</span></span>
        </div>

        <div className="px-4">
          {tab === 'home' && <div>
            <HeroSection user={user} />
            <div className="bg-rc-surface border-[1.5px] border-rc-accent rounded-2xl p-5 mb-4">
              <div className="flex justify-between items-center">
                <div>
                  <div className="font-mono text-[10px] tracking-widest text-rc-accent font-bold mb-1.5">ALLENAMENTO DI OGGI</div>
                  <div className="font-bold text-base text-rc-text">Fondo medio — 12 km</div>
                  <div className="text-sm text-rc-textSoft mt-1">Passo target: 5:15/km</div>
                </div>
                <button onClick={() => setTab('log')} className="font-bold text-sm py-2.5 px-5 rounded-xl bg-rc-accent text-white">Registra</button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 mb-4">
              <button onClick={() => setTab('coach')} className="bg-rc-surface border border-rc-border rounded-2xl p-5 text-left cursor-pointer">
                <div className="font-bold text-sm text-rc-text mb-1">Chiedi al Coach</div><div className="text-xs text-rc-textDim">Consigli, piani, analisi</div>
              </button>
              <button onClick={() => setTab('plan')} className="bg-rc-surface border border-rc-border rounded-2xl p-5 text-left cursor-pointer">
                <div className="font-bold text-sm text-rc-text mb-1">Piano AI</div><div className="text-xs text-rc-textDim">Genera o rivedi il piano</div>
              </button>
            </div>
          </div>}
          {tab === 'plan' && <TrainingPlan user={user} session={session} />}
          {tab === 'log' && <WorkoutLog user={user} session={session} />}
          {tab === 'coach' && <div style={{ height: 'calc(100vh - 150px)', minHeight: 400 }}><CoachChat user={user} session={session} /></div>}
          {tab === 'news' && <NewsFeed />}
          {tab === 'profile' && <ProfileView user={user} onUpdate={setUser} onLogout={logout} />}
        </div>
      </div>
    </div>
  )
}
