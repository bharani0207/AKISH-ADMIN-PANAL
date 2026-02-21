import { useState } from 'react'
import { supabase } from '../lib/supabase'

interface LoginPageProps {
  onLogin: () => void
}

export default function LoginPage({ onLogin }: LoginPageProps) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const defaultPassword = import.meta.env.VITE_ADMIN_PASSWORD || 'AKISHWAR128'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')

    try {
      const { data, error: supabaseError } = await supabase
        .from('admin_settings')
        .select('admin_password')
        .order('last_updated', { ascending: false })
        .limit(1)

      if (supabaseError) {
        const fallbackMatch = password === defaultPassword
        if (!fallbackMatch) {
          setError(`Failed to verify with database (${supabaseError.message}). Enter fallback password.`)
          return
        }
      }

      const dbPassword = data?.[0]?.admin_password
      const isValid = password === dbPassword || password === defaultPassword

      if (isValid) {
        localStorage.setItem('admin_authenticated', 'true')
        onLogin()
      } else {
        setError('Invalid password')
      }
    } catch (err) {
      setError('An error occurred')
      console.error(err)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="login-shell">
      <div className="login-card">
        <div className="stack" style={{ marginBottom: '1rem' }}>
          <p className="muted" style={{ fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase' }}>
            Portfolio Control
          </p>
          <h1 className="panel-title">Admin Panel</h1>
          <p className="muted">Enter password to access dashboard</p>
        </div>

        <form onSubmit={handleSubmit} className="stack">
          <div className="form-group">
            <label htmlFor="password" className="form-label">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              className="input"
              disabled={isLoading}
            />
          </div>

          {error && <div className="error-box">{error}</div>}

          <button
            type="submit"
            disabled={isLoading || !password}
            className="btn btn-primary"
          >
            {isLoading ? 'Verifying...' : 'Login'}
          </button>
        </form>

        <p className="muted" style={{ fontSize: '0.78rem', marginTop: '0.9rem', textAlign: 'center' }}>
          Default password configured for first-time setup.
        </p>
      </div>
    </div>
  )
}
