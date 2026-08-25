import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function FacultyAccessGate() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function signIn(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password, requested_role: 'faculty' })
      })
      const data = await response.json()
      if (!response.ok) throw new Error('Invalid username or password')
      if (!['faculty', 'faculty_admin'].includes(data.user?.role)) throw new Error('Invalid username or password')
      sessionStorage.setItem('sms_token', data.access_token)
      sessionStorage.setItem('sms_user', JSON.stringify(data.user))
      navigate('/faculty', { replace: true })
      window.location.reload()
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  return <div className="modal-overlay"><div className="modal faculty-access-modal">
    <div className="modal-header"><div><h2>Faculty Access</h2><p>Enter faculty credentials to continue.</p></div></div>
    {error && <div className="error-msg">{error}</div>}
    <form onSubmit={signIn}>
      <div className="form-group"><label>Faculty Username</label><input className="form-input" required value={username} onChange={e => setUsername(e.target.value)} /></div>
      <div className="form-group"><label>Faculty Password</label><input className="form-input" required type="password" value={password} onChange={e => setPassword(e.target.value)} /></div>
      <div className="form-actions"><button type="button" className="btn btn-secondary" onClick={() => navigate('/dashboard')}>Cancel</button><button className="btn btn-primary" disabled={loading}>{loading ? 'Checking...' : 'Continue'}</button></div>
    </form>
  </div></div>
}
