import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authApi, getApiError } from '../api/api'
import { useAuth } from '../context/useAuth'

/** @param {{mode: 'register' | 'login'}} props */
export default function AuthForm({ mode }) {
  const isRegister = mode === 'register'
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { signIn } = useAuth()
  const navigate = useNavigate()

  /** @param {import('react').ChangeEvent<HTMLInputElement>} event */
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = isRegister ? await authApi.register(form) : await authApi.login({ email: form.email, password: form.password })
      signIn(result)
      navigate('/notes', { replace: true })
    } catch (requestError) {
      setError(getApiError(requestError, 'Please check your details and try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link to="/login" className="brand"><span className="brand-mark">N</span> Noted</Link>
        <p className="eyebrow">YOUR THOUGHTS, IN ONE PLACE</p>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="muted">{isRegister ? 'Start keeping your ideas organized.' : 'Sign in to pick up where you left off.'}</p>
        <form onSubmit={submit} className="form-stack">
          {isRegister && <label>Full name<input name="name" value={form.name} onChange={update} autoComplete="name" required minLength={3} maxLength={30} placeholder="Your name" /></label>}
          <label>Email address<input name="email" type="email" value={form.email} onChange={update} autoComplete="email" required maxLength={100} placeholder="you@example.com" /></label>
          <label>Password<input name="password" type="password" value={form.password} onChange={update} autoComplete={isRegister ? 'new-password' : 'current-password'} required minLength={isRegister ? 8 : 1} maxLength={isRegister ? undefined : 128} placeholder={isRegister ? 'At least 8 characters' : 'Your password'} /></label>
          {error && <p className="notice error" role="alert">{error}</p>}
          <button className="button primary full" disabled={busy}>{busy ? 'Please wait...' : isRegister ? 'Create account' : 'Sign in'}</button>
        </form>
        <p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to Noted?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link></p>
      </section>
      <aside className="auth-aside"><div className="aside-orb orb-one"/><div className="aside-orb orb-two"/><div className="aside-content"><h2>A little space for all your big ideas.</h2><p>Capture what matters. Come back to it whenever you need.</p><div className="aside-note"><span className="note-dot"/><div><strong>Small steps, every day</strong><small>Your next great idea starts here.</small></div></div></div></aside>
    </main>
  )
}
