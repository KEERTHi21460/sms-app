import { useEffect, useState } from 'react'
import Sidebar from '../components/Sidebar'
import api from '../api'

const emptyForm = { title: '', category: 'General', content: '' }

export default function Announcements() {
  const user = JSON.parse(sessionStorage.getItem('sms_user') || '{}')
  const isAdmin = user.role === 'admin'
  const [items, setItems] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function loadAnnouncements() {
    setLoading(true)
    try {
      const response = await api.get('/announcements')
      setItems(Array.isArray(response.data) ? response.data : [])
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load announcements')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadAnnouncements() }, [])

  async function publish(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const response = await api.post('/announcements', form)
      setMessage(response.data.message)
      setForm(emptyForm)
      await loadAnnouncements()
    } catch (err) {
      setError(err.response?.data?.message || 'Could not publish announcement')
    } finally {
      setSaving(false)
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this announcement?')) return
    try {
      await api.delete(`/announcements/${id}`)
      setMessage('Announcement deleted successfully')
      await loadAnnouncements()
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete announcement')
    }
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        <div className="page-header"><div><h1>Announcements</h1><p>Important academic and campus updates</p></div></div>
        {error && <div className="error-msg">{error}</div>}
        {message && <div className="success-msg">{message}</div>}

        {isAdmin && <div className="panel announcement-compose">
          <div className="panel-header"><h3>Publish Announcement</h3><span className="announcement-admin-badge">Admin only</span></div>
          <form onSubmit={publish}>
            <div className="announcement-form-grid">
              <div className="form-group"><label>Title</label><input className="form-input" required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Semester results published" /></div>
              <div className="form-group"><label>Category</label><select className="form-input" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}><option>General</option><option>Results</option><option>Academics</option><option>Classes</option><option>Events</option><option>Examination</option></select></div>
            </div>
            <div className="form-group"><label>Announcement</label><textarea className="form-input announcement-textarea" required rows="4" value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} placeholder="Write the announcement details" /></div>
            <button className="btn btn-primary" disabled={saving}>{saving ? 'Publishing...' : 'Publish Announcement'}</button>
          </form>
        </div>}

        <div className="announcement-list">
          {loading ? <div className="panel"><p>Loading announcements...</p></div> : items.length === 0 ? <div className="panel"><p className="empty-message">No announcements published yet.</p></div> : items.map(item => <article className="announcement-card" key={item.id}><div className="announcement-card-top"><span className="announcement-category">{item.category}</span><time>{item.created_at?.slice(0, 16).replace('T', ' ')}</time></div><h2>{item.title}</h2><p>{item.content}</p>{isAdmin && <button className="delete-btn announcement-delete" title="Delete announcement" onClick={() => remove(item.id)}>🗑️</button>}</article>)}
        </div>
      </main>
    </div>
  )
}
