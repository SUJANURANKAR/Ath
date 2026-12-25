import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, ArrowDownRight, ArrowUpRight, IndianRupee, RefreshCw, Settings2, Wallet } from 'lucide-react'
import { supabase } from '../../lib/supabase'

type Transaction = {
  id: string
  transaction_type: 'membership' | 'tournament_registration' | 'platform_commission' | 'refund'
  status: 'pending' | 'succeeded' | 'failed' | 'refunded' | 'partially_refunded'
  gross_amount: number
  platform_commission_amount: number
  organizer_amount: number
  refunded_amount: number
  description: string | null
  paid_at: string | null
  created_at: string
}
type Payout = { id: string; amount: number; status: string; created_at: string; paid_at: string | null }
type Plan = { id: string; plan_key: string; plan_name: string; audience: string; amount: number; billing_interval: string; is_active: boolean }
type Settings = { tournament_commission_rate: number }

const db = supabase as unknown as { from: (table: string) => any }
const inr = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0)
const asNumber = (value: unknown) => Number(value ?? 0)

export default function BusinessRevenueDashboard() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [settings, setSettings] = useState<Settings>({ tournament_commission_rate: 5 })
  const [rateDraft, setRateDraft] = useState('5')
  const [savingRate, setSavingRate] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadRevenue = useCallback(async () => {
    if (!supabase) return
    setLoading(true)
    setError('')
    const [transactionResult, payoutResult, planResult, settingsResult] = await Promise.all([
      db.from('athletiq_financial_transactions').select('id,transaction_type,status,gross_amount,platform_commission_amount,organizer_amount,refunded_amount,description,paid_at,created_at').order('created_at', { ascending: false }).limit(100),
      db.from('athletiq_organizer_payouts').select('id,amount,status,created_at,paid_at').order('created_at', { ascending: false }).limit(100),
      db.from('athletiq_membership_plans').select('id,plan_key,plan_name,audience,amount,billing_interval,is_active').order('amount'),
      db.from('athletiq_revenue_settings').select('tournament_commission_rate').eq('id', true).maybeSingle(),
    ])
    const failures = [transactionResult.error, payoutResult.error, planResult.error, settingsResult.error].filter(Boolean)
    if (failures.length) setError(failures.map((item: { message: string }) => item.message).join(' · '))
    setTransactions((transactionResult.data ?? []) as Transaction[])
    setPayouts((payoutResult.data ?? []) as Payout[])
    setPlans((planResult.data ?? []) as Plan[])
    if (settingsResult.data) {
      const next = asNumber(settingsResult.data.tournament_commission_rate)
      setSettings({ tournament_commission_rate: next })
      setRateDraft(String(next))
    }
    setLoading(false)
  }, [])

  useEffect(() => { void loadRevenue() }, [loadRevenue])

  const metrics = useMemo(() => {
    const successful = transactions.filter(row => ['succeeded', 'partially_refunded', 'refunded'].includes(row.status))
    const membershipGross = successful.filter(row => row.transaction_type === 'membership').reduce((sum, row) => sum + asNumber(row.gross_amount) - asNumber(row.refunded_amount), 0)
    const tournamentGross = successful.filter(row => row.transaction_type === 'tournament_registration').reduce((sum, row) => sum + asNumber(row.gross_amount) - asNumber(row.refunded_amount), 0)
    const commissions = successful.filter(row => row.transaction_type === 'tournament_registration').reduce((sum, row) => sum + asNumber(row.platform_commission_amount), 0)
    const refunds = successful.reduce((sum, row) => sum + asNumber(row.refunded_amount), 0)
    const paidOut = payouts.filter(row => row.status === 'paid').reduce((sum, row) => sum + asNumber(row.amount), 0)
    const pendingPayouts = payouts.filter(row => ['pending', 'processing'].includes(row.status)).reduce((sum, row) => sum + asNumber(row.amount), 0)
    return { membershipGross, tournamentGross, commissions, refunds, paidOut, pendingPayouts, netPlatform: membershipGross + commissions }
  }, [transactions, payouts])

  async function saveCommissionRate() {
    const rate = Number(rateDraft)
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      setError('Commission rate must be between 0 and 100.')
      return
    }
    setSavingRate(true)
    setError('')
    setNotice('')
    const { error: updateError } = await db.from('athletiq_revenue_settings').update({ tournament_commission_rate: rate, updated_at: new Date().toISOString() }).eq('id', true)
    if (updateError) setError(updateError.message)
    else {
      setSettings({ tournament_commission_rate: rate })
      setNotice('Tournament commission rate updated. This setting does not retroactively change existing transactions.')
    }
    setSavingRate(false)
  }

  return (
    <section className="content-card revenue-dashboard" aria-labelledby="business-revenue-title">
      <div className="revenue-heading">
        <div><div className="eyebrow">BUSINESS OVERVIEW</div><h2 id="business-revenue-title">Business Revenue</h2><p className="muted-note">Verified payment records only. INR amounts exclude pending and failed payments.</p></div>
        <button className="button-secondary" onClick={() => void loadRevenue()} disabled={loading}><RefreshCw size={14}/> Refresh</button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      {loading ? <div className="empty-panel">Loading financial records…</div> : (
        <>
          <div className="revenue-metric-grid">
            <article className="revenue-metric revenue-metric-primary"><span><Wallet size={18}/></span><small>Net platform revenue</small><strong>{inr(metrics.netPlatform)}</strong><em>Membership net + tournament commission</em></article>
            <article className="revenue-metric"><span><IndianRupee size={18}/></span><small>Membership income</small><strong>{inr(metrics.membershipGross)}</strong><em>Successful subscription payments</em></article>
            <article className="revenue-metric"><span><Activity size={18}/></span><small>Tournament collections</small><strong>{inr(metrics.tournamentGross)}</strong><em>Gross registration payments, less refunds</em></article>
            <article className="revenue-metric"><span><ArrowUpRight size={18}/></span><small>AthletiQ commission</small><strong>{inr(metrics.commissions)}</strong><em>Recorded commission on paid registrations</em></article>
            <article className="revenue-metric"><span><ArrowDownRight size={18}/></span><small>Organizer payouts</small><strong>{inr(metrics.paidOut)}</strong><em>{inr(metrics.pendingPayouts)} pending / processing</em></article>
            <article className="revenue-metric"><span><IndianRupee size={18}/></span><small>Refunds</small><strong>{inr(metrics.refunds)}</strong><em>Recorded refunded amount</em></article>
          </div>

          <div className="revenue-configuration">
            <div className="revenue-subheading"><span><Settings2 size={17}/></span><div><h3>Revenue configuration</h3><p>Membership plan prices and tournament commission.</p></div></div>
            <div className="revenue-plan-grid">
              {plans.map(plan => <article className="revenue-plan" key={plan.id}><div><b>{plan.plan_name}</b><span className={plan.is_active ? 'revenue-plan-active' : 'revenue-plan-inactive'}>{plan.is_active ? 'Active' : 'Inactive'}</span></div><strong>{inr(asNumber(plan.amount))}<small> / {plan.billing_interval}</small></strong><p>{plan.audience.replace('_', ' ')}</p></article>)}
              {!plans.length && <p className="muted-note">No membership plans configured.</p>}
            </div>
            <div className="revenue-commission-control"><label htmlFor="commission-rate">Tournament commission (%)</label><div><input id="commission-rate" type="number" min="0" max="100" step="0.25" value={rateDraft} onChange={event => setRateDraft(event.target.value)}/><button className="button-primary" onClick={() => void saveCommissionRate()} disabled={savingRate}>{savingRate ? 'Saving…' : 'Save rate'}</button></div><small>Current configured rate: {settings.tournament_commission_rate}% · Applied by trusted payment processing to future transactions.</small></div>
          </div>

          <div className="revenue-transactions">
            <div className="revenue-subheading"><span><Activity size={17}/></span><div><h3>Recent financial transactions</h3><p>Latest 100 payment ledger entries.</p></div></div>
            {!transactions.length ? <div className="empty-panel">No payment transactions recorded yet. Revenue will appear here after verified payments are written by the payment backend.</div> : <div className="portal-table-wrap"><table className="portal-table"><thead><tr><th>Type</th><th>Description</th><th>Gross</th><th>Commission</th><th>Status</th><th>Date</th></tr></thead><tbody>{transactions.map(row => <tr key={row.id}><td>{row.transaction_type.replace('_', ' ')}</td><td>{row.description || '—'}</td><td>{inr(asNumber(row.gross_amount))}</td><td>{inr(asNumber(row.platform_commission_amount))}</td><td><span className="status-tag">{row.status.replace('_', ' ')}</span></td><td>{new Date(row.paid_at || row.created_at).toLocaleDateString('en-IN')}</td></tr>)}</tbody></table></div>}
          </div>
        </>
      )}
    </section>
  )
}
