import { getSupabaseClient } from './supabase'

// ─── AUTH ───
export async function signUp(email, password, name) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name } },
  })
  if (error) throw error
  return data
}

export async function signIn(email, password) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signOut() {
  const supabase = getSupabaseClient()
  await supabase.auth.signOut()
}

export async function getSession() {
  const supabase = getSupabaseClient()
  const { data: { session } } = await supabase.auth.getSession()
  return session
}

export function onAuthStateChange(callback) {
  const supabase = getSupabaseClient()
  return supabase.auth.onAuthStateChange(callback)
}

// ─── PROFILE ───
export async function getProfile(userId) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single()
  if (error) throw error
  return data
}

export async function updateProfile(userId, updates) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function completeOnboarding(userId, profileData) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('profiles')
    .update({
      ...profileData,
      disclaimer_accepted: true,
      disclaimer_accepted_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select()
    .single()
  if (error) throw error
  return data
}

// ─── WORKOUTS ───
export async function getWorkouts(userId, limit = 50) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('workouts')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data || []
}

export async function addWorkout(userId, workout) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('workouts')
    .insert({ user_id: userId, ...workout })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteWorkout(workoutId) {
  const supabase = getSupabaseClient()
  const { error } = await supabase
    .from('workouts')
    .delete()
    .eq('id', workoutId)
  if (error) throw error
}

// ─── TRAINING PLANS ───
export async function getActivePlan(userId) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('training_plans')
    .select('*')
    .eq('user_id', userId)
    .eq('is_active', true)
    .order('generated_at', { ascending: false })
    .limit(1)
    .single()
  if (error && error.code !== 'PGRST116') throw error // PGRST116 = no rows
  return data
}

export async function savePlan(userId, planData) {
  const supabase = getSupabaseClient()
  // Deactivate old plans
  await supabase
    .from('training_plans')
    .update({ is_active: false })
    .eq('user_id', userId)

  const { data, error } = await supabase
    .from('training_plans')
    .insert({
      user_id: userId,
      week_title: planData.weekTitle,
      plan_data: planData,
      is_active: true,
    })
    .select()
    .single()
  if (error) throw error
  return data
}

// ─── CHAT ───
export async function getChatHistory(userId, limit = 40) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(limit)
  if (error) throw error
  return data || []
}

export async function addChatMessage(userId, role, content) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('chat_messages')
    .insert({ user_id: userId, role, content })
    .select()
    .single()
  if (error) throw error
  return data
}

// ─── NEWS ───
export async function getNews(category = null, limit = 20) {
  const supabase = getSupabaseClient()
  let query = supabase
    .from('news')
    .select('*')
    .order('published_at', { ascending: false })
    .limit(limit)

  if (category && category !== 'TUTTO') {
    query = query.eq('category', category)
  }

  const { data, error } = await query
  if (error) throw error
  return data || []
}

// ─── AI API CALLS (via server proxy) ───
export async function callCoachAPI(messages, userProfile, recentWorkouts, token) {
  const res = await fetch('/api/coach', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({ messages, userProfile, recentWorkouts }),
  })
  return res.json()
}

export async function generatePlanAPI(userProfile, recentWorkouts, token) {
  const res = await fetch('/api/plan', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({ userProfile, recentWorkouts }),
  })
  return res.json()
}
