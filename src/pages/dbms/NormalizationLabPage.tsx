import { useCallback, useEffect, useState } from 'react'
import { Database, RefreshCw, Plus, Pencil, Trash2, Search, Table2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'

const tables = ['profiles','sports','venues','courts','bookings','communities','community_members','community_posts','teams','team_members','team_join_requests','tournaments','tournament_registrations','tournament_member_consents','tournament_sports','tournament_venues','matches','reviews','player_availability','player_sport_preferences']
const forms: { id: string; title: string; rule: string; issue: string; deps: string[]; tables: { name: string; key: string; cols: string[]; rows: string[][] }[] }[] = [
  { id: 'UNF', title: 'AthletiQ Team Management — Unnormalized Form', rule: 'A relation is unnormalized when an attribute contains multiple values or a repeating group.', issue: 'Using actual AthletiQ team data, imagine storing every member of a team in one Members field. Shuttle Stars has multiple player records, so this list is not atomic.', deps: ['Team details: team name and sport', 'Members: a repeating list of player names', 'A player can belong to more than one team'], tables: [{ name: 'team_roster (UNF illustration from live records)', key: 'Not a normalized relational structure', cols: ['team_name', 'sport_name', 'members'], rows: [['Shuttle Stars', 'Badminton', 'gopi raj (captain), arvindrao, krishna, shreyank'], ['Ace Alliance', 'Table Tennis', 'gopi raj (captain)'], ['City Rovers', 'Basketball', 'arvindrao (captain)']] }] },
  { id: '1NF', title: 'AthletiQ Team Management — First Normal Form (1NF)', rule: 'Every field contains one atomic value. Each team–player membership is stored as a separate row.', issue: 'Split the Members list into individual rows. The same team and sport details repeat for each member, but each cell now contains one value.', deps: ['One row represents one team–player membership', 'Candidate composite key: (team_id, player_id)', 'The sample rows below are from live team_members, teams, sports and profiles records'], tables: [{ name: 'team_roster (1NF representation)', key: 'Composite key: (team_id, player_id)', cols: ['team_name', 'sport_name', 'player_name', 'member_role'], rows: [['Shuttle Stars', 'Badminton', 'gopi raj', 'captain'], ['Shuttle Stars', 'Badminton', 'arvindrao', 'player'], ['Shuttle Stars', 'Badminton', 'krishna', 'player'], ['Shuttle Stars', 'Badminton', 'shreyank', 'player'], ['Ace Alliance', 'Table Tennis', 'gopi raj', 'captain'], ['City Rovers', 'Basketball', 'arvindrao', 'captain']] }] },
  { id: '2NF', title: 'AthletiQ Team Management — Second Normal Form (2NF)', rule: 'The relation must be in 1NF, and every non-key attribute must depend on the whole candidate key, not just part of a composite key.', issue: 'In the 1NF roster, team_name and sport_name depend only on team_id; player_name depends only on player_id. These are partial dependencies. Separate team, player and membership details.', deps: ['team_id → team_name, sport_id', 'player_id → player attributes', '(team_id, player_id) → member_role', 'This decomposition matches the actual teams, profiles and team_members tables'], tables: [{ name: 'teams (actual table)', key: 'PK: id; FK: sport_id', cols: ['team_name', 'sport_id'], rows: [['Shuttle Stars', 'Badminton'], ['Ace Alliance', 'Table Tennis'], ['City Rovers', 'Basketball']] }, { name: 'profiles (actual table)', key: 'PK: id', cols: ['full_name'], rows: [['gopi raj'], ['arvindrao'], ['krishna'], ['shreyank']] }, { name: 'team_members (actual table)', key: 'Composite PK: team_id + player_id', cols: ['team_name (team_id FK)', 'player_name (player_id FK)', 'member_role'], rows: [['Shuttle Stars', 'gopi raj', 'captain'], ['Shuttle Stars', 'arvindrao', 'player'], ['Shuttle Stars', 'krishna', 'player'], ['Shuttle Stars', 'shreyank', 'player'], ['Ace Alliance', 'gopi raj', 'captain'], ['City Rovers', 'arvindrao', 'captain']] }] },
  { id: '3NF', title: 'AthletiQ Team Management — Third Normal Form (3NF)', rule: 'The relation must be in 2NF, and non-key attributes must not depend transitively on a candidate key.', issue: 'If sport_name is stored in teams, it depends on team_id through sport_id. Keep sport descriptions in sports and reference them from teams using sport_id.', deps: ['team_id → sport_id', 'sport_id → sport_name, description', 'Therefore team_id → sport_name is a transitive dependency in a combined team table', 'The live schema stores sports separately and teams references sports by sport_id'], tables: [{ name: 'teams (actual table)', key: 'PK: id; FK: sport_id → sports.id', cols: ['team_name', 'sport_id'], rows: [['Shuttle Stars', 'Badminton sport record'], ['Ace Alliance', 'Table Tennis sport record'], ['City Rovers', 'Basketball sport record']] }, { name: 'sports (actual table)', key: 'PK: id; UNIQUE: sport_name', cols: ['sport_name'], rows: [['Badminton'], ['Table Tennis'], ['Basketball']] }, { name: 'profiles (actual table)', key: 'PK: id', cols: ['full_name'], rows: [['gopi raj'], ['arvindrao'], ['krishna'], ['shreyank']] }, { name: 'team_members (actual table)', key: 'Composite PK: team_id + player_id; FKs to teams and profiles', cols: ['team_name (team_id FK)', 'player_name (player_id FK)', 'member_role'], rows: [['Shuttle Stars', 'gopi raj', 'captain'], ['Shuttle Stars', 'arvindrao', 'player'], ['Shuttle Stars', 'krishna', 'player'], ['Shuttle Stars', 'shreyank', 'player'], ['Ace Alliance', 'gopi raj', 'captain'], ['City Rovers', 'arvindrao', 'captain']] }] },
  { id: 'BCNF', title: 'AthletiQ Team Management — Boyce-Codd Normal Form (BCNF)', rule: 'For every non-trivial functional dependency X → Y, X must be a superkey.', issue: 'team_members has the declared composite primary key (team_id, player_id). This proves that the declared key determines member_role, but BCNF requires checking every other business-rule dependency too.', deps: ['(team_id, player_id) → member_role', 'Declared candidate key: (team_id, player_id)', 'No claim of BCNF is made without checking additional business constraints'], tables: [{ name: 'team_members (actual table)', key: 'Composite PK: team_id + player_id', cols: ['team_id', 'player_id', 'member_role'], rows: [['Shuttle Stars ID', 'gopi raj ID', 'captain'], ['Shuttle Stars ID', 'arvindrao ID', 'player'], ['Shuttle Stars ID', 'krishna ID', 'player'], ['Shuttle Stars ID', 'shreyank ID', 'player']] }] },
  { id: '4NF', title: 'AthletiQ Tournament Management — Fourth Normal Form (4NF)', rule: 'A relation must be in BCNF and must not contain independent non-trivial multivalued dependencies unless the determinant is a superkey.', issue: 'A tournament can have multiple sports and multiple venues. Combining both independent lists in one relation can create unnecessary sport–venue combinations. AthletiQ stores them in separate junction tables.', deps: ['tournament_id ↠ sport_id (tournament_sports)', 'tournament_id ↠ venue_id (tournament_venues)', 'The independence of these relationships depends on tournament business rules'], tables: [{ name: 'tournament_sports (actual table)', key: 'Composite PK: tournament_id + sport_id', cols: ['tournament_id', 'sport_id'], rows: [] }, { name: 'tournament_venues (actual table)', key: 'Composite PK: tournament_id + venue_id', cols: ['tournament_id', 'venue_id'], rows: [] }] },
  { id: '5NF', title: 'AthletiQ Tournament Management — Fifth Normal Form (5NF)', rule: 'Every non-trivial join dependency must be implied by candidate keys, and decomposition must be lossless.', issue: 'AthletiQ keeps tournament details, sport assignments and venue assignments in separate relations. This provides a practical join-dependency discussion; it does not by itself prove a three-way join dependency.', deps: ['tournaments ⋈ tournament_sports', 'tournaments ⋈ tournament_venues', 'A join decomposition is valid only when joining the relations reconstructs exactly the original facts'], tables: [{ name: 'tournaments (actual table)', key: 'PK: id', cols: ['id', 'tournament_name'], rows: [] }, { name: 'tournament_sports (actual table)', key: 'Composite PK: tournament_id + sport_id', cols: ['tournament_id', 'sport_id'], rows: [] }, { name: 'tournament_venues (actual table)', key: 'Composite PK: tournament_id + venue_id', cols: ['tournament_id', 'venue_id'], rows: [] }] },
]

const initialDocument = JSON.stringify({ playerId: 'P101', name: 'Asha', sports: ['Cricket', 'Football'], availability: { day: 'Saturday', from: '09:00' }, skillLevel: 'Intermediate' }, null, 2)

function TablePreview({ table }: { table: typeof forms[number]['tables'][number] }) {
  return <div className="norm-table-card"><div className="norm-table-heading"><strong><Table2 size={14} /> {table.name}</strong><span>{table.key}</span></div><div className="norm-table-scroll"><table className="norm-data-table"><thead><tr>{table.cols.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{table.rows.length ? table.rows.map((row, i) => <tr key={i}>{row.map((v, j) => <td key={j}>{v}</td>)}</tr>) : <tr><td colSpan={table.cols.length}>Live schema columns shown. Select this table in the Live AthletiQ table explorer below to load its actual records.</td></tr>}</tbody></table></div></div>
}

export default function NormalizationLabPage() {
  const [active, setActive] = useState('UNF')
  const stage = forms.find(f => f.id === active) ?? forms[0]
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
    <section className="content-card norm-stage-panel"><div className="norm-section-heading"><div><span className="eyebrow">LEARNING PATH</span><h2>Select a normal form</h2></div><span>{forms.findIndex(f=>f.id===active)+1} / {forms.length}</span></div><div className="norm-stage-track">{forms.map((f,i)=><button key={f.id} className={'norm-stage-button '+(f.id===active?'active':i<forms.findIndex(x=>x.id===active)?'complete':'')} onClick={()=>setActive(f.id)} type="button"><span>{f.id}</span></button>)}</div></section>
    <section className="content-card norm-detail-card"><span className="eyebrow">NORMAL FORM {stage.id}</span><h2>{stage.title}</h2><div className="norm-rule-box"><strong>Rule</strong><p>{stage.rule}</p></div><div className="norm-issue-box"><strong>Problem being solved</strong><p>{stage.issue}</p></div><div className="norm-dependencies"><strong>Functional / multivalued dependencies and assumptions</strong>{stage.deps.map(d=><code key={d}>{d}</code>)}</div></section>
    <section className="content-card norm-decomposition-card"><div className="norm-section-heading"><div><span className="eyebrow">RELATION SCHEMAS</span><h2>Resulting table structure</h2></div><span>{stage.tables.length} tables</span></div><div className="norm-tables">{stage.tables.map(t=><TablePreview key={t.name} table={t}/>)}</div><p className="norm-result-note">These are normalization teaching examples, separate from live AthletiQ production data.</p></section>
    <section className="content-card">
      <div className="norm-section-heading"><div><span className="eyebrow">NORMALIZATION / RELATIONAL DATABASE</span><h2>Live AthletiQ table explorer</h2><p>Search all 20 application tables and inspect real production records. Read-only access protects your application data.</p></div><button className="button-secondary" onClick={() => void loadTable()}><RefreshCw size={14}/> Refresh</button></div>
      <label className="dbms-field">Search tables or records<div className="norm-live-search"><Search size={17}/><input value={tableSearch} onChange={e => setTableSearch(e.target.value)} placeholder="Search table names or values in the selected table…"/></div></label>
      <div className="norm-table-picker"><div className="norm-table-picker-heading"><strong>All 20 AthletiQ tables</strong><span>{matchingTables.length} matching tables</span></div><div className="norm-table-picker-grid">{matchingTables.map(name=><button type="button" key={name} className={table===name?'active':''} onClick={()=>{setTable(name);setTableSearch('')}}><Table2 size={13}/>{name}</button>)}</div>{matchingTables.length===0&&<p className="mongo-explanation">No table names match. Clear the search to browse all 20 tables, or search values in the currently selected table.</p>}</div>
      <label className="dbms-field">Selected table<select value={table} onChange={e => setTable(e.target.value)}>{tables.map(t => <option key={t}>{t}</option>)}</select></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading ? <p>Loading live rows…</p> : <><p className="mongo-explanation">Showing {visibleRows.length} of {rows.length} loaded row(s) (maximum 30). Columns: {columns.join(', ') || 'No rows visible under current access policies.'}</p>
      <div className="norm-table-scroll"><table className="norm-data-table"><thead><tr>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{visibleRows.map((r,i)=><tr key={String(r.id ?? i)}>{columns.map(c=><td key={c}>{typeof r[c] === 'object' && r[c] !== null ? JSON.stringify(r[c]) : String(r[c] ?? '—')}</td>)}</tr>)}</tbody></table>{visibleRows.length===0&&<p className="mongo-explanation">No loaded records match this search.</p>}</div></>}
      <div className="norm-result-note">All 20 application tables are available above. The explorer displays real AthletiQ data and does not modify production records.</div>
    </section>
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
