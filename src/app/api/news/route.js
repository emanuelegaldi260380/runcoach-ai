import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'edge'

// GET: fetch news from DB for frontend
export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const category = searchParams.get('category')
  const limit = parseInt(searchParams.get('limit') || '20')

  const supabase = getSupabaseAdmin()
  let query = supabase
    .from('news')
    .select('*')
    .order('published_at', { ascending: false })
    .limit(limit)

  if (category && category !== 'TUTTO') {
    query = query.eq('category', category)
  }

  const { data, error } = await query
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}

// POST: trigger news aggregation (call from Vercel Cron)
export async function POST(request) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const supabase = getSupabaseAdmin()
    const articles = []

    // 1. Fetch from NewsAPI
    if (process.env.NEWS_API_KEY) {
      const keywords = ['running', 'maratona', 'trail running', 'corsa']
      for (const kw of keywords) {
        try {
          const res = await fetch(
            `https://newsapi.org/v2/everything?q=${encodeURIComponent(kw)}&language=it&sortBy=publishedAt&pageSize=5`,
            { headers: { 'X-Api-Key': process.env.NEWS_API_KEY } }
          )
          const data = await res.json()
          if (data.articles) {
            articles.push(...data.articles.map(a => ({
              title: a.title,
              source_name: a.source?.name || 'Unknown',
              source_url: a.url,
              image_url: a.urlToImage,
              published_at: a.publishedAt,
            })))
          }
        } catch (e) { console.error(`NewsAPI error for ${kw}:`, e) }
      }
    }

    // 2. Curate with Claude — categorize and score
    if (articles.length > 0) {
      const titles = articles.map((a, i) => `${i}: ${a.title}`).join('\n')

      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 1024,
          system: 'Categorizza le news di running. Rispondi SOLO con JSON: [{"index":0,"category":"GARA|GEAR|SCIENZA|NUTRIZIONE|TRAIL|COMMUNITY","relevance":0.0-1.0,"is_hot":true|false,"summary":"breve summary in italiano"}]. Filtra le notizie non pertinenti al running (relevance < 0.3).',
          messages: [{ role: 'user', content: titles }],
        }),
      })

      const aiData = await res.json()
      const text = aiData.content?.map(c => c.text || '').join('') || '[]'
      const clean = text.replace(/```json|```/g, '').trim()

      try {
        const curated = JSON.parse(clean)

        for (const item of curated) {
          if (item.relevance < 0.3) continue
          const article = articles[item.index]
          if (!article) continue

          const { error } = await supabase.from('news').upsert({
            title: article.title,
            summary: item.summary,
            category: item.category,
            source_name: article.source_name,
            source_url: article.source_url,
            image_url: article.image_url,
            published_at: article.published_at,
            relevance_score: item.relevance,
            is_hot: item.is_hot,
          }, { onConflict: 'source_url' })

          if (error) console.error('Insert error:', error)
        }
      } catch (e) {
        console.error('AI parse error:', e)
      }
    }

    return Response.json({ ok: true, processed: articles.length })
  } catch (error) {
    console.error('News aggregation error:', error)
    return Response.json({ error: error.message }, { status: 500 })
  }
}
