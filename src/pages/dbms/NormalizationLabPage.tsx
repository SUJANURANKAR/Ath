import { useCallback, useEffect, useState } from 'react'
import { Database, RefreshCw, Plus, Pencil, Trash2, Search, Table2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'

const tables = ['profiles','sports','venues','courts','bookings','communities','community_members','community_posts','teams','team_members','team_join_requests','tournaments','tournament_registrations','tournament_member_consents','tournament_sports','tournament_venues','matches','reviews','player_availability','player_sport_preferences']
const initialDocument = JSON.stringify({ playerId: 'P101', name: 'Asha', sports: ['Cricket', 'Football'], availability: { day: 'Saturday', from: '09:00' }, skillLevel: 'Intermediate' }, null, 2)

export default function NormalizationLabPage() {
  const [table, setTable] = useState('sports')
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [columns, setColumns] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [collection, setCollection] = useState('players')
  const [documents, setDocuments] = useState<Record<string, any>[]>([])
  const [json, setJson] = useState(initialDocument)
  const [editing, setEditing] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState('')

  const loadTable = useCallback(async () => {
    if (!supabase) return
    setLoading(true); setError('')
    const result = await (supabase as any).from(table).select('*').limit(30)
    if (result.error) setError(result.error.message)
    else { setRows(result.data ?? []); setColumns(result.data?.[0] ? Object.keys(result.data[0]) : []) }
    setLoading(false)
  }, [table])

  const loadDocuments = useCallback(async () => {
    if (!supabase) return
    const result = await (supabase as any).from('dbms_lab_documents').select('*').eq('collection_name', collection).order('created_at', { ascending: false }).limit(100)
    if (result.error) setError(result.error.message)
    else setDocuments(result.data ?? [])
  }, [collection])

  useEffect(() => { void loadTable() }, [loadTable])
  useEffect(() => { void loadDocuments() }, [loadDocuments])

  async function saveDocument() {
    if (!supabase) return
    setMessage(''); setError('')
    let parsed: Record<string, unknown>
    try { parsed = JSON.parse(json); if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new Error('Document must be a JSON object.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Invalid JSON'); return }
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setError('Please sign in again.'); return }
    const result = editing
      ? await (supabase as any).from('dbms_lab_documents').update({ document: parsed, updated_at: new Date().toISOString() }).eq('id', editing).select().single()
      : await (supabase as any).from('dbms_lab_documents').insert({ owner_id: user.id, collection_name: collection, document: parsed }).select().single()
    if (result.error) setError(result.error.message)
    else { setMessage(editing ? 'Document updated in the database.' : 'Document inserted into the database.'); setEditing(null); setJson(initialDocument); await loadDocuments() }
  }

  async function deleteDocument(id: string) {
    if (!supabase) return
    const result = await (supabase as any).from('dbms_lab_documents').delete().eq('id', id).select()
    if (result.error) setError(result.error.message)
    else { setMessage('Document deleted.'); await loadDocuments() }
  }

  function editDocument(doc: Record<string, any>) {
    setEditing(doc.id); setJson(JSON.stringify(doc.document, null, 2)); setMessage('')
  }

  return <div className="normalization-lab">
    <div className="page-heading"><div><div className="eyebrow">ATHLETIQ / DATABASE PRACTICAL</div><h1>Interactive DBMS Lab</h1><p>Explore live AthletiQ records and perform document CRUD operations.</p></div><span className="norm-heading-tag"><Database size={15}/> Live database</span></div>
    <section className="content-card">
      <div className="norm-section-heading"><div><span className="eyebrow">NORMALIZATION / RELATIONAL DATABASE</span><h2>Live AthletiQ table explorer</h2><p>Read actual rows from the selected production table. This explorer is read-only to protect application data.</p></div><button className="button-secondary" onClick={() => void loadTable()}><RefreshCw size={14}/> Refresh</button></div>
      <label className="dbms-field">Select actual table<select value={table} onChange={e => setTable(e.target.value)}>{tables.map(t => <option key={t}>{t}</option>)}</select></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading ? <p>Loading live rows…</p> : <><p className="mongo-explanation">{rows.length} row(s) shown (maximum 30). Columns: {columns.join(', ') || 'No rows visible under current access policies.'}</p>
      <div className="norm-table-scroll"><table className="norm-data-table"><thead><tr>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={String(r.id ?? i)}>{columns.map(c=><td key={c}>{typeof r[c] === 'object' && r[c] !== null ? JSON.stringify(r[c]) : String(r[c] ?? '—')}</td>)}</tr>)}</tbody></table></div></>}
      <div className="norm-result-note">Normalization walkthroughs explain decomposition; this section displays real AthletiQ data. No production table is modified here.</div>
    </section>
    <section className="content-card">
      <div className="norm-section-heading"><div><span className="eyebrow">NOSQL-STYLE DOCUMENT STORE / POSTGRESQL JSONB</span><h2><Database size={18}/> Document CRUD playground</h2><p>Documents are saved in a dedicated JSONB table in your AthletiQ Supabase database, scoped to your signed-in account.</p></div></div>
      <label className="dbms-field">Collection name<input value={collection} onChange={e => setCollection(e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0,80))}/></label>
      <label className="dbms-field">Document (JSON)<textarea rows={10} value={json} onChange={e => setJson(e.target.value)} spellCheck={false}/></label>
      <div className="mongo-tabs"><button className="active" onClick={() => void saveDocument()}><Plus size={14}/>{editing ? 'Save update' : 'Insert document'}</button>{editing && <button onClick={() => {setEditing(null);setJson(initialDocument)}}>Cancel edit</button>}<button onClick={() => {setFilter('');void loadDocuments()}}><Search size={14}/> Show all documents</button></div>
      {message && <p className="norm-result-note">{message}</p>}{error && <p className="form-error" role="alert">{error}</p>}
      <div className="norm-section-heading"><div><h2>Query output — {collection || 'unnamed collection'}</h2><p>{documents.length} document(s)</p></div><button className="button-secondary" onClick={() => void loadDocuments()}><RefreshCw size={14}/> Refresh</button></div>
      {documents.map(doc=><article className="mongo-document-preview" key={doc.id}><div className="norm-table-heading"><strong><Table2 size={14}/> {doc.document?.name || doc.document?.playerId || 'Document'}</strong><span>{doc.id}</span></div><pre>{JSON.stringify(doc.document,null,2)}</pre><div className="mongo-tabs"><button onClick={()=>editDocument(doc)}><Pencil size={14}/> Update</button><button onClick={()=>void deleteDocument(doc.id)}><Trash2 size={14}/> Delete</button></div></article>)}
      <div className="norm-result-note">This is a working document database demonstration using PostgreSQL JSONB. It is not a MongoDB server or MongoDB wire-protocol connection.</div>
    </section>
  </div>
}
