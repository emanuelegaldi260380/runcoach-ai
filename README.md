# RunCoach AI

Coach di running basato su intelligenza artificiale con news aggregate e piani personalizzati.

## Architettura

```
Frontend (Next.js su Vercel)
    ↓
API Routes (Vercel Edge Functions)
    ↓
Supabase (PostgreSQL + Auth)    ←→    Anthropic API (Claude)
    ↓
Vercel Cron (news ogni 2h)      ←→    NewsAPI.org
```

## Stack

- **Frontend**: Next.js 14 + React 18 + Tailwind CSS
- **Database**: Supabase (PostgreSQL + Row Level Security)
- **Auth**: Supabase Auth (email/password)
- **AI Coach**: Claude via Anthropic API (proxied server-side)
- **News**: NewsAPI.org + curazione AI con Claude
- **Deploy**: Vercel (free tier)

---

## Deploy in 4 step

### STEP 1 — Crea il progetto Supabase (5 min)

1. Vai su [supabase.com](https://supabase.com) e crea un account gratuito
2. Crea un nuovo progetto (scegli una region EU per latenza bassa)
3. Attendi che il progetto sia pronto (~2 minuti)
4. Vai su **SQL Editor** nel menu a sinistra
5. Copia e incolla tutto il contenuto di `supabase-schema.sql`
6. Clicca **Run** — questo crea tutte le tabelle, le policy di sicurezza e i trigger
7. Vai su **Settings → API** e copia:
   - `Project URL` (es. `https://abc123.supabase.co`)
   - `anon public` key
   - `service_role` key (questa è segreta, non esporla mai nel frontend)

### STEP 2 — Ottieni le API key (2 min)

**Anthropic (obbligatorio):**
1. Vai su [console.anthropic.com](https://console.anthropic.com)
2. Crea una API key
3. Copia il valore `sk-ant-...`

**NewsAPI (opzionale, per le news reali):**
1. Vai su [newsapi.org](https://newsapi.org)
2. Registrati (gratis, 100 richieste/giorno)
3. Copia la API key

### STEP 3 — Pusha su GitHub (2 min)

```bash
# Nella cartella del progetto
cd runcoach-ai
git init
git add .
git commit -m "RunCoach AI - initial commit"
git branch -M main
git remote add origin https://github.com/TUO-USERNAME/runcoach-ai.git
git push -u origin main
```

### STEP 4 — Deploy su Vercel (3 min)

1. Vai su [vercel.com/new](https://vercel.com/new)
2. Seleziona il repo `runcoach-ai` da GitHub
3. Vercel rileva automaticamente Next.js
4. Nella sezione **Environment Variables** aggiungi:

| Variabile | Valore |
|-----------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://abc123.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | la anon key da Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | la service_role key da Supabase |
| `ANTHROPIC_API_KEY` | `sk-ant-...` |
| `NEWS_API_KEY` | la key da NewsAPI (opzionale) |
| `CRON_SECRET` | una stringa random (es. `mio-segreto-cron-xyz`) |

5. Clicca **Deploy**
6. In ~60 secondi il sito è live su `https://runcoach-ai.vercel.app`

---

## Dominio personalizzato

Dopo il deploy, in Vercel:
1. Vai su **Settings → Domains**
2. Aggiungi il tuo dominio (es. `runcoach.ai`)
3. Segui le istruzioni per configurare i DNS

---

## Struttura progetto

```
runcoach-ai/
├── src/
│   ├── app/
│   │   ├── layout.js          # Root layout
│   │   ├── page.js            # Entry point
│   │   ├── globals.css        # Stili globali + Tailwind
│   │   └── api/
│   │       ├── coach/route.js  # Proxy Claude per coaching
│   │       ├── plan/route.js   # Proxy Claude per piani
│   │       └── news/route.js   # Aggregazione + curazione news
│   ├── components/
│   │   └── App.jsx            # App principale (tutti i componenti)
│   └── lib/
│       ├── supabase.js        # Client Supabase
│       └── db.js              # Tutte le query al database
├── supabase-schema.sql        # Schema DB (da eseguire in Supabase)
├── vercel.json                # Cron job per news ogni 2h
├── tailwind.config.js
├── next.config.js
├── package.json
└── .env.example               # Template variabili d'ambiente
```

## Database — Tabelle

| Tabella | Descrizione |
|---------|-------------|
| `profiles` | Profilo utente completo (fisico, running, salute, disclaimer) |
| `workouts` | Storico allenamenti con metriche |
| `training_plans` | Piani settimanali generati dall'AI |
| `chat_messages` | Cronologia conversazioni con il coach |
| `news` | News aggregate e curate dall'AI |

Tutte le tabelle hanno **Row Level Security**: ogni utente vede solo i propri dati.

## Sviluppo locale

```bash
# Clona il repo
git clone https://github.com/TUO-USERNAME/runcoach-ai.git
cd runcoach-ai

# Installa dipendenze
npm install

# Crea .env.local con le variabili (copia da .env.example)
cp .env.example .env.local
# Modifica .env.local con i tuoi valori

# Avvia dev server
npm run dev

# Apri http://localhost:3000
```

## Prossimi sviluppi

- [ ] Integrazione OAuth Strava (import automatico allenamenti)
- [ ] Integrazione Garmin Connect
- [ ] Push notification per allenamenti del giorno
- [ ] Grafici progressi (km, passo, FC nel tempo)
- [ ] Piano di gara specifico con countdown
- [ ] Export PDF del piano settimanale
- [ ] Community / social feed tra runner
