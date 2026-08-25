import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './CreateAccount.css'
import { getPasswordStrength } from '../passwordStrength'

const API = '/api'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const passwordStrength = getPasswordStrength(password)

  async function requestCode(event) {
    event.preventDefault()
    setLoading(true); setError(''); setMessage('')
    try {
      const response = await fetch(`${API}/forgot-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), email: email.trim() })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not send code')
      setMessage(data.message); setStep(2)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  async function verifyCode(event) {
    event.preventDefault()
    setLoading(true); setError(''); setMessage('')
    try {
      const response = await fetch(`${API}/forgot-password/verify`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), email: email.trim(), code: code.trim() })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Invalid verification code')
      setResetToken(data.reset_token); setMessage('Code verified. Create a new password.'); setStep(3)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  async function resetPassword(event) {
    event.preventDefault()
    if (password !== confirmPassword) { setError('Passwords do not match'); return }
    setLoading(true); setError(''); setMessage('')
    try {
      const response = await fetch(`${API}/forgot-password/reset`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reset_token: resetToken, new_password: password })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not reset password')
      setMessage('Password changed successfully. You can now login.')
      setTimeout(() => navigate('/login'), 1200)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  return <div className="create-account-page"><div className="create-account-card" style={{ maxWidth: 520 }}>
    <h1>Reset Password</h1>
    <p className="create-account-subtitle">Step {step} of 3</p>
    {error && <div className="create-error">{error}</div>}
    {message && <div className="create-success">{message}</div>}
    {step === 1 && <form onSubmit={requestCode}>
      <div className="form-group"><label>Username</label><input required value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" /></div>
      <div className="form-group"><label>Gmail address</label><input required type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></div>
      <button className="create-account-button" disabled={loading}>{loading ? 'Sending code...' : 'Send Verification Code'}</button>
    </form>}
    {step === 2 && <form onSubmit={verifyCode}>
      <div className="form-group"><label>Verification code</label><input required inputMode="numeric" maxLength="6" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="Enter 6-digit code" /></div>
      <button className="create-account-button" disabled={loading}>{loading ? 'Verifying...' : 'Verify Code'}</button>
    </form>}
    {step === 3 && <form onSubmit={resetPassword}>
      <div className="form-group"><label>New password</label><input required minLength="6" type="password" value={password} onChange={e => setPassword(e.target.value)} />{passwordStrength.label && <div className={`password-strength ${passwordStrength.className}`}>{passwordStrength.label}</div>}</div>
      <div className="form-group"><label>Confirm password</label><input required minLength="6" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} /></div>
      <button className="create-account-button" disabled={loading}>{loading ? 'Saving...' : 'Save New Password'}</button>
    </form>}
    <button className="back-login-button" onClick={() => navigate('/login')}>Back to Login</button>
  </div></div>
}
