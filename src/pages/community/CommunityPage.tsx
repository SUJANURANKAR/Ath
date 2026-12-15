import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { MessageCircle, Plus, Send, Trash2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { createCommunity, createCommunityPost, deleteOwnCommunityPost, listCommunities, listCommunityPosts, type Community, type CommunityPostWithAuthor } from '../../services/communityService'

export default function CommunityPage(){
 const {user}=useAuth()
 const [communities,setCommunities]=useState<Community[]>([])
 const [selectedId,setSelectedId]=useState('')
 const [posts,setPosts]=useState<CommunityPostWithAuthor[]>([])
 const [communityName,setCommunityName]=useState('')
 const [body,setBody]=useState('')
 const [showCreate,setShowCreate]=useState(false)
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const refreshCommunities=useCallback(async()=>{const rows=await listCommunities();setCommunities(rows);setSelectedId(current=>current||rows[0]?.id||'')},[])
 const refreshPosts=useCallback(async()=>{if(!selectedId){setPosts([]);return}setPosts(await listCommunityPosts(selectedId))},[selectedId])
 useEffect(()=>{let active=true;refreshCommunities().catch((e:unknown)=>{if(active)setError(e instanceof Error?e.message:'Unable to load communities')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[refreshCommunities])
 useEffect(()=>{let active=true;if(selectedId)refreshPosts().catch((e:unknown)=>{if(active)setError(e instanceof Error?e.message:'Unable to load posts')});else setPosts([]);return()=>{active=false}},[refreshPosts,selectedId])
 async function submitCommunity(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!user)return;setBusy(true);setError('');try{const created=await createCommunity(communityName,user.id);setCommunityName('');setShowCreate(false);await refreshCommunities();setSelectedId(created.id)}catch(x){setError(x instanceof Error?x.message:'Unable to create community')}finally{setBusy(false)}}
 async function submitPost(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!user||!selectedId)return;setBusy(true);setError('');try{await createCommunityPost(selectedId,user.id,body);setBody('');await refreshPosts()}catch(x){setError(x instanceof Error?x.message:'Unable to publish post')}finally{setBusy(false)}}
 async function removePost(post:CommunityPostWithAuthor){if(!user||!window.confirm('Delete this post?'))return;setBusy(true);setError('');try{await deleteOwnCommunityPost(post.id,user.id);await refreshPosts()}catch(x){setError(x instanceof Error?x.message:'Unable to delete post')}finally{setBusy(false)}}
 const selected=communities.find(c=>c.id===selectedId)
 return <><section className="page-heading"><div><div className="eyebrow">CONNECT & SHARE</div><h1>Community</h1><p>Join sports communities and share updates with players.</p></div><button className="button-primary" onClick={()=>setShowCreate(v=>!v)}><Plus size={16}/> Create community</button></section>
 {error&&<p className="form-error" role="alert">{error}</p>}
 {showCreate&&<form className="content-card auth-form feature-form" onSubmit={submitCommunity}><h2>Start a community</h2><label>Community name<input required maxLength={100} value={communityName} onChange={e=>setCommunityName(e.target.value)} placeholder="e.g. Bengaluru Football Club"/></label><button className="button-primary" disabled={busy}>Create community</button></form>}
 {loading?<div className="content-card empty-panel">Loading communities…</div>:<div className="community-layout"><aside className="content-card community-list"><h2>Communities</h2>{communities.map(c=><button key={c.id} className={selectedId===c.id?'community-choice selected':'community-choice'} onClick={()=>setSelectedId(c.id)}><MessageCircle size={16}/><span>{c.community_name}</span></button>)}{!communities.length&&<p className="muted-note">No communities yet. Create one to start a conversation.</p>}</aside><section className="community-feed"><div className="content-card community-feed-heading"><h2>{selected?.community_name??'Community feed'}</h2><p>Share news, arrange games and connect with players.</p></div>{selectedId&&<form className="content-card post-composer" onSubmit={submitPost}><label htmlFor="community-post-body">Write a post</label><textarea id="community-post-body" rows={3} maxLength={2000} required value={body} onChange={e=>setBody(e.target.value)} placeholder="What's happening in your sports community?"/><button className="button-primary" disabled={busy}><Send size={15}/> Publish post</button></form>}{posts.map(post=><article className="content-card community-post" key={post.id}><div className="post-meta"><div><b>{post.author_name}</b><small>{new Date(post.created_at).toLocaleString()}</small></div>{post.author_id===user?.id&&<button className="post-delete" aria-label="Delete post" disabled={busy} onClick={()=>void removePost(post)}><Trash2 size={16}/></button>}</div><p>{post.body}</p></article>)}{selectedId&&!posts.length&&<div className="content-card empty-panel"><MessageCircle/><b>No posts yet</b><span>Be the first to share something with this community.</span></div>}</section></div>}
 </>
}
