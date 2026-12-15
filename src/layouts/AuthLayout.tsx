import { Activity, Volleyball } from 'lucide-react'
import { Outlet } from 'react-router-dom'

export default function AuthLayout() {
  return (
    <main className="auth-layout">
      <section className="auth-brand-panel">
        <div className="brand-lockup">
          <span className="brand-icon"><Activity size={21} /></span>
          <strong>AthletiQ</strong>
        </div>

        <div className="auth-promo">
          <div className="promo-kicker">YOUR GAME. YOUR COMMUNITY.</div>
          <h1>Find your team.<br />Own your game.</h1>
          <p>Your teams, matches and tournaments in one place.</p>
          <div className="sport-chips">
            <span>Football</span>
            <span>Cricket</span>
            <span>Basketball</span>
            <span>Badminton</span>
          </div>
          <Volleyball className="promo-watermark" aria-hidden="true" />
        </div>

        <small className="auth-footer">Play together. Get better together.</small>
      </section>

      <section className="auth-form-panel">
        <Outlet />
      </section>
    </main>
  )
}
