import { useEffect, useState } from 'react'
import Sidebar from '../components/Sidebar'
import api from '../api'

export default function Departments() {
  const [list, setList] = useState([])
  const [form, setForm] = useState({ dept_code: '', dept_name: '' })

  const load = () => api.get('/departments').then(res => setList(res.data))
  useEffect(() => { load() }, [])

  const save = async (e) => {
    e.preventDefault()
    await api.post('/departments', form)
    setForm({ dept_code: '', dept_name: '' })
    load()
  }

  const remove = async (id) => {
    if (!confirm('Delete this department?')) return
    await api.delete(`/departments/${id}`)
    load()
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1>Departments</h1>
            <p>Manage academic departments</p>
          </div>
        </div>

        <div className="panel" style={{maxWidth: 520}}>
          <div className="panel-header"><h3>Add Department</h3></div>
          <form onSubmit={save} style={{display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap'}}>
            <div className="form-group" style={{marginBottom: 0}}>
              <label>Code</label>
              <input className="form-input" required value={form.dept_code} onChange={e => setForm({...form, dept_code: e.target.value})} />
            </div>
            <div className="form-group" style={{marginBottom: 0}}>
              <label>Name</label>
              <input className="form-input" required value={form.dept_name} onChange={e => setForm({...form, dept_name: e.target.value})} />
            </div>
            <button className="btn btn-primary" style={{height: 42}}>Add</button>
          </form>
        </div>

        <div className="panel">
          <div className="table-container">
            <table>
              <thead><tr><th>Code</th><th>Name</th><th>Action</th></tr></thead>
              <tbody>
                {list.length === 0 ? (
                  <tr><td colSpan={3} className="empty-message">No departments found</td></tr>
                ) : (
                  list.map(d => (
                    <tr key={d.id}>
                      <td>{d.dept_code}</td><td>{d.dept_name}</td>
                      <td>
                        <div className="action-buttons">
                          <button className="delete-btn" title="Delete" onClick={() => remove(d.id)}>🗑️</button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  )
}