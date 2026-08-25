import { useEffect, useState } from 'react'
import Sidebar from '../components/Sidebar'
import api from '../api'

export default function Attendance() {

  const [date, setDate] = useState(
    new Date().toISOString().split('T')[0]
  )

  const [department, setDepartment] = useState('')
  const [departments, setDepartments] = useState([])

  const [section, setSection] = useState('A')

  const [students, setStudents] = useState([])
  const [records, setRecords] = useState({})

  const [submitted, setSubmitted] = useState(false)
  const [editCount, setEditCount] = useState(0)

  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [loadingDepartments, setLoadingDepartments] = useState(true)

  const currentUser = JSON.parse(sessionStorage.getItem('sms_user') || '{}')
  const userRole = String(currentUser.role || 'user').toLowerCase()
  const canMarkAttendance = ['admin', 'faculty', 'faculty_admin'].includes(userRole)


  // =========================================================
  // LOAD DEPARTMENTS
  // =========================================================

  useEffect(() => {
    loadDepartments()
  }, [])


  const loadDepartments = async () => {

    try {

      setLoadingDepartments(true)
      setError('')

      const response = await api.get('/departments')

      const list = Array.isArray(response.data)
        ? response.data
        : []

      /*
        Database returns:

        {
          id: 1,
          dept_code: "CSE",
          dept_name: "Computer Science"
        }
      */

      const departmentList = list
        .map(item => ({
          id: item.id,
          code: item.dept_code || '',
          name: String(
            item.dept_name ||
            item.name ||
            item.department ||
            item.department_name ||
            ''
          ).trim()
        }))
        .filter(item => item.name !== '')


      setDepartments(departmentList)


      // Automatically select first department
      if (departmentList.length > 0) {

        setDepartment(
          departmentList[0].name
        )

      } else {

        setDepartment('')

        setError(
          'No departments found. Please add a department first.'
        )
      }

    } catch (error) {

      console.error(
        'Department loading failed:',
        error
      )

      setDepartments([])
      setDepartment('')

      setError(
        error.response?.data?.message ||
        'Could not load departments.'
      )

    } finally {

      setLoadingDepartments(false)

    }
  }


  // =========================================================
  // LOAD STUDENTS WHEN FILTER CHANGES
  // =========================================================

  useEffect(() => {

    if (
      !loadingDepartments &&
      department &&
      section &&
      date
    ) {

      loadAttendance()

    }

  }, [
    department,
    section,
    date,
    loadingDepartments
  ])


  // =========================================================
  // LOAD STUDENTS + ATTENDANCE
  // =========================================================

  const loadAttendance = async () => {

    if (!department) {
      return
    }

    try {

      setError('')
      setMessage('')
      setEditing(false)

      const response = await api.get(
        '/students',
        {
          params: {
            department: department,
            section: section,
            date: date
          }
        }
      )

      const studentList =
        Array.isArray(response.data)
          ? response.data
          : []


      setStudents(studentList)


      const attendanceResponse = await api.get('/attendance', {
        params: { date, department, section }
      })
      const savedRows = Array.isArray(attendanceResponse.data)
        ? attendanceResponse.data
        : []
      const savedByStudent = Object.fromEntries(
        savedRows.map(row => [row.student_id, row.status])
      )
      const newRecords = {}
      studentList.forEach(student => {
        newRecords[student.id] = savedByStudent[student.id] || ''
      })

      setRecords(newRecords)

      await checkAttendanceStatus()

    } catch (error) {

      console.error(
        'Attendance loading failed:',
        error
      )

      setStudents([])
      setRecords({})

      setError(
        error.response?.data?.message ||
        'Failed to load attendance.'
      )
    }
  }


  // =========================================================
  // CHECK ATTENDANCE STATUS
  // =========================================================

  const checkAttendanceStatus = async () => {

    if (!department) {
      return
    }

    try {

      const response =
        await api.get(
          '/attendance/status',
          {
            params: {
              date: date,
              department: department,
              section: section
            }
          }
        )

      setSubmitted(
        response.data?.submitted === true
      )

      setEditCount(
        Number(
          response.data?.edit_count || 0
        )
      )

    } catch (error) {

      console.error(
        'Status check failed:',
        error
      )

      setSubmitted(false)
      setEditCount(0)
    }
  }


  // =========================================================
  // SET ATTENDANCE STATUS
  // =========================================================

  const setStatus = (
    studentId,
    status
  ) => {

    if (
      submitted &&
      !editing
    ) {
      return
    }

    setRecords(previous => ({
      ...previous,
      [studentId]: status
    }))
  }


  // =========================================================
  // SUBMIT ATTENDANCE
  // =========================================================

  const handleSubmit = async () => {

    if (!canMarkAttendance) {
      setError('Only administrators and faculty can mark attendance.')
      return
    }

    if (saving) {
      return
    }

    setError('')
    setMessage('')


    // IMPORTANT
    // Never send empty department to Flask

    const selectedDepartment =
      String(department || '').trim()


    if (!selectedDepartment) {

      setError(
        'Please select a department before submitting attendance.'
      )

      return
    }


    if (!date) {

      setError(
        'Please select a date.'
      )

      return
    }


    if (!section) {

      setError(
        'Please select a section.'
      )

      return
    }


    if (students.length === 0) {

      setError(
        `No students found for ${selectedDepartment} - Section ${section}.`
      )

      return
    }


    const unmarked =
      students.filter(
        student =>
          !records[student.id]
      )


    if (unmarked.length > 0) {

      setError(
        'Please mark attendance for all students before submitting.'
      )

      return
    }


    try {

      setSaving(true)


      // Always create a fresh payload
      // using the selected department

      const payload = {
        date: date,

        department:
          selectedDepartment,

        section:
          section,

        records:
          students.map(student => ({
            student_id:
              student.id,

            roll_number:
              student.roll_number,

            status:
              records[student.id]
          }))
      }


      console.log(
        'Attendance payload:',
        payload
      )


      const response =
        await api.post(
          '/attendance',
          payload
        )


      setSubmitted(true)

      setEditCount(0)

      setEditing(false)

      await loadAttendance()
      setSubmitted(true)
      setMessage(
        response.data?.message ||
        'Attendance submitted successfully.'
      )

    } catch (error) {

      console.error(
        'Submit attendance error:',
        error
      )


      if (
        error.response?.status === 409 &&
        error.response?.data
          ?.permission_required
      ) {

        setError(
          error.response.data.message
        )

      } else {

        setError(
          error.response?.data?.message ||
          'Failed to submit attendance.'
        )
      }

    } finally {

      setSaving(false)
    }
  }


  // =========================================================
  // UPDATE BUTTON
  // =========================================================

  const handleUpdateClick = async () => {

    if (!canMarkAttendance) {
      setError('Only administrators and faculty can edit attendance.')
      return
    }

    setError('')
    setMessage('')


    if (!department) {

      setError(
        'Please select a department.'
      )

      return
    }


    if (!submitted) {

      setError(
        'Attendance has not been submitted yet.'
      )

      return
    }


    // -------------------------------------------------------
    // SECOND EDIT
    // -------------------------------------------------------

    if (editCount >= 1) {

      try {

        setSaving(true)

        const response =
          await api.put(
            '/attendance/update',
            {
              date: date,

              department:
                department,

              section:
                section,

              records:
                students.map(student => ({
                  student_id:
                    student.id,

                  status:
                    records[student.id]
                }))
            }
          )


        setMessage(
          response.data?.message ||
          'Attendance updated successfully.'
        )

      } catch (error) {

        if (
          error.response?.status === 409 &&
          error.response?.data
            ?.permission_required
        ) {

          setError(
            error.response.data.message
          )

        } else {

          setError(
            error.response?.data?.message ||
            'Admin permission is required.'
          )
        }

      } finally {

        setSaving(false)
      }

      return
    }


    // -------------------------------------------------------
    // FIRST EDIT
    // -------------------------------------------------------

    setEditing(true)

    setMessage(
      'Edit mode enabled. Change attendance and click Save Changes.'
    )
  }


  // =========================================================
  // SAVE FIRST EDIT
  // =========================================================

  const handleSaveEdit = async () => {

    if (saving) {
      return
    }

    setError('')
    setMessage('')


    if (!department) {

      setError(
        'Please select a department.'
      )

      return
    }


    const unmarked =
      students.filter(
        student =>
          !records[student.id]
      )


    if (unmarked.length > 0) {

      setError(
        'Please mark attendance for all students.'
      )

      return
    }


    try {

      setSaving(true)


      const response =
        await api.put(
          '/attendance/update',
          {
            date: date,

            department:
              department,

            section:
              section,

            records:
              students.map(student => ({
                student_id:
                  student.id,

                status:
                  records[student.id]
              }))
          }
        )


      setEditing(false)

      setEditCount(
        Number(
          response.data?.edit_count || 1
        )
      )

      setMessage(
        'Attendance updated successfully. Further editing requires admin permission.'
      )

    } catch (error) {

      if (
        error.response?.status === 409 &&
        error.response?.data
          ?.permission_required
      ) {

        setError(
          error.response.data.message
        )

      } else {

        setError(
          error.response?.data?.message ||
          'Failed to update attendance.'
        )
      }

    } finally {

      setSaving(false)
    }
  }


  // =========================================================
  // CANCEL EDIT
  // =========================================================

  const cancelEdit = () => {

    setEditing(false)

    loadAttendance()
  }


  // =========================================================
  // UI
  // =========================================================

  return (

    <div className="app-shell">

      <Sidebar />

      <div className="main-content">

        <div className="topbar">

          <h1>
            Mark Attendance
          </h1>

        </div>


        <div className="panel">


          {/* =================================================
              FILTERS
          ================================================= */}

          <div
            className="search-bar"
            style={{
              justifyContent:
                'space-between',
              alignItems:
                'flex-end'
            }}
          >

            <div
              style={{
                display: 'flex',
                gap: 12,
                flexWrap: 'wrap'
              }}
            >


              {/* DATE */}

              <div
                className="field"
                style={{
                  marginBottom: 0
                }}
              >

                <label>
                  Date
                </label>

                <input
                  type="date"
                  value={date}
                  onChange={e =>
                    setDate(
                      e.target.value
                    )
                  }
                />

              </div>


              {/* DEPARTMENT */}

              <div
                className="field"
                style={{
                  marginBottom: 0
                }}
              >

                <label>
                  Department
                </label>

                <select
                  value={department}
                  disabled={
                    loadingDepartments ||
                    saving
                  }
                  onChange={e => {

                    const value =
                      e.target.value.trim()

                    setDepartment(value)

                    setSubmitted(false)
                    setEditCount(0)
                    setEditing(false)
                    setMessage('')
                    setError('')

                  }}
                >

                  <option value="">

                    {loadingDepartments
                      ? 'Loading departments...'
                      : 'Select Department'}

                  </option>


                  {departments.map(
                    dept => (

                      <option
                        key={dept.id}
                        value={dept.name}
                      >

                        {dept.code
                          ? `${dept.code} - ${dept.name}`
                          : dept.name}

                      </option>

                    )
                  )}

                </select>

              </div>


              {/* SECTION */}

              <div
                className="field"
                style={{
                  marginBottom: 0
                }}
              >

                <label>
                  Section
                </label>

                <select
                  value={section}
                  disabled={saving}
                  onChange={e =>
                    setSection(
                      e.target.value
                    )
                  }
                >

                  <option value="A">
                    A
                  </option>

                  <option value="B">
                    B
                  </option>

                  <option value="C">
                    C
                  </option>

                </select>

              </div>

            </div>


            {/* =================================================
                BUTTONS
            ================================================= */}

            <div
              style={{
                display: 'flex',
                gap: 10
              }}
            >

              <button
                className="btn btn-primary"
                onClick={
                  handleSubmit
                }
                disabled={
                  saving ||
                  loadingDepartments ||
                  !department ||
                  students.length === 0
                }
              >

                {saving
                  ? 'Submitting...'
                  : 'Submit Attendance'}

              </button>


              {submitted &&
                !editing && (

                  <button
                    className="btn btn-primary"
                    onClick={
                      handleUpdateClick
                    }
                    disabled={saving}
                  >

                    Update

                  </button>

                )}


              {editing && (

                <>

                  <button
                    className="btn btn-primary"
                    onClick={
                      handleSaveEdit
                    }
                    disabled={saving}
                  >

                    {saving
                      ? 'Saving...'
                      : 'Save Changes'}

                  </button>


                  <button
                    className="btn"
                    onClick={
                      cancelEdit
                    }
                    disabled={saving}
                  >

                    Cancel

                  </button>

                </>

              )}

            </div>

          </div>


          {/* =================================================
              SUCCESS MESSAGE
          ================================================= */}

          {message && (

            <div
              style={{
                color:
                  'var(--green)',
                marginTop: 15,
                padding: 12,
                fontWeight: 600
              }}
            >

              {message}

            </div>

          )}


          {/* =================================================
              ERROR MESSAGE
          ================================================= */}

          {error && (

            <div
              style={{
                color: 'red',
                marginTop: 15,
                padding: 12,
                background:
                  '#fff1f2',
                border:
                  '1px solid #fecdd3',
                borderRadius: 8,
                fontWeight: 600
              }}
            >

              {error}

            </div>

          )}


          {/* =================================================
              CURRENT STATUS
          ================================================= */}

          {submitted && (

            <div
              style={{
                marginTop: 15,
                marginBottom: 15,
                padding: 12,
                borderRadius: 8,
                background:
                  '#f0fdf4',
                border:
                  '1px solid #86efac',
                fontWeight: 600
              }}
            >

              Attendance submitted for:

              {' '}

              {department}
              {' - '}
              Section {section}
              {' - '}
              {date}

              <br />

              {editCount === 0
                ? 'One edit is available.'
                : 'The one allowed edit has already been used. Admin permission is required for another edit.'}

            </div>

          )}


          {/* =================================================
              TABLE
          ================================================= */}

          <table>

            <thead>

              <tr>

                <th>
                  Roll No
                </th>

                <th>
                  Name
                </th>

                <th>
                  Department
                </th>

                <th>
                  Section
                </th>

                <th>
                  Status
                </th>

              </tr>

            </thead>


            <tbody>

              {students.length > 0 ? (

                students.map(student => (

                  <tr
                    key={student.id}
                  >

                    <td>
                      {student.roll_number}
                    </td>

                    <td>
                      {student.full_name}
                    </td>

                    <td>
                      {student.department}
                    </td>

                    <td>
                      {student.section}
                    </td>

                    <td>

                      <select
                        value={
                          records[
                            student.id
                          ] || ''
                        }
                        disabled={
                          submitted &&
                          !editing
                        }
                        onChange={e =>
                          setStatus(
                            student.id,
                            e.target.value
                          )
                        }
                        style={{
                          padding:
                            '6px 10px',
                          borderRadius: 6,
                          border:
                            '1px solid var(--border)'
                        }}
                      >

                        <option value="">
                          Not Marked
                        </option>

                        <option value="Present">
                          Present
                        </option>

                        <option value="Absent">
                          Absent
                        </option>

                        <option value="Leave">
                          Leave
                        </option>

                      </select>

                    </td>

                  </tr>

                ))

              ) : (

                <tr>

                  <td
                    colSpan="5"
                    style={{
                      textAlign:
                        'center',
                      padding: 30
                    }}
                  >

                    {loadingDepartments
                      ? 'Loading departments...'
                      : department
                        ? 'No students found.'
                        : 'Select a department.'}

                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>

      </div>

    </div>
  )
}