import { useCallback, useEffect, useState } from 'react'
import { Database, RefreshCw, Plus, Pencil, Trash2, Search, Table2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'

const tables = ['profiles','sports','venues','courts','bookings','communities','community_members','community_posts','teams','team_members','team_join_requests','tournaments','tournament_registrations','tournament_member_consents','tournament_sports','tournament_venues','matches','reviews','player_availability','player_sport_preferences']
const normalForms = ['UNF','1NF','2NF','3NF','BCNF','4NF','5NF'] as const
const primaryKeys: Record<string,string[]> = {
  profiles:['id'], sports:['id'], venues:['id'], courts:['id'], bookings:['id'],
  communities:['id'], community_members:['community_id','player_id'], community_posts:['id'],
  teams:['id'], team_members:['team_id','player_id'], team_join_requests:['id'],
  tournaments:['id'], tournament_registrations:['id'], tournament_member_consents:['registration_id','player_id'],
  tournament_sports:['tournament_id','sport_id'], tournament_venues:['tournament_id','venue_id'],
  matches:['id'], reviews:['id'], player_availability:['id'], player_sport_preferences:['player_id','sport_id']
}
const foreignKeyNotes: Record<string,string[]> = {
  profiles:['id → auth.users.id'],
  venues:['owner_id → profiles.id'],
  courts:['venue_id → venues.id','sport_id → sports.id'],
  bookings:['court_id → courts.id','player_id → profiles.id'],
  communities:['created_by → profiles.id','sport_id → sports.id'],
  community_members:['community_id → communities.id','player_id → profiles.id'],
  community_posts:['community_id → communities.id','author_id → profiles.id'],
  teams:['captain_id → profiles.id','sport_id → sports.id','community_id → communities.id','tournament_id → tournaments.id'],
  team_members:['team_id → teams.id','player_id → profiles.id'],
  team_join_requests:['team_id → teams.id','player_id → profiles.id','reviewed_by → profiles.id'],
  tournaments:['created_by → profiles.id','sport_id → sports.id','venue_id → venues.id'],
  tournament_registrations:['tournament_id → tournaments.id','team_id → teams.id'],
  tournament_member_consents:['registration_id → tournament_registrations.id','player_id → profiles.id'],
  tournament_sports:['tournament_id → tournaments.id','sport_id → sports.id'],
  tournament_venues:['tournament_id → tournaments.id','venue_id → venues.id'],
  matches:['tournament_id → tournaments.id','sport_id → sports.id','venue_id → venues.id','home_team_id / away_team_id → teams.id'],
  reviews:['player_id → profiles.id','venue_id → venues.id'],
  player_availability:['player_id → profiles.id'],
  player_sport_preferences:['player_id → profiles.id','sport_id → sports.id']
}
function describeStage(form: string, table: string, columns: string[], rows: Record<string,unknown>[]) {
  const pk = primaryKeys[table] ?? ['id']
  const arrays = columns.filter(col => rows.some(row => Array.isArray(row[col]) || (row[col] !== null && typeof row[col] === 'object')))
  const composite = pk.length > 1
  const fks = foreignKeyNotes[table] ?? []
  const examples = rows.slice(0,3).map(row => pk.map(key => String(row[key] ?? '—')).join(' + ')).join('; ')
  const common = `Selected live table: public.${table}. The preview uses up to 30 rows currently visible to your signed-in account.`
  if (form === 'UNF') return { title: `${table} — Unnormalized Form review`, rule:'A relation is unnormalized when a field contains a repeating group or multiple values instead of one atomic value.', issue: arrays.length ? `Potential non-atomic columns detected in the loaded rows: ${arrays.join(', ')}. Review these array/JSON values for repeating groups.` : `No array or JSON-valued columns were detected in the loaded sample. The table can still be assessed for repeating groups using its full business rules.`, deps:[common, `Primary key defined in AthletiQ schema: (${pk.join(', ')})`, arrays.length ? `Columns requiring 1NF review: ${arrays.join(', ')}` : 'No multi-valued fields detected in the loaded sample.'] }
  if (form === '1NF') return { title: `${table} — First Normal Form (1NF)`, rule:'Each field should contain one atomic value and each row should be uniquely identifiable.', issue: arrays.length ? `The selected sample contains array/JSON columns (${arrays.join(', ')}); these need review or decomposition if they represent repeating values.` : 'The loaded scalar columns appear atomic. Confirm that each attribute stores one value and that repeating groups are not embedded in text.', deps:[common, `Primary key: (${pk.join(', ')})`, `Sample key values: ${examples || 'No rows visible'}`] }
  if (form === '2NF') return { title: `${table} — Second Normal Form (2NF)`, rule:'The relation must be in 1NF, and every non-key attribute must depend on the whole candidate key.', issue: composite ? `This table has a composite primary key (${pk.join(', ')}). Check whether any non-key attribute depends on only part of that key.` : 'The declared primary key is a single column. Partial dependency on a proper subset of that key cannot occur; 2NF still assumes 1NF.', deps:[common, `Primary key: (${pk.join(', ')})`, composite ? 'Check partial dependencies against the business functional dependencies; the key definition alone cannot prove their absence.' : 'Single-attribute primary key: no partial-key dependency is possible.', ...fks.slice(0,4)] }
  if (form === '3NF') return { title: `${table} — Third Normal Form (3NF)`, rule:'The relation must be in 2NF; non-key attributes must not depend transitively on a candidate key.', issue:'Review whether any non-key attribute determines another non-key attribute. Foreign keys show related entities that are stored separately, but they do not alone prove 3NF.', deps:[common, `Primary key: (${pk.join(', ')})`, ...fks.slice(0,5), 'A complete 3NF proof requires the table’s functional dependencies and candidate keys.'] }
  if (form === 'BCNF') return { title: `${table} — Boyce-Codd Normal Form (BCNF)`, rule:'For every non-trivial functional dependency X → Y, X must be a superkey.', issue:'The primary key is known from the schema. BCNF cannot be certified from sample rows alone; check every determinant in the business rules.', deps:[common, `Declared primary key: (${pk.join(', ')})`, 'Verify each non-trivial determinant is a superkey. No unsupported BCNF pass/fail claim is made.'] }
  if (form === '4NF') return { title: `${table} — Fourth Normal Form (4NF)`, rule:'The relation must be in BCNF and contain no non-trivial multivalued dependency unless its determinant is a superkey.', issue: arrays.length ? `Array/JSON columns detected: ${arrays.join(', ')}. Check whether these represent independent multi-valued facts.` : 'No array/JSON columns were detected in the loaded sample. Independent multivalued dependencies still require business-rule analysis.', deps:[common, `Primary key: (${pk.join(', ')})`, 'Check for independent multivalued facts; a row sample cannot prove their absence.', ...fks.slice(0,4)] }
  return { title: `${table} — Fifth Normal Form (5NF)`, rule:'Every non-trivial join dependency must be implied by candidate keys; decomposition must be lossless.', issue:'5NF requires proof of join dependencies and lossless reconstruction. A table selection alone cannot establish that proof.', deps:[common, `Primary key: (${pk.join(', ')})`, ...fks.slice(0,4), 'Test whether a proposed decomposition rejoins without spurious or missing tuples.'] }
}

const initialDocument = JSON.stringify({ playerId: 'P101', name: 'Asha', sports: ['Cricket', 'Football'], availability: { day: 'Saturday', from: '09:00' }, skillLevel: 'Intermediate' }, null, 2)

function TablePreview({ table }: { table: typeof forms[number]['tables'][number] }) {
  return <div className="norm-table-card"><div className="norm-table-heading"><strong><Table2 size={14} /> {table.name}</strong><span>{table.key}</span></div><div className="norm-table-scroll"><table className="norm-data-table"><thead><tr>{table.cols.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{table.rows.length ? table.rows.map((row, i) => <tr key={i}>{row.map((v, j) => <td key={j}>{v}</td>)}</tr>) : <tr><td colSpan={table.cols.length}>Live schema columns shown. Select this table in the Live AthletiQ table explorer below to load its actual records.</td></tr>}</tbody></table></div></div>
}

export default function NormalizationLabPage() {
  const [active, setActive] = useState('UNF')
  const stage = describeStage(active, table, columns, rows)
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
  const [tableSearch, setTableSearch] = useState('')
  const matchingTables = tables.filter(name => name.toLowerCase().includes(tableSearch.trim().toLowerCase()))
  const visibleRows = rows.filter(row => !tableSearch.trim() || Object.values(row).some(value => (typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? '')).toLowerCase().includes(tableSearch.trim().toLowerCase())))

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
    <section className="norm-intro-card"><div className="norm-intro-icon"><Database size={22}/></div><div><strong>Normalization walkthrough</strong><p>Move through UNF, 1NF, 2NF, 3NF, BCNF, 4NF and 5NF to see the rules, dependencies and resulting table structures.</p></div></section>
    <section className="content-card norm-stage-panel"><div className="norm-section-heading"><div><span className="eyebrow">LEARNING PATH</span><h2>Select a normal form</h2><p>Choose a normal form or search any of the 20 live AthletiQ tables to inspect its schema and records below.</p></div><span>{normalForms.indexOf(active as typeof normalForms[number])+1} / {normalForms.length}</span></div><div className="norm-stage-track">{normalForms.map((form,i)=><button key={form} className={'norm-stage-button '+(form===active?'active':i<normalForms.indexOf(active as typeof normalForms[number])?'complete':'')} onClick={()=>setActive(form)} type="button"><span>{form}</span></button>)}</div><div className="norm-inline-table-search"><label htmlFor="norm-table-search">SEARCH ATHLETIQ TABLES</label><div className="norm-live-search"><Search size={17}/><input id="norm-table-search" value={tableSearch} onChange={e=>setTableSearch(e.target.value)} placeholder="Search profiles, teams, venues, bookings…"/></div><div className="norm-table-picker-grid">{matchingTables.map(name=><button type="button" key={name} className={table===name?'active':''} onClick={()=>{setTable(name);setTableSearch('')}}><Table2 size={13}/>{name}</button>)}</div><span className="norm-table-search-hint">{matchingTables.length} of 20 tables shown · Select a table to load its real records in Resulting table structure.</span></div></section>
    <section className="content-card norm-detail-card"><span className="eyebrow">NORMAL FORM {active}</span><h2>{stage.title}</h2><div className="norm-rule-box"><strong>Rule</strong><p>{stage.rule}</p></div><div className="norm-issue-box"><strong>Problem being solved</strong><p>{stage.issue}</p></div><div className="norm-dependencies"><strong>Functional / multivalued dependencies and assumptions</strong>{stage.deps.map(d=><code key={d}>{d}</code>)}</div></section>
    <section className="content-card norm-decomposition-card"><div className="norm-section-heading"><div><span className="eyebrow">RELATION SCHEMAS</span><h2>Resulting table structure</h2><p>Selected live table: <strong>{table}</strong> · Stage: <strong>{active}</strong></p></div><button className="button-secondary" onClick={()=>void loadTable()}><RefreshCw size={14}/> Refresh data</button></div><div className="norm-tables"><div className="norm-live-stage-table"><div className="norm-table-heading"><strong><Table2 size={14}/> {table} — live rows for {active}</strong><span>{rows.length} loaded</span></div>{columns.length>0?<div className="norm-table-scroll"><table className="norm-data-table"><thead><tr>{columns.map(col=><th key={col}>{col}</th>)}</tr></thead><tbody>{visibleRows.map((row,index)=><tr key={String(row.id??index)}>{columns.map(col=><td key={col}>{typeof row[col]==='object'&&row[col]!==null?JSON.stringify(row[col]):String(row[col]??'—')}</td>)}</tr>)}</tbody></table></div>:<p className="mongo-explanation">Select a table above to load its live schema and records.</p>}</div></div><p className="norm-result-note">The selected table’s live records are used throughout this normalization stage. Read-only production data; no records are changed.</p></section>
    <section className="content-card">
      <div className="norm-section-heading"><div><span className="eyebrow">NOSQL-STYLE DOCUMENT STORE / POSTGRESQL JSONB</span><h2><Database size={18}/> Document CRUD playground</h2><p>Documents are saved in a dedicated JSONB table in your AthletiQ Supabase database, scoped to your signed-in account.</p></div></div>
      <label className="dbms-field">Collection name<input value={collection} onChange={e => setCollection(e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0,80))}/></label>
      <label className="dbms-field">Document (JSON)<textarea rows={10} value={json} onChange={e => setJson(e.target.value)} spellCheck={false}/></label>
      <div className="mongo-tabs"><button className="active" onClick={() => void saveDocument()}><Plus size={14}/>{editing ? 'Save update' : 'Insert document'}</button>{editing && <button onClick={() => {setEditing(null);setJson(initialDocument)}}>Cancel edit</button>}<button onClick={() => void loadDocuments()}><Search size={14}/> Show all documents</button></div>
      {message && <p className="norm-result-note">{message}</p>}{error && <p className="form-error" role="alert">{error}</p>}
      <div className="norm-section-heading"><div><h2>Query output — {collection || 'unnamed collection'}</h2><p>{documents.length} document(s)</p></div><button className="button-secondary" onClick={() => void loadDocuments()}><RefreshCw size={14}/> Refresh</button></div>
      {documents.map(doc=><article className="mongo-document-preview" key={doc.id}><div className="norm-table-heading"><strong><Table2 size={14}/> {doc.document?.name || doc.document?.playerId || 'Document'}</strong><span>{doc.id}</span></div><pre>{JSON.stringify(doc.document,null,2)}</pre><div className="mongo-tabs"><button onClick={()=>editDocument(doc)}><Pencil size={14}/> Update</button><button onClick={()=>void deleteDocument(doc.id)}><Trash2 size={14}/> Delete</button></div></article>)}
      <div className="norm-result-note">This is a working document database demonstration using PostgreSQL JSONB. It is not a MongoDB server or MongoDB wire-protocol connection.</div>
    </section>
  </div>
}
