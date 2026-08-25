import { NavLink, useNavigate } from 'react-router-dom'

export default function Sidebar() {
  const navigate = useNavigate()

  function logout() {
    sessionStorage.removeItem('sms_user')
    sessionStorage.removeItem('sms_token')
    sessionStorage.removeItem('sms_profile')
    window.location.assign('/login')
  }

  return (
    <aside className="sidebar">

      <div className="sidebar-header">
        <span className="sidebar-logo">🎓</span>
        <span>SMS Dashboard</span>
      </div>

      <nav className="sidebar-menu">

        <NavLink to="/dashboard">📊 Dashboard</NavLink>
        <NavLink to="/student-management">👩‍🎓 User Management</NavLink>
        <NavLink to="/students">🎓 Students</NavLink>
        <NavLink to="/faculty">👨‍🏫 Faculty</NavLink>
        <NavLink to="/departments">🏢 Departments</NavLink>
        <NavLink to="/attendance">📝 Attendance</NavLink>
        <NavLink to="/reports">📈 Reports</NavLink>
        <NavLink to="/announcements">📣 Announcements</NavLink>
        <NavLink to="/messages">✉️ Messages</NavLink>
        <NavLink to="/profile">👤 Profile</NavLink>

      </nav>

      <button className="sidebar-logout" onClick={logout}>
        🚪 Logout
      </button>

    </aside>
  )
}