export const runtime = 'edge'

export async function POST(request) {
  try {
    const { userProfile, recentWorkouts } = await request.json()

    const authHeader = request.headers.get('authorization')
    if (!authHeader) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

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
        system: 'Sei un coach running. Rispondi SOLO con JSON valido senza markdown o backtick. Schema: {"weekTitle":"string","days":[{"day":"Lunedì","type":"string","description":"string","distance":"string","pace":"string","notes":"string"}]} con 7 giorni Lun-Dom. Riposo = type:"Riposo".',
        messages: [{
          role: 'user',
          content: `Genera piano settimanale per:
Livello: ${userProfile.level}
Obiettivo: ${userProfile.goal}
Giorni/settimana: ${userProfile.days_per_week}
Km/settimana attuali: ${userProfile.km_per_week || '?'}
Infortuni: ${userProfile.injuries || 'nessuno'}
Ultimi allenamenti: ${recentWorkouts?.slice(0, 5).map(w => `${w.type} ${w.distance}km RPE:${w.rpe}`).join(', ') || 'nessuno registrato'}`
        }],
      }),
    })

    const data = await response.json()
    return Response.json(data)
  } catch (error) {
    console.error('Plan API error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
