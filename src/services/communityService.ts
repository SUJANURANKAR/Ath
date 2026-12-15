import { supabase } from '../lib/supabase'
import type { CommunityPost } from '../types/database'

export interface Community { id: string; community_name: string; created_by: string; created_at: string }
export interface CommunityPostWithAuthor extends CommunityPost { author_name: string }

export async function listCommunities(): Promise<Community[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('communities').select('*').order('community_name')
  if (error) throw error
  return data ?? []
}

export async function createCommunity(name: string, creatorId: string): Promise<Community> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('communities').insert({ community_name: name.trim(), created_by: creatorId }).select('*').single()
  if (error) throw error
  return data
}

export async function listCommunityPosts(communityId: string): Promise<CommunityPostWithAuthor[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('community_posts').select('*').eq('community_id', communityId).order('created_at', { ascending: false })
  if (error) throw error
  const posts = data ?? []
  if (!posts.length) return []
  const ids = [...new Set(posts.map((post) => post.author_id))]
  const { data: profiles, error: profileError } = await supabase.from('profiles').select('id, full_name').in('id', ids)
  if (profileError) throw profileError
  const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]))
  return posts.map((post) => ({ ...post, author_name: names.get(post.author_id) ?? 'Athlete' }))
}

export async function createCommunityPost(communityId: string, authorId: string, body: string): Promise<CommunityPost> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('community_posts').insert({ community_id: communityId, author_id: authorId, body: body.trim() }).select('*').single()
  if (error) throw error
  return data
}

export async function deleteOwnCommunityPost(postId: string, authorId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('community_posts').delete().eq('id', postId).eq('author_id', authorId)
  if (error) throw error
}
