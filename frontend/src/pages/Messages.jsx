import { useEffect, useState } from 'react'
import Sidebar from '../components/Sidebar'
import api from '../api'

export default function Messages() {
  const [recipients, setRecipients] = useState([])
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [form, setForm] = useState({ recipient: '', subject: '', body: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [recipientResponse, messageResponse] = await Promise.all([api.get('/message-users'), api.get('/messages')])
      setRecipients(Array.isArray(recipientResponse.data) ? recipientResponse.data : [])
      setMessages(Array.isArray(messageResponse.data) ? messageResponse.data : [])
    } catch (err) { setError(err.response?.data?.message || 'Could not load messages') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  async function send(event) {
    event.preventDefault(); setError(''); setMessage(''); setSending(true)
    const selected = recipients.find(item => `${item.account_type}:${item.id}` === form.recipient)
    if (!selected) { setError('Choose a recipient'); setSending(false); return }
    try {
      const response = await api.post('/messages', { recipient_id: selected.id, recipient_type: selected.account_type, subject: form.subject, body: form.body })
      setMessage(response.data.message); setForm({ recipient: '', subject: '', body: '' }); load()
    } catch (err) { setError(err.response?.data?.message || 'Could not send message') }
    finally { setSending(false) }
  }

  return <div className="app-shell"><Sidebar /><main className="main-content">
    <div className="page-header"><div><h1>Messages</h1><p>Send secure internal messages to administrators, faculty, and users.</p></div></div>
    {error && <div className="error-msg">{error}</div>}{message && <div className="success-msg">{message}</div>}
    <div className="panel"><div className="panel-header"><h3>New Message</h3></div><form onSubmit={send}>
      <div className="form-group"><label>Recipient</label><select className="form-input" required value={form.recipient} onChange={e => setForm({ ...form, recipient: e.target.value })}><option value="">Select recipient</option>{recipients.map(item => <option key={`${item.account_type}-${item.id}`} value={`${item.account_type}:${item.id}`}>{item.full_name || item.username} ({item.account_type})</option>)}</select></div>
      <div className="form-group"><label>Subject</label><input className="form-input" required value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} /></div>
      <div className="form-group"><label>Message</label><textarea className="form-input announcement-textarea" required rows="5" value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} /></div>
      <button className="btn btn-primary" disabled={sending}>{sending ? 'Sending...' : 'Send Message'}</button>
    </form></div>
    <div className="panel"><div className="panel-header"><h3>Inbox and Sent</h3></div>{loading ? <p>Loading messages...</p> : messages.length === 0 ? <p>No messages yet.</p> : messages.map(item => <article className="message-row" key={item.id}><strong>{item.subject}</strong><span>{item.created_at}</span><p>{item.body}</p></article>)}</div>
  </main></div>
}
