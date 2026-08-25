import { useEffect, useState } from 'react'
import Sidebar from '../components/Sidebar'
import FacultyScheduleModal from "../components/FacultyScheduleModal";
export default function Faculty() {

  const [faculty, setFaculty] = useState([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewingSchedule, setViewingSchedule] = useState(null);
  const [form, setForm] = useState({
    faculty_id: '',
    full_name: '',
    department: '',
    email: '',
    phone: '',
    salary: ''
  })

  const token = sessionStorage.getItem('sms_token')

  const userRole =
    sessionStorage.getItem('role') ||
    JSON.parse(
      sessionStorage.getItem('sms_user') || '{}'
    ).role ||
    'user'

  const isAdmin = userRole === 'admin'


  async function loadFaculty() {

    try {

      setLoading(true)
      setError('')

      if (!token) {
        throw new Error(
          'Login token is missing. Please login again.'
        )
      }

      const response = await fetch(
        `/api/faculty?search=${encodeURIComponent(search)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {

        throw new Error(
          data.message ||
          data.error ||
          'Could not load faculty'
        )
      }

      setFaculty(data)

    } catch (err) {

      console.error(
        'FACULTY LOAD ERROR:',
        err
      )

      setError(err.message)

    } finally {

      setLoading(false)

    }
  }


  useEffect(() => {

    loadFaculty()

  }, [search])


  function handleChange(e) {

    const {
      name,
      value
    } = e.target

    setForm(prev => ({
      ...prev,
      [name]: value
    }))
  }


  function openAddForm() {

    if (!isAdmin) {
      return
    }

    setError('')
    setMessage('')

    setEditingId(null)

    setForm({
      faculty_id: '',
      full_name: '',
      department: '',
      email: '',
      phone: '',
      salary: ''
    })

    setShowForm(true)
  }


  function openEditForm(item) {

    if (!isAdmin) {
      return
    }

    setError('')
    setMessage('')

    setEditingId(item.id)

    setForm({
      faculty_id: item.faculty_id || '',
      full_name: item.full_name || '',
      department: item.department || '',
      email: item.email || '',
      phone: item.phone || '',
      salary: item.salary ?? ''
    })

    setShowForm(true)
  }


  async function saveFaculty(e) {

    e.preventDefault()

    if (!isAdmin) {
      setError(
        'Only admin can add or edit faculty.'
      )
      return
    }

    try {

      setError('')
      setMessage('')

      if (!token) {
        throw new Error(
          'Login token is missing. Please login again.'
        )
      }

      const url = editingId
        ? `/api/faculty/${editingId}`
        : '/api/faculty'

      const method = editingId
        ? 'PUT'
        : 'POST'

      const response = await fetch(
        url,
        {
          method: method,

          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },

          body: JSON.stringify({
            faculty_id: form.faculty_id.trim(),
            full_name: form.full_name.trim(),
            department: form.department.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
            salary: form.salary === ''
              ? null
              : Number(form.salary)
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {

        throw new Error(
          data.message ||
          data.error ||
          'Could not save faculty'
        )
      }

      setMessage(
        editingId
          ? 'Faculty updated successfully.'
          : 'Faculty added successfully.'
      )

      setForm({
        faculty_id: '',
        full_name: '',
        department: '',
        email: '',
        phone: '',
        salary: ''
      })

      setEditingId(null)
      setShowForm(false)

      await loadFaculty()

      setTimeout(() => {
        setMessage('')
      }, 3000)

    } catch (err) {

      console.error(
        'SAVE FACULTY ERROR:',
        err
      )

      setError(err.message)

    }
  }


  async function deleteFaculty(id) {

    if (!isAdmin) {
      setError(
        'Only admin can delete faculty.'
      )
      return
    }

    const confirmDelete = window.confirm(
      'Are you sure you want to delete this faculty?'
    )

    if (!confirmDelete) {
      return
    }

    try {

      setError('')
      setMessage('')

      const response = await fetch(
        `/api/faculty/${id}`,
        {
          method: 'DELETE',

          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {

        throw new Error(
          data.message ||
          data.error ||
          'Could not delete faculty'
        )
      }

      setMessage(
        'Faculty deleted successfully.'
      )

      await loadFaculty()

      setTimeout(() => {
        setMessage('')
      }, 3000)

    } catch (err) {

      console.error(
        'DELETE FACULTY ERROR:',
        err
      )

      setError(err.message)

    }
  }


  function closeForm() {

    setShowForm(false)
    setEditingId(null)

    setForm({
      faculty_id: '',
      full_name: '',
      department: '',
      email: '',
      phone: '',
      salary: ''
    })
  }


  return (
    <div className="app-shell">

      <Sidebar />

      <main className="main-content">

        <div className="page-header">

          <div>

            <h1>
              Faculty Management
            </h1>

            <p>
              Manage faculty information and records
            </p>

          </div>

          {isAdmin && (

            <button
              className="add-button"
              onClick={openAddForm}
            >
              + Add Faculty
            </button>

          )}

        </div>


        {error && (

          <div className="error-msg">
            {error}
          </div>

        )}


        {message && (

          <div className="success-msg">
            {message}
          </div>

        )}


        {showForm && isAdmin && (

          <div className="panel">

            <div className="panel-header">

              <h3>

                {editingId
                  ? 'Edit Faculty'
                  : 'Add New Faculty'}

              </h3>

              <button
                type="button"
                className="modal-close"
                onClick={closeForm}
              >
                ×
              </button>

            </div>


            <form onSubmit={saveFaculty}>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    'repeat(2, 1fr)',
                  gap: '16px'
                }}
              >

                <div className="form-group">

                  <label>
                    Faculty ID
                  </label>

                  <input
                    className="form-input"
                    name="faculty_id"
                    value={form.faculty_id}
                    onChange={handleChange}
                    required
                  />

                </div>


                <div className="form-group">

                  <label>
                    Full Name
                  </label>

                  <input
                    className="form-input"
                    name="full_name"
                    value={form.full_name}
                    onChange={handleChange}
                    required
                  />

                </div>


                <div className="form-group">

                  <label>
                    Department
                  </label>

                  <input
                    className="form-input"
                    name="department"
                    value={form.department}
                    onChange={handleChange}
                  />

                </div>


                <div className="form-group">

                  <label>
                    Email
                  </label>

                  <input
                    className="form-input"
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                  />

                </div>


                <div className="form-group">

                  <label>
                    Phone
                  </label>

                  <input
                    className="form-input"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                  />

                </div>


                <div className="form-group">

                  <label>
                    Salary
                  </label>

                  <input
                    className="form-input"
                    type="number"
                    name="salary"
                    value={form.salary}
                    onChange={handleChange}
                  />

                </div>

              </div>


              <div className="form-actions">

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="btn btn-primary"
                >
                  {editingId
                    ? 'Update Faculty'
                    : 'Save Faculty'}
                </button>

              </div>

            </form>

          </div>

        )}


        <div className="panel">

          <div className="page-toolbar">

            <div className="filter-group">

              <input
                className="search-input"
                type="search"
                placeholder="Search faculty..."
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
              />

            </div>

          </div>


          <div className="table-container">

            <table>

              <thead>

                <tr>

                  <th>
                    Faculty ID
                  </th>

                  <th>
                    Name
                  </th>

                  <th>
                    Department
                  </th>

                  <th>
                    Email
                  </th>

                  <th>
                    Phone
                  </th>
                  <th>
                    Schedule
                  </th>

                  {isAdmin && (

                    <th>
                      Salary
                    </th>

                  )}

                  {isAdmin && (

                    <th>
                      Action
                    </th>

                  )}

                </tr>

              </thead>


              <tbody>

                {loading ? (

                  <tr>

                    <td
                      colSpan={
                        isAdmin ? 8 : 6
                      }
                      className="empty-message"
                    >
                      Loading faculty...
                    </td>

                  </tr>

                ) : faculty.length === 0 ? (

                  <tr>

                    <td
                      colSpan={
                        isAdmin ? 8 : 6
                      }
                      className="empty-message"
                    >
                      No faculty found
                    </td>

                  </tr>

                ) : (

                  faculty.map((item) => (

                    <tr key={item.id}>

                      <td>
                        {item.faculty_id}
                      </td>

                      <td>
                        {item.full_name}
                      </td>

                      <td>
                        {item.department}
                      </td>

                      <td>
                        {item.email}
                      </td>

                      <td>
                        {item.phone}
                      </td>
                      <td>
  <button
    className="edit-btn"
    title="Schedule"
    onClick={() => setViewingSchedule(item)}
  >
    🕘
  </button>
</td>

                      {isAdmin && (

                        <td>
                          ₹{item.salary}
                        </td>

                      )}

                      {isAdmin && (

                        <td>

                          <div className="action-buttons">

                            <button
                              type="button"
                              className="edit-btn"
                              title="Edit"
                              onClick={() =>
                                openEditForm(item)
                              }
                            >
                              ✏️
                            </button>

                            <button
                              type="button"
                              className="delete-btn"
                              title="Delete"
                              onClick={() =>
                                deleteFaculty(item.id)
                              }
                            >
                              🗑️
                            </button>

                          </div>

                        </td>

                      )}

                    </tr>

                  ))

                )}

              </tbody>

            </table>

          </div>

        </div>
        {viewingSchedule && (
  <FacultyScheduleModal
    faculty={viewingSchedule}
    isAdmin={isAdmin}
    onClose={() => setViewingSchedule(null)}
  />
)}
      </main>

    </div>
  )
}