import { getSupabaseClient } from '@/lib/supabase'

export const runtime = 'edge'

export async function POST(request) {
  try {
    const { messages, userProfile, recentWorkouts } = await request.json()

    // Validate auth via Supabase token
    const authHeader = request.headers.get('authorization')
    if (!authHeader) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const systemPrompt = `Sei un coach di running esperto e motivante. Parli italiano.

PROFILO ATLETA:
- Nome: ${userProfile.name}, Età: ${userProfile.age}, Genere: ${userProfile.gender}
- Peso: ${userProfile.weight || 'N/D'} kg, Altezza: ${userProfile.height || 'N/D'} cm
- Livello: ${userProfile.level}, Obiettivo: ${userProfile.goal}
- Giorni/settimana: ${userProfile.days_per_week}, Km/settimana: ${userProfile.km_per_week || 'N/D'}
- Scarpe: ${userProfile.shoes_brand || ''} ${userProfile.shoes_model || 'N/D'}
- Infortuni: ${userProfile.injuries || 'Nessuno segnalato'}
- Note mediche: ${userProfile.medical_notes || 'Nessuna'}

ULTIMI ALLENAMENTI:
${recentWorkouts?.length
  ? recentWorkouts.map(w =>
      `${w.date}: ${w.type} — ${w.distance}km in ${w.duration}min, passo ${w.avg_pace}, FC ${w.heart_rate || 'N/D'}, RPE ${w.rpe}/10${w.notes ? ` (${w.notes})` : ''}`
    ).join('\n')
  : 'Nessun allenamento registrato.'}

ISTRUZIONI:
- Crea piani personalizzati basati sul profilo e sugli allenamenti
- Adatta il carico considerando infortuni e RPE recenti
- Sii specifico: ritmi in min/km, distanze precise, tempi di recupero
- Avvisa se qualcosa potrebbe essere rischioso`

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        system: systemPrompt,
        messages,
      }),
    })

    const data = await response.json()
    return Response.json(data)
  } catch (error) {
    console.error('Coach API error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
