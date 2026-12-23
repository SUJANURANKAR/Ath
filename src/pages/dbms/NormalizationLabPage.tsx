import { useCallback, useEffect, useState } from 'react'
import { Database, RefreshCw, Plus, Pencil, Trash2, Search, Table2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'

const tables = ['profiles','sports','venues','courts','bookings','communities','community_members','community_posts','teams','team_members','team_join_requests','tournaments','tournament_registrations','tournament_member_consents','tournament_sports','tournament_venues','matches','reviews','player_availability','player_sport_preferences']
const forms: { id: string; title: string; rule: string; issue: string; deps: string[]; tables: { name: string; key: string; cols: string[]; rows: string[][] }[] }[] = [
  { id: 'UNF', title: 'AthletiQ — Unnormalized data review', rule: 'A relation is not in 1NF when a field stores a list or repeating group instead of one atomic value.', issue: 'The live venues table contains array-valued columns such as sports, amenities and photos. Each field can store multiple values in one row.', deps: ['venues.id → venue attributes', 'venues.sports is a multi-valued attribute', 'venues.amenities is a multi-valued attribute'], tables: [{ name: 'venues (current schema)', key: 'Live table — array columns need review', cols: ['id', 'name', 'sports[]', 'amenities[]', 'photos[]'], rows: [] }] },
  { id: '1NF', title: 'AthletiQ — First Normal Form (1NF)', rule: 'Each attribute value should be atomic; repeating groups are represented as separate rows.', issue: 'AthletiQ represents tournament-to-sport and tournament-to-venue assignments as separate relation rows rather than storing lists in a single tournament field.', deps: ['tournament_sports: one tournament–sport pair per row', 'tournament_venues: one tournament–venue pair per row'], tables: [{ name: 'tournament_sports (live table)', key: 'Junction relation; inspect declared PK/FK in live explorer', cols: ['tournament_id', 'sport_id'], rows: [] }, { name: 'tournament_venues (live table)', key: 'Junction relation; inspect declared PK/FK in live explorer', cols: ['tournament_id', 'venue_id'], rows: [] }] },
  { id: '2NF', title: 'AthletiQ — Second Normal Form (2NF)', rule: 'A relation must be in 1NF and every non-key attribute must depend on the whole candidate key, not only part of a composite key.', issue: 'AthletiQ uses composite-key junction tables. Their membership or preference attributes describe the complete player–community or player–sport association.', deps: ['(community_id, player_id) → member_role, membership_status, joined_at', '(player_id, sport_id) → preference attributes'], tables: [{ name: 'community_members (live table)', key: 'Composite PK: community_id + player_id', cols: ['community_id', 'player_id', 'member_role', 'membership_status', 'joined_at'], rows: [] }, { name: 'player_sport_preferences (live table)', key: 'Composite PK: player_id + sport_id', cols: ['player_id', 'sport_id'], rows: [] }] },
  { id: '3NF', title: 'AthletiQ — Third Normal Form (3NF)', rule: 'A relation must be in 2NF and non-key attributes must not depend transitively on a candidate key.', issue: 'Venue and sport details are maintained in their own entity tables. Courts reference those entities using foreign keys rather than duplicating their descriptive details.', deps: ['courts.venue_id → venues.id', 'courts.sport_id → sports.id', 'reviews.player_id → profiles.id', 'reviews.venue_id → venues.id'], tables: [{ name: 'venues (live table)', key: 'PK: id', cols: ['id', 'name'], rows: [] }, { name: 'sports (live table)', key: 'PK: id', cols: ['id', 'sport_name'], rows: [] }, { name: 'courts (live table)', key: 'PK: id; FKs: venue_id, sport_id', cols: ['id', 'venue_id', 'sport_id'], rows: [] }, { name: 'profiles (live table)', key: 'PK: id', cols: ['id'], rows: [] }, { name: 'reviews (live table)', key: 'PK: id; FKs: player_id, venue_id', cols: ['id', 'player_id', 'venue_id', 'rating'], rows: [] }] },
  { id: 'BCNF', title: 'AthletiQ — Boyce-Codd Normal Form (BCNF)', rule: 'For every non-trivial functional dependency X → Y, X must be a superkey.', issue: 'The composite primary key of community_members is one declared determinant. BCNF also requires checking every other business-rule determinant; the primary key alone is not proof.', deps: ['Declared key: (community_id, player_id)', 'Candidate dependency: (community_id, player_id) → membership attributes', 'Verify whether any other determinant exists and is not a superkey'], tables: [{ name: 'community_members (live table)', key: 'Composite PK: community_id + player_id', cols: ['community_id', 'player_id', 'member_role', 'membership_status', 'joined_at'], rows: [] }] },
  { id: '4NF', title: 'AthletiQ — Fourth Normal Form (4NF)', rule: 'A relation must be in BCNF and must not contain independent non-trivial multivalued dependencies unless the determinant is a superkey.', issue: 'Tournament sport assignments and tournament venue assignments are represented in separate junction tables. This avoids combining independent lists into every possible sport–venue pairing.', deps: ['Tournament ↠ its sport assignments', 'Tournament ↠ its venue assignments', 'Independence must be confirmed from the application business rules'], tables: [{ name: 'tournament_sports (live table)', key: 'Tournament–sport relationship', cols: ['tournament_id', 'sport_id'], rows: [] }, { name: 'tournament_venues (live table)', key: 'Tournament–venue relationship', cols: ['tournament_id', 'venue_id'], rows: [] }] },
  { id: '5NF', title: 'AthletiQ — Fifth Normal Form (5NF)', rule: 'Every non-trivial join dependency must be implied by candidate keys; decomposition must be lossless.', issue: 'AthletiQ stores tournament details, tournament–sport assignments and tournament–venue assignments in separate relations. This is a useful join-dependency case study, but the schema alone does not prove a three-way join dependency.', deps: ['tournaments ⋈ tournament_sports', 'tournaments ⋈ tournament_venues', 'A three-way decomposition is valid only if the join dependency holds and reconstructs the original facts exactly'], tables: [{ name: 'tournaments (live table)', key: 'PK: id', cols: ['id'], rows: [] }, { name: 'tournament_sports (live table)', key: 'Tournament–sport relationship', cols: ['tournament_id', 'sport_id'], rows: [] }, { name: 'tournament_venues (live table)', key: 'Tournament–venue relationship', cols: ['tournament_id', 'venue_id'], rows: [] }] },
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
      <div className="mongo-tabs"><button className="active" onClick={() => void saveDocument()}><Plus size={14}/>{editing ? 'Save update' : 'Insert document'}</button>{editing && <button onClick={() => {setEditing(null);setJson(initialDocument)}}>Cancel edit</button>}<button onClick={() => void loadDocuments()}><Search size={14}/> Show all documents</button></div>
      {message && <p className="norm-result-note">{message}</p>}{error && <p className="form-error" role="alert">{error}</p>}
      <div className="norm-section-heading"><div><h2>Query output — {collection || 'unnamed collection'}</h2><p>{documents.length} document(s)</p></div><button className="button-secondary" onClick={() => void loadDocuments()}><RefreshCw size={14}/> Refresh</button></div>
      {documents.map(doc=><article className="mongo-document-preview" key={doc.id}><div className="norm-table-heading"><strong><Table2 size={14}/> {doc.document?.name || doc.document?.playerId || 'Document'}</strong><span>{doc.id}</span></div><pre>{JSON.stringify(doc.document,null,2)}</pre><div className="mongo-tabs"><button onClick={()=>editDocument(doc)}><Pencil size={14}/> Update</button><button onClick={()=>void deleteDocument(doc.id)}><Trash2 size={14}/> Delete</button></div></article>)}
      <div className="norm-result-note">This is a working document database demonstration using PostgreSQL JSONB. It is not a MongoDB server or MongoDB wire-protocol connection.</div>
    </section>
  </div>
}
