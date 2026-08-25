import { useEffect, useState } from 'react'
import Sidebar from '../components/Sidebar'
import api from '../api'

export default function Reports() {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [section, setSection] = useState('All')
  const [department, setDepartment] = useState('All')
  const [departments, setDepartments] = useState([])
  const [reports, setReports] = useState([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const currentUser = JSON.parse(sessionStorage.getItem('sms_user') || '{}')
  const isAdmin = currentUser.role === 'admin'
  const [permissionRequests, setPermissionRequests] = useState([])

  async function generateReport() {
    setError('')
    try {
      const response = await api.get('/attendance/report', {
        params: { from_date: date, to_date: date, section, department }
      })
      setReports(Array.isArray(response.data) ? response.data : [])
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load attendance report')
    }
  }

  async function downloadExcel() {
    try {
      const response = await api.get('/attendance/report/export', {
        params: { from_date: date, to_date: date, section, department },
        responseType: 'blob'
      })
      const url = URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `attendance-${date}.xls`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setMessage('Attendance report downloaded successfully')
    } catch (err) {
      if (err.response?.data instanceof Blob) {
        try {
          const data = JSON.parse(await err.response.data.text())
          setError(data.message || 'Could not download report')
        } catch { setError('Could not download report') }
      } else setError(err.response?.data?.message || 'Could not download report')
    }
  }

  async function loadPermissionRequests() {
    if (!isAdmin) return
    try {
      const response = await api.get('/attendance/permission-requests')
      setPermissionRequests(response.data || [])
    } catch (err) { setError(err.response?.data?.message || 'Could not load attendance requests') }
  }

  async function updatePermission(id, action) {
    try {
      await api.put(`/attendance/permission-requests/${id}`, { action })
      setMessage(`Request ${action.toLowerCase()} successfully`)
      loadPermissionRequests()
    } catch (err) { setError(err.response?.data?.message || 'Could not update request') }
  }

  useEffect(() => {
    api.get('/departments').then(response => setDepartments(Array.isArray(response.data) ? response.data : [])).catch(() => setDepartments([]))
    generateReport()
    loadPermissionRequests()
  }, [])

  const total = reports.reduce((sum, row) => sum + Number(row.total || 0), 0)
  const present = reports.reduce((sum, row) => sum + Number(row.present || 0), 0)
  const percentage = total ? ((present / total) * 100).toFixed(1) : '0.0'

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        <div className="page-header"><div><h1>Attendance Reports</h1><p>Today&apos;s attendance summary and downloadable report</p></div></div>
        {error && <div className="error-msg">{error}</div>}
        {message && <div className="success-msg">{message}</div>}

        <div className="panel">
          <div className="page-toolbar" style={{ alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
            <div className="form-group" style={{ marginBottom: 0 }}><label>Report Date</label><input className="form-input" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
            <div className="form-group" style={{ marginBottom: 0 }}><label>Department</label><select className="form-input" value={department} onChange={e => setDepartment(e.target.value)}><option value="All">All Departments</option>{departments.map(item => <option key={item.id} value={item.dept_name}>{item.dept_name}</option>)}</select></div>
            <div className="form-group" style={{ marginBottom: 0 }}><label>Section</label><select className="form-input" value={section} onChange={e => setSection(e.target.value)}><option value="All">All Sections</option><option value="A">Section A</option><option value="B">Section B</option><option value="C">Section C</option></select></div>
            <button className="btn btn-primary" onClick={generateReport}>View Report</button>
            <button className="btn btn-secondary" onClick={downloadExcel}>Download Excel</button>
          </div>
        </div>

        <div className="cards-row">
          <div className="stat-card"><div className="label">Present Today</div><div className="value">{present}</div></div>
          <div className="stat-card"><div className="label">Total Records</div><div className="value">{total}</div></div>
          <div className="stat-card"><div className="label">Attendance Percentage</div><div className="value">{percentage}%</div></div>
        </div>

        <div className="panel">
          <div className="panel-header"><h3>{date} Attendance Percentage</h3></div>
          {reports.map(row => {
            const rowTotal = Number(row.total || 0)
            const rowPercentage = rowTotal ? (Number(row.present || 0) / rowTotal) * 100 : 0
            return <div key={row.section} style={{ marginBottom: 16 }}><div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><strong>Section {row.section}</strong><span>{rowPercentage.toFixed(1)}%</span></div><div style={{ background: '#e2e8f0', height: 12, borderRadius: 6 }}><div style={{ width: `${rowPercentage}%`, height: '100%', background: '#16a34a', borderRadius: 6 }} /></div></div>
          })}
          {!reports.length && <p style={{ color: 'var(--text-muted)' }}>No attendance recorded for this date.</p>}
        </div>

        <div className="panel"><div className="panel-header"><h3>Attendance Details</h3></div><div className="table-container"><table><thead><tr><th>Section</th><th>Total</th><th>Present</th><th>Absent</th><th>Leave</th><th>Percentage</th></tr></thead><tbody>{reports.map(row => { const rowTotal = Number(row.total || 0); return <tr key={row.section}><td>Section {row.section}</td><td>{rowTotal}</td><td>{row.present}</td><td>{row.absent}</td><td>{row.leave_count}</td><td>{rowTotal ? ((row.present / rowTotal) * 100).toFixed(1) : '0.0'}%</td></tr> })}</tbody></table></div></div>
        {isAdmin && <div className="panel"><div className="panel-header"><h3>Attendance Edit Requests</h3></div><div className="table-container"><table><thead><tr><th>Date</th><th>Faculty/User</th><th>Class</th><th>Status</th><th>Action</th></tr></thead><tbody>{permissionRequests.filter(item => item.status === 'PENDING').map(item => <tr key={item.id}><td>{item.attendance_date}</td><td>{item.requested_role}</td><td>{item.department} - {item.section}</td><td>{item.status}</td><td><button className="btn btn-primary" onClick={() => updatePermission(item.id, 'APPROVED')}>Approve</button> <button className="btn btn-secondary" onClick={() => updatePermission(item.id, 'REJECTED')}>Reject</button></td></tr>)}{permissionRequests.filter(item => item.status === 'PENDING').length === 0 && <tr><td colSpan="5">No pending requests.</td></tr>}</tbody></table></div></div>}
      </main>
    </div>
  )
}
