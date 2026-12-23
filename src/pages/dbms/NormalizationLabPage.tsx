import { useCallback, useEffect, useState } from 'react'
import { Database, RefreshCw, Plus, Pencil, Trash2, Search, Table2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'

const tables = ['profiles','sports','venues','courts','bookings','communities','community_members','community_posts','teams','team_members','team_join_requests','tournaments','tournament_registrations','tournament_member_consents','tournament_sports','tournament_venues','matches','reviews','player_availability','player_sport_preferences']
const forms = [
  { id: 'UNF', title: 'Unnormalized Form', rule: 'A field may contain multiple values or repeating groups.', issue: 'Courses are stored together in one field, making individual values difficult to search or update.', deps: ['StudentID → StudentName', 'CourseID → CourseName'], tables: [{ name: 'StudentCourse_UNF', key: 'Repeating group in Courses', cols: ['StudentID', 'StudentName', 'Courses'], rows: [['S01', 'Asha', 'DBMS, Java'], ['S02', 'Rahul', 'Java, Networks']] }] },
  { id: '1NF', title: 'First Normal Form (1NF)', rule: 'Every cell contains one atomic value; no repeating groups.', issue: 'Values are atomic, but student and course details repeat in multiple rows.', deps: ['(StudentID, CourseID) → StudentName, CourseName', 'StudentID → StudentName', 'CourseID → CourseName'], tables: [{ name: 'StudentCourse_1NF', key: 'Composite PK: StudentID + CourseID', cols: ['StudentID', 'StudentName', 'CourseID', 'CourseName'], rows: [['S01', 'Asha', 'C01', 'DBMS'], ['S01', 'Asha', 'C02', 'Java'], ['S02', 'Rahul', 'C02', 'Java'], ['S02', 'Rahul', 'C03', 'Networks']] }] },
  { id: '2NF', title: 'Second Normal Form (2NF)', rule: 'Be in 1NF and remove partial dependencies: every non-key attribute depends on the whole candidate key.', issue: 'StudentName depends only on StudentID and CourseName only on CourseID, not on the whole composite key.', deps: ['StudentID → StudentName', 'CourseID → CourseName', '(StudentID, CourseID) → enrollment'], tables: [{ name: 'Students', key: 'PK: StudentID', cols: ['StudentID', 'StudentName'], rows: [['S01', 'Asha'], ['S02', 'Rahul']] }, { name: 'Courses', key: 'PK: CourseID', cols: ['CourseID', 'CourseName'], rows: [['C01', 'DBMS'], ['C02', 'Java'], ['C03', 'Networks']] }, { name: 'Enrollments', key: 'Composite PK: StudentID + CourseID; both FKs', cols: ['StudentID', 'CourseID'], rows: [['S01', 'C01'], ['S01', 'C02'], ['S02', 'C02'], ['S02', 'C03']] }] },
  { id: '3NF', title: 'Third Normal Form (3NF)', rule: 'Be in 2NF and remove transitive dependencies between non-key attributes.', issue: 'If CourseID determines InstructorID and InstructorID determines InstructorName, instructor name is transitively dependent on CourseID.', deps: ['CourseID → InstructorID', 'InstructorID → InstructorName'], tables: [{ name: 'Courses', key: 'PK: CourseID; FK: InstructorID', cols: ['CourseID', 'CourseName', 'InstructorID'], rows: [['C01', 'DBMS', 'I01'], ['C02', 'Java', 'I02']] }, { name: 'Instructors', key: 'PK: InstructorID', cols: ['InstructorID', 'InstructorName'], rows: [['I01', 'Meera'], ['I02', 'Kiran']] }] },
  { id: 'BCNF', title: 'Boyce-Codd Normal Form (BCNF)', rule: 'For every non-trivial functional dependency X → Y, X must be a superkey.', issue: '3NF can still allow a determinant that is not a superkey, especially with overlapping candidate keys.', deps: ['Example: Class(Student, Subject, Instructor)', 'Instructor → Subject', 'Instructor is not a superkey if multiple students have that instructor'], tables: [{ name: 'InstructorSubjects', key: 'PK: Instructor', cols: ['Instructor', 'Subject'], rows: [['I01', 'DBMS'], ['I02', 'Java']] }, { name: 'StudentInstructors', key: 'Composite PK: Student + Instructor', cols: ['Student', 'Instructor'], rows: [['S01', 'I01'], ['S02', 'I01'], ['S01', 'I02']] }] },
  { id: '4NF', title: 'Fourth Normal Form (4NF)', rule: 'Be in BCNF and remove non-trivial multivalued dependencies unless the determinant is a superkey.', issue: 'A player has multiple independent sports and availability days. Combining them creates unnecessary combinations.', deps: ['PlayerID ↠ Sport', 'PlayerID ↠ AvailableDay'], tables: [{ name: 'PlayerSports', key: 'Composite PK: PlayerID + Sport', cols: ['PlayerID', 'Sport'], rows: [['P01', 'Cricket'], ['P01', 'Football']] }, { name: 'PlayerAvailability', key: 'Composite PK: PlayerID + Day', cols: ['PlayerID', 'AvailableDay'], rows: [['P01', 'Saturday'], ['P01', 'Sunday']] }] },
  { id: '5NF', title: 'Fifth Normal Form (5NF)', rule: 'Every non-trivial join dependency must be implied by candidate keys.', issue: 'A supplier-part-project relation may need decomposition into smaller relations if a valid join dependency exists.', deps: ['Supplier-Part-Project(Supplier, Part, Project)', 'Decomposition must be lossless', 'Natural join must reconstruct exactly the original relation'], tables: [{ name: 'SupplierParts', key: 'Composite PK: Supplier + Part', cols: ['Supplier', 'Part'], rows: [['SUP1', 'P01'], ['SUP1', 'P02']] }, { name: 'SupplierProjects', key: 'Composite PK: Supplier + Project', cols: ['Supplier', 'Project'], rows: [['SUP1', 'PR1'], ['SUP1', 'PR2']] }, { name: 'PartProjects', key: 'Composite PK: Part + Project', cols: ['Part', 'Project'], rows: [['P01', 'PR1'], ['P02', 'PR2']] }] },
]

const initialDocument = JSON.stringify({ playerId: 'P101', name: 'Asha', sports: ['Cricket', 'Football'], availability: { day: 'Saturday', from: '09:00' }, skillLevel: 'Intermediate' }, null, 2)

function TablePreview({ table }: { table: typeof forms[number]['tables'][number] }) {
  return <div className="norm-table-card"><div className="norm-table-heading"><strong><Table2 size={14} /> {table.name}</strong><span>{table.key}</span></div><div className="norm-table-scroll"><table className="norm-data-table"><thead><tr>{table.cols.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{table.rows.map((row, i) => <tr key={i}>{row.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody></table></div></div>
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
    <section className="content-card actual-normalization">
      <div className="norm-section-heading"><div><span className="eyebrow">LIVE SCHEMA REVIEW / ATHLETIQ DATABASE</span><h2>Normalization analysis from your actual tables</h2><p>These findings are based on the current Supabase table definitions, primary keys and foreign-key relationships—not fictional Student/Course data.</p></div><span className="norm-heading-tag">Live schema</span></div>
      <div className="actual-nf-grid">
        <article className="actual-nf-card"><span className="eyebrow">1NF REVIEW</span><h3>Atomic values and repeating groups</h3><p><strong>Table: venues</strong></p><p>Columns <code>sports</code>, <code>amenities</code> and <code>photos</code> are PostgreSQL text arrays. Each can hold multiple values, so they are not atomic in the classical 1NF sense.</p><p><strong>Existing relational design:</strong> AthletiQ also has <code>courts</code> and <code>tournament_sports</code> tables that represent some multi-valued relationships as rows.</p><span className="actual-nf-verdict">1NF improvement opportunity identified</span></article>
        <article className="actual-nf-card"><span className="eyebrow">2NF REVIEW</span><h3>Composite-key dependencies</h3><p><strong>Table: community_members</strong></p><p>Primary key: (<code>community_id</code>, <code>player_id</code>). Membership attributes such as <code>member_role</code>, <code>membership_status</code> and <code>joined_at</code> describe that membership pair.</p><p><strong>Table: player_sport_preferences</strong></p><p>Primary key: (<code>player_id</code>, <code>sport_id</code>). Preference attributes describe a player's preference for that sport.</p><span className="actual-nf-verdict">No partial dependency evident in these table designs</span></article>
        <article className="actual-nf-card"><span className="eyebrow">3NF REVIEW</span><h3>Separate independent entities</h3><p><strong>Real relationships:</strong></p><p><code>courts.venue_id → venues.id</code></p><p><code>courts.sport_id → sports.id</code></p><p><code>reviews.player_id → profiles.id</code> and <code>reviews.venue_id → venues.id</code></p><p>Venue, sport and player details are stored in their own tables instead of being repeated as descriptive columns in every court or review row.</p><span className="actual-nf-verdict">Entity separation supports 3NF</span></article>
        <article className="actual-nf-card"><span className="eyebrow">BCNF REVIEW</span><h3>Every determinant must be a candidate key</h3><p><strong>Table: community_members</strong></p><p>Its declared key is (<code>community_id</code>, <code>player_id</code>). The membership attributes (<code>member_role</code>, <code>membership_status</code>, <code>joined_at</code>) describe this complete pair.</p><p>For BCNF, verify that no non-superkey determinant exists in the table. The schema's primary key alone does not prove that all business-rule dependencies meet BCNF.</p><span className="actual-nf-verdict">BCNF candidate — verify business dependencies</span></article>
        <article className="actual-nf-card"><span className="eyebrow">4NF REVIEW</span><h3>Separate independent multivalued facts</h3><p><strong>Tables: tournament_sports and tournament_venues</strong></p><p><code>tournament_sports</code> stores tournament–sport pairs; <code>tournament_venues</code> stores tournament–venue pairs. These are separate many-to-many relationships.</p><p>Keeping the relationships separate avoids storing every sport–venue combination in one combined relation when the two sets are independent. Confirm independence from the application's business rules.</p><span className="actual-nf-verdict">4NF-friendly separation observed</span></article>
        <article className="actual-nf-card"><span className="eyebrow">5NF REVIEW</span><h3>Decompose join dependencies without losing facts</h3><p><strong>Tables: tournaments, tournament_sports, tournament_venues</strong></p><p>The schema stores tournament details in <code>tournaments</code>, sport assignments in <code>tournament_sports</code>, and venue assignments in <code>tournament_venues</code>.</p><p>This is a useful 5NF discussion: a combined tournament–sport–venue relation should only be decomposed into these projections if the relevant join dependency is valid and the natural join reconstructs exactly the original facts. The current schema does not by itself prove that dependency.</p><span className="actual-nf-verdict">5NF relationship to discuss — not formally proven</span></article>
      </div>
      <div className="norm-result-note">This is a schema-based review, not a mathematical proof of every functional dependency. Confirm business rules and inspect actual records before declaring a table fully normalized. The live table explorer below lets you inspect the source rows.</div>
    </section>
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
