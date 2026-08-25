import { useEffect, useState } from 'react'
import Sidebar from '../components/Sidebar'

export default function Students() {
  const [students, setStudents] = useState([])
  const [attendance, setAttendance] = useState({})
  const [attendanceRecords, setAttendanceRecords] = useState({})

  const [attendanceSaving, setAttendanceSaving] = useState(false)

  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('All')
  const [section, setSection] = useState('All')

  const [showAttendanceConfirm, setShowAttendanceConfirm] =
    useState(false)

  const [showPreviousDateConfirm, setShowPreviousDateConfirm] =
    useState(false)

  const [pendingDate, setPendingDate] = useState('')
  const [showCalendar, setShowCalendar] = useState(false)

  const [loading, setLoading] = useState(false)
  const [attendanceSubmitting, setAttendanceSubmitting] =
    useState(false)

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const token =
    sessionStorage.getItem('sms_token') ||
    sessionStorage.getItem('access_token') ||
    sessionStorage.getItem('accessToken')

  let storedUser = {}

  try {
    storedUser = JSON.parse(
      sessionStorage.getItem('sms_user') || '{}'
    )
  } catch {
    storedUser = {}
  }

  const userRole =
    sessionStorage.getItem('role') ||
    storedUser.role ||
    'user'

  const isAdmin =
    String(userRole).toLowerCase() === 'admin'

  const canMarkAttendance = [
    'admin',
    'faculty',
    'faculty_admin'
  ].includes(String(userRole).toLowerCase())

  function getLocalDateString(date = new Date()) {
    const year = date.getFullYear()

    const month = String(
      date.getMonth() + 1
    ).padStart(2, '0')

    const day = String(
      date.getDate()
    ).padStart(2, '0')

    return `${year}-${month}-${day}`
  }

  const today = getLocalDateString()

  const [selectedDate, setSelectedDate] =
    useState(today)

  const [previousDateApproved, setPreviousDateApproved] =
    useState(true)
  const [previousPermissionRequestId, setPreviousPermissionRequestId] =
    useState(null)
  const [permissionReason, setPermissionReason] = useState('')
  const [permissionRequestSending, setPermissionRequestSending] = useState(false)

  const [calendarMonth, setCalendarMonth] =
    useState(
      new Date(
        Number(today.substring(0, 4)),
        Number(today.substring(5, 7)) - 1,
        1
      )
    )

  function isPreviousDate(date) {
    return date !== today
  }

  function isSundayDate(date) {
    return date.getDay() === 0
  }

  function isSecondSaturdayDate(date) {
    if (date.getDay() !== 6) {
      return false
    }

    const day = date.getDate()

    return day >= 8 && day <= 14
  }

  function isHolidayDate(date) {
    return (
      isSundayDate(date) ||
      isSecondSaturdayDate(date)
    )
  }

  function isWeeklyHoliday(dateString) {
    const date = new Date(
      `${dateString}T00:00:00`
    )

    return isHolidayDate(date)
  }

  function getHolidayName(dateString) {
    const date = new Date(
      `${dateString}T00:00:00`
    )

    if (isSundayDate(date)) {
      return 'Sunday'
    }

    if (isSecondSaturdayDate(date)) {
      return 'Second Saturday'
    }

    return ''
  }

  function formatDateForDisplay(dateString) {
    if (!dateString) {
      return ''
    }

    const parts = dateString.split('-')

    if (parts.length !== 3) {
      return dateString
    }

    return `${parts[2]}-${parts[1]}-${parts[0]}`
  }

  function getCalendarDays(year, month) {
    const firstDay =
      new Date(year, month, 1).getDay()

    const daysInMonth =
      new Date(
        year,
        month + 1,
        0
      ).getDate()

    const days = []

    for (
      let i = 0;
      i < firstDay;
      i++
    ) {
      days.push(null)
    }

    for (
      let day = 1;
      day <= daysInMonth;
      day++
    ) {
      days.push(
        new Date(
          year,
          month,
          day
        )
      )
    }

    return days
  }

  function getDateStringFromDate(date) {
    return getLocalDateString(date)
  }

  function isFutureDate(date) {
    return (
      getDateStringFromDate(date) >
      today
    )
  }

  function isCurrentMonth() {
    const current = new Date()

    return (
      calendarMonth.getFullYear() ===
        current.getFullYear() &&
      calendarMonth.getMonth() ===
        current.getMonth()
    )
  }

  function goToPreviousMonth() {
    setCalendarMonth(
      new Date(
        calendarMonth.getFullYear(),
        calendarMonth.getMonth() - 1,
        1
      )
    )
  }

  function goToNextMonth() {
    if (isCurrentMonth()) {
      return
    }

    const nextMonth =
      new Date(
        calendarMonth.getFullYear(),
        calendarMonth.getMonth() + 1,
        1
      )

    const currentMonth =
      new Date(
        new Date().getFullYear(),
        new Date().getMonth(),
        1
      )

    if (nextMonth > currentMonth) {
      return
    }

    setCalendarMonth(nextMonth)
  }

  function selectCalendarDate(date) {
    if (!date) {
      return
    }

    const dateString =
      getDateStringFromDate(date)

    if (isFutureDate(date)) {
      return
    }

    setError('')
    setMessage('')

    if (isHolidayDate(date)) {
      setError(
        `${
          isSundayDate(date)
            ? 'Sunday'
            : 'Second Saturday'
        } is a holiday. Attendance cannot be submitted on this date.`
      )

      setSelectedDate(dateString)
      setPreviousDateApproved(false)
      setShowCalendar(false)

      return
    }

    setPreviousDateApproved(userRole === 'admin' || !isPreviousDate(dateString))
    setPreviousPermissionRequestId(null)
    setSelectedDate(dateString)
    setShowCalendar(false)
  }

  function openCalendar() {
    const selected =
      new Date(
        `${selectedDate}T00:00:00`
      )

    setCalendarMonth(
      new Date(
        selected.getFullYear(),
        selected.getMonth(),
        1
      )
    )

    setShowCalendar(
      previous => !previous
    )
  }

  async function loadStudents() {
    try {
      setLoading(true)
      setError('')

      if (!token) {
        throw new Error(
          'Login token is missing. Please login again.'
        )
      }

      const params =
        new URLSearchParams()

      if (search.trim()) {
        params.append(
          'search',
          search.trim()
        )
      }

      if (department !== 'All') {
        params.append(
          'department',
          department
        )
      }

      if (section !== 'All') {
        params.append(
          'section',
          section
        )
      }

      const queryString =
        params.toString()

      const response =
        await fetch(
          `/api/students${
            queryString
              ? `?${queryString}`
              : ''
          }`,
          {
            method: 'GET',
            headers: {
              Authorization:
                `Bearer ${token}`,
              'Content-Type':
                'application/json'
            }
          }
        )

      const data =
        await response.json()

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.error ||
            'Could not load students'
        )
      }

      setStudents(
        Array.isArray(data)
          ? data
          : data.students || []
      )
    } catch (err) {
      console.error(
        'LOAD STUDENTS ERROR:',
        err
      )

      setError(
        err.message ||
          'Could not load students'
      )
    } finally {
      setLoading(false)
    }
  }
  async function loadAttendance(
    date = selectedDate
  ) {
    try {
      if (!token) {
        return
      }

      const response =
        await fetch(
          `/api/attendance?date=${date}`,
          {
            method: 'GET',
            headers: {
              Authorization:
                `Bearer ${token}`,
              'Content-Type':
                'application/json'
            }
          }
        )

      const data =
        await response.json()

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.error ||
            'Could not load attendance'
        )
      }

      const attendanceMap = {}
      const recordsMap = {}

      if (Array.isArray(data)) {
        data.forEach(record => {
          recordsMap[
            record.student_id
          ] = record

          if (
            record.status ===
              'Present' ||
            record.status ===
              'Absent' ||
            record.status ===
              'Leave'
          ) {
            attendanceMap[
              record.student_id
            ] = record.status
          }
        })
      }

      setAttendance(
        attendanceMap
      )

      setAttendanceRecords(
        recordsMap
      )
    } catch (err) {
      console.error(
        'LOAD ATTENDANCE ERROR:',
        err
      )

      setAttendance({})
      setAttendanceRecords({})
    }
  }


  useEffect(() => {
    loadStudents()
  }, [])

  useEffect(() => {
    loadAttendance(selectedDate)
  }, [selectedDate])

  useEffect(() => {
    const timer =
      setTimeout(() => {
        loadStudents()
      }, 300)

    return () =>
      clearTimeout(timer)
  }, [
    search,
    department,
    section
  ])

  function cancelPreviousDate() {
    setShowPreviousDateConfirm(
      false
    )

    setPendingDate('')
    setPermissionReason('')

    setPreviousDateApproved(
      false
    )
    setPreviousPermissionRequestId(null)

    setSelectedDate(today)

    setError('')

    loadAttendance(today)
  }

  async function sendPreviousDateRequest() {
    if (permissionRequestSending) {
      return
    }

    if (department === 'All' || section === 'All') {
      setError('Select one department and section before sending the request.')
      return
    }

    if (!permissionReason.trim()) {
      setError('Please enter a reason for the previous-date attendance request.')
      return
    }

    try {
      setPermissionRequestSending(true)
      const response = await fetch('/api/attendance/permission-requests', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          date: pendingDate,
          department,
          section,
          reason: permissionReason.trim()
        })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not send attendance request')

      setPreviousPermissionRequestId(data.request_id)
      setPreviousDateApproved(data.status === 'APPROVED')
      setShowPreviousDateConfirm(false)
      setPendingDate('')
      setPermissionReason('')
      setMessage(
        data.status === 'APPROVED'
          ? 'Permission approved. You can mark attendance now.'
          : 'Request sent to admin. You can mark attendance after approval.'
      )
    } catch (error) {
      setError(error.message)
    } finally {
      setPermissionRequestSending(false)
    }
  }

  function selectAttendance(
    student,
    status
  ) {
    if (!canMarkAttendance) {
      return
    }

    if (
      isWeeklyHoliday(
        selectedDate
      )
    ) {
      setError(
        `${getHolidayName(
          selectedDate
        )} is a holiday. Attendance cannot be marked.`
      )

      return
    }

    setError('')
    setMessage('')

    setAttendance(previous => {
      const updated = {
        ...previous
      }

      if (status === 'Clear') {
        delete updated[
          student.id
        ]
      } else {
        updated[
          student.id
        ] = status
      }

      return updated
    })
  }

  function openAttendanceConfirmation() {
    if (!canMarkAttendance) {
      return
    }

    setError('')
    setMessage('')

    if (
      isWeeklyHoliday(
        selectedDate
      )
    ) {
      setError(
        `${getHolidayName(
          selectedDate
        )} is a holiday. Attendance cannot be submitted on this date.`
      )

      return
    }

    if (students.length === 0) {
      setError(
        'There are no students to submit attendance for.'
      )

      return
    }

    const unmarkedStudents =
      students.filter(
        student =>
          attendance[
            student.id
          ] !== 'Present' &&
          attendance[
            student.id
          ] !== 'Absent'
      )

    if (
      unmarkedStudents.length > 0
    ) {
      setError(
        `Please mark Present or Absent for all ${unmarkedStudents.length} unmarked student(s) before submitting.`
      )

      return
    }

    if (isPreviousDate(selectedDate) && !previousDateApproved) {
      setPendingDate(selectedDate)
      setPermissionReason('')
      setShowPreviousDateConfirm(true)
      return
    }

    setShowAttendanceConfirm(
      true
    )
  }

  function cancelAttendanceSubmit() {
    if (attendanceSubmitting) {
      return
    }

    setShowAttendanceConfirm(
      false
    )

    setError('')
  }

  async function submitAttendance() {
    if (!canMarkAttendance) {
      return
    }

    if (
      isWeeklyHoliday(
        selectedDate
      )
    ) {
      setError(
        `${getHolidayName(
          selectedDate
        )} is a holiday. Attendance cannot be submitted on this date.`
      )

      setShowAttendanceConfirm(
        false
      )

      return
    }

    try {
      setAttendanceSubmitting(
        true
      )

      setError('')
      setMessage('')

      if (!token) {
        throw new Error(
          'Login token is missing. Please login again.'
        )
      }

      const sectionsToSubmit =
        section === 'All'
          ? [
              ...new Set(
                students.map(
                  student =>
                    student.section
                )
              )
            ]
          : [section]

      for (
        const currentSection
        of sectionsToSubmit
      ) {
        const sectionStudents =
          students.filter(
            student =>
              student.section ===
              currentSection
          )

        if (
          sectionStudents.length ===
          0
        ) {
          continue
        }

        const records =
          sectionStudents.map(
            student => ({
              student_id:
                student.id,

              roll_number:
                student.roll_number,

              status:
                attendance[
                  student.id
                ]
            })
          )

        const response =
          await fetch(
            '/api/attendance',
            {
              method: 'POST',

              headers: {
                Authorization:
                  `Bearer ${token}`,

                'Content-Type':
                  'application/json'
              },

              body: JSON.stringify({
                date: selectedDate,
                section:
                  currentSection,
                permission_request_id: previousPermissionRequestId,
                records
              })
            }
          )

        const data = 
          await response.json()

        if (!response.ok) {
          throw new Error(
            data.message ||
              data.error ||
              `Could not submit attendance for Section ${currentSection}`
          )
        }
      }

      setShowAttendanceConfirm(
        false
      )

      setMessage(
        `Attendance submitted successfully for ${formatDateForDisplay(
          selectedDate
        )}.`
      )

      await loadAttendance(
        selectedDate
      )

      setTimeout(() => {
        setMessage('')
      }, 3000)
    } catch (err) {
      console.error(
        'SUBMIT ATTENDANCE ERROR:',
        err
      )

      setError(
        err.message ||
          'Could not submit attendance'
      )

      setShowAttendanceConfirm(
        false
      )
    } finally {
      setAttendanceSubmitting(
        false
      )
    }
  }


  const calendarDays =
    getCalendarDays(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth()
    )

  const monthName =
    calendarMonth.toLocaleString(
      'default',
      {
        month: 'long'
      }
    )

  const calendarYear =
    calendarMonth.getFullYear()


  const presentCount =
    students.filter(
      student =>
        attendance[
          student.id
        ] === 'Present'
    ).length

  const absentCount =
    students.filter(
      student =>
        attendance[
          student.id
        ] === 'Absent'
    ).length

  const unmarkedCount =
    students.filter(
      student =>
        attendance[
          student.id
        ] !== 'Present' &&
        attendance[
          student.id
        ] !== 'Absent'
    ).length


  return (
    <div className="app-shell">

      <Sidebar />

      <main className="main-content">

        {/* PAGE HEADER */}

        <div className="page-header">

          <div>

            <h1>
              Students
            </h1>

            <p>
              {canMarkAttendance
                ? 'View student information and manage attendance'
                : 'View student information and attendance status'}
            </p>

          </div>

        </div>

        {/* SUCCESS MESSAGE */}

        {message && (
          <div className="success-msg">
            {message}
          </div>
        )}

        {/* ERROR MESSAGE */}

        {error &&
          !showPreviousDateConfirm &&
          !showAttendanceConfirm && (
            <div className="error-msg">
              {error}
            </div>
          )}

        {/* MAIN PANEL */}

        <div className="panel students-panel">

          {/* FILTERS */}

          <div className="student-filters">

            <input
              type="text"
              placeholder="Search by name or roll number..."
              value={search}
              onChange={e =>
                setSearch(
                  e.target.value
                )
              }
              className="search-input"
            />

            <select
              value={department}
              onChange={e =>
                setDepartment(
                  e.target.value
                )
              }
              className="filter-select"
            >

              <option value="All">
                All Departments
              </option>

              <option value="CSE">
                CSE
              </option>

              <option value="ECE">
                ECE
              </option>

              <option value="IT">
                IT
              </option>

            </select>

            <select
              value={section}
              onChange={e =>
                setSection(
                  e.target.value
                )
              }
              className="filter-select"
            >

              <option value="All">
                All Sections
              </option>

              <option value="A">
                Section A
              </option>

              <option value="B">
                Section B
              </option>

              <option value="C">
                Section C
              </option>

            </select>

          </div>

          {/* ATTENDANCE HEADER */}

          <div className="attendance-heading">

            <div>

              <h3>
                Student Attendance
              </h3>

              <p>
                Attendance for{' '}
                {formatDateForDisplay(
                  selectedDate
                )}
              </p>

            </div>

            {/* DATE SELECTOR */}

            <div
              className="attendance-date-box"
              style={{
                position:
                  'relative'
              }}
            >

              <label>
                Select Attendance Date
              </label>

              <button
                type="button"
                onClick={
                  openCalendar
                }
                style={{
                  width:
                    '135px',

                  height:
                    '38px',

                  background:
                    'white',

                  border:
                    '1px solid #cbd5e1',

                  borderRadius:
                    '7px',

                  cursor:
                    'pointer',

                  textAlign:
                    'left',

                  padding:
                    '0 10px',

                  fontSize:
                    '13px'
                }}
              >

                {formatDateForDisplay(
                  selectedDate
                )}

                <span
                  style={{
                    float:
                      'right'
                  }}
                >
                  📅
                </span>

              </button>

              {/* CALENDAR */}

              {showCalendar && (

                <div
                  style={{
                    position:
                      'absolute',

                    top:
                      '68px',

                    left:
                      '0',

                    width:
                      '285px',

                    background:
                      '#ffffff',

                    border:
                      '1px solid #cbd5e1',

                    borderRadius:
                      '8px',

                    boxShadow:
                      '0 8px 25px rgba(0,0,0,0.15)',

                    zIndex:
                      1000,

                    padding:
                      '12px'
                  }}
                >

                  {/* CALENDAR HEADER */}

                  <div
                    style={{
                      display:
                        'flex',

                      justifyContent:
                        'space-between',

                      alignItems:
                        'center',

                      marginBottom:
                        '12px'
                    }}
                  >

                    <button
                      type="button"
                      onClick={
                        goToPreviousMonth
                      }
                      style={{
                        border:
                          'none',

                        background:
                          'transparent',

                        fontSize:
                          '20px',

                        cursor:
                          'pointer'
                      }}
                    >
                      ←
                    </button>

                    <strong>
                      {monthName}{' '}
                      {calendarYear}
                    </strong>

                    <button
                      type="button"
                      onClick={
                        goToNextMonth
                      }
                      disabled={
                        isCurrentMonth()
                      }
                      style={{
                        border:
                          'none',

                        background:
                          'transparent',

                        fontSize:
                          '20px',

                        cursor:
                          isCurrentMonth()
                            ? 'not-allowed'
                            : 'pointer',

                        opacity:
                          isCurrentMonth()
                            ? 0.4
                            : 1
                      }}
                    >
                      →
                    </button>

                  </div>

                  {/* WEEK DAYS */}

                  <div
                    style={{
                      display:
                        'grid',

                      gridTemplateColumns:
                        'repeat(7, 1fr)',

                      textAlign:
                        'center',

                      fontSize:
                        '12px',

                      fontWeight:
                        '600',

                      marginBottom:
                        '5px'
                    }}
                  >

                    <div>Sun</div>
                    <div>Mon</div>
                    <div>Tue</div>
                    <div>Wed</div>
                    <div>Thu</div>
                    <div>Fri</div>
                    <div>Sat</div>

                  </div>

                  {/* DAYS */}

                  <div
                    style={{
                      display:
                        'grid',

                      gridTemplateColumns:
                        'repeat(7, 1fr)',

                      gap:
                        '4px'
                    }}
                  >

                    {calendarDays.map(
                      (
                        date,
                        index
                      ) => {

                        if (!date) {

                          return (
                            <div
                              key={`empty-${index}`}
                              style={{
                                height:
                                  '43px'
                              }}
                            />
                          )

                        }

                        const dateString =
                          getDateStringFromDate(
                            date
                          )

                        const holiday =
                          isHolidayDate(
                            date
                          )

                        const future =
                          isFutureDate(
                            date
                          )

                        const selected =
                          dateString ===
                          selectedDate

                        return (
                          <button
                            key={
                              dateString
                            }
                            type="button"
                            onClick={() =>
                              selectCalendarDate(
                                date
                              )
                            }
                            disabled={
                              future
                            }
                            style={{
                              height:
                                '43px',

                              border:
                                selected
                                  ? '2px solid #2563eb'
                                  : '1px solid transparent',

                              borderRadius:
                                '5px',

                              background:
                                selected
                                  ? '#eff6ff'
                                  : holiday
                                    ? '#f8fafc'
                                    : 'white',

                              cursor:
                                future
                                  ? 'not-allowed'
                                  : 'pointer',

                              opacity:
                                future
                                  ? 0.35
                                  : 1,

                              padding:
                                '2px',

                              display:
                                'flex',

                              flexDirection:
                                'column',

                              alignItems:
                                'center',

                              justifyContent:
                                'center'
                            }}
                          >

                            <span
                              style={{
                                fontSize:
                                  '13px',

                                fontWeight:
                                  selected
                                    ? '700'
                                    : '400'
                              }}
                            >
                              {date.getDate()}
                            </span>

                            {holiday && (

                              <span
                                style={{
                                  fontSize:
                                    '9px',

                                  fontWeight:
                                    '700',

                                  marginTop:
                                    '1px',

                                  color:
                                    '#dc2626'
                                }}
                              >
                                W
                              </span>

                            )}

                          </button>
                        )
                      }
                    )}

                  </div>

                  {/* CALENDAR FOOTER */}

                  <div
                    style={{
                      marginTop:
                        '10px',

                      borderTop:
                        '1px solid #e5e7eb',

                      paddingTop:
                        '8px',

                      display:
                        'flex',

                      justifyContent:
                        'space-between',

                      fontSize:
                        '11px'
                    }}
                  >

                    <span>
                      <strong>
                        W
                      </strong>{' '}
                      = Holiday
                    </span>

                    <button
                      type="button"
                      onClick={() => {

                        setSelectedDate(
                          today
                        )

                        setPreviousDateApproved(
                          true
                        )

                        setCalendarMonth(
                          new Date(
                            new Date().getFullYear(),
                            new Date().getMonth(),
                            1
                          )
                        )

                        setShowCalendar(
                          false
                        )

                        setError('')

                      }}
                      style={{
                        border:
                          'none',

                        background:
                          'transparent',

                        color:
                          '#2563eb',

                        cursor:
                          'pointer'
                      }}
                    >
                      Today
                    </button>

                  </div>

                </div>
              )}

            </div>

            {/* ATTENDANCE INFO */}

            <div className="attendance-info">

              {isWeeklyHoliday(
                selectedDate
              )
                ? 'W - Holiday / No attendance'
                : canMarkAttendance
                  ? selectedDate ===
                    today
                    ? "Admin can mark today's attendance"
                    : previousDateApproved
                      ? 'Previous date permission granted'
                      : 'Previous date requires permission'
                  : 'View-only attendance for selected date'}

            </div>

          </div>

          {/* ADMIN COUNTS */}

          {canMarkAttendance && (

            <div
              style={{
                display:
                  'flex',

                gap:
                  '15px',

                marginBottom:
                  '15px',

                flexWrap:
                  'wrap'
              }}
            >

              <div>
                <strong>
                  Present:
                </strong>{' '}
                {presentCount}
              </div>

              <div>
                <strong>
                  Absent:
                </strong>{' '}
                {absentCount}
              </div>

              <div>
                <strong>
                  Not Marked:
                </strong>{' '}
                {unmarkedCount}
              </div>

            </div>

          )}

          {/* ==================================================
              STUDENTS TABLE
          ================================================== */}

          <div className="table-container">

            <table className="students-table">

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

                  {canMarkAttendance && (
                    <th>
                      Attendance
                    </th>
                  )}

                  <th>
                    Status
                  </th>

                </tr>

              </thead>

              <tbody>

                {loading ? (

                  <tr>

                    <td
                      colSpan={
                        canMarkAttendance
                          ? 6
                          : 5
                      }
                      className="empty-row"
                    >
                      Loading students...
                    </td>

                  </tr>

                ) : students.length ===
                  0 ? (

                  <tr>

                    <td
                      colSpan={
                        canMarkAttendance
                          ? 6
                          : 5
                      }
                      className="empty-row"
                    >
                      No students found
                    </td>

                  </tr>

                ) : (

                  students.map(
                    student => (

                      <tr
                        key={
                          student.id
                        }
                      >

                        {/* ROLL NUMBER */}

                        <td>
                          {
                            student.roll_number
                          }
                        </td>

                        {/* NAME */}

                        <td>
                          {
                            student.full_name
                          }
                        </td>

                        {/* DEPARTMENT */}

                        <td>
                          {
                            student.department
                          }
                        </td>

                        {/* SECTION */}

                        <td>
                          {
                            student.section
                          }
                        </td>

                        {/* ATTENDANCE MARK */}

                        {canMarkAttendance && (

                          <td>

                            <div className="attendance-buttons">

                              <button
                                type="button"
                                className={
                                  attendance[
                                    student.id
                                  ] ===
                                  'Present'
                                    ? 'present-button selected'
                                    : 'present-button'
                                }
                                disabled={isWeeklyHoliday(
                                  selectedDate
                                )}
                                onClick={() =>
                                  selectAttendance(
                                    student,
                                    'Present'
                                  )
                                }
                              >
                                ✓ Present
                              </button>

                              <button
                                type="button"
                                className={
                                  attendance[
                                    student.id
                                  ] ===
                                  'Absent'
                                    ? 'absent-button selected'
                                    : 'absent-button'
                                }
                                disabled={isWeeklyHoliday(
                                  selectedDate
                                )}
                                onClick={() =>
                                  selectAttendance(
                                    student,
                                    'Absent'
                                  )
                                }
                              >
                                ✕ Absent
                              </button>

                              <button
                                type="button"
                                className="clear-button"
                                disabled={isWeeklyHoliday(
                                  selectedDate
                                )}
                                onClick={() =>
                                  selectAttendance(
                                    student,
                                    'Clear'
                                  )
                                }
                              >
                                • Clear
                              </button>

                            </div>

                          </td>

                        )}

                        {/* STATUS */}

                        <td>

                          {attendance[
                            student.id
                          ] ===
                          'Present' ? (

                            <span className="status-present">
                              Present
                            </span>

                          ) : attendance[
                              student.id
                            ] ===
                            'Absent' ? (

                            <span className="status-absent">
                              Absent
                            </span>

                          ) : attendance[
                              student.id
                            ] ===
                            'Leave' ? (

                            <span className="status-not-marked">
                              Leave
                            </span>

                          ) : (

                            <span className="status-not-marked">
                              Not Marked
                            </span>

                          )}

                        </td>

                      </tr>

                    )
                  )

                )}

              </tbody>

            </table>

          </div>

          {/* SUBMIT ATTENDANCE */}

          {canMarkAttendance && (

            <div className="attendance-submit-section">

              <button
                type="button"
                className="attendance-submit-button"
                disabled={
                  isWeeklyHoliday(
                    selectedDate
                  ) ||
                  attendanceSubmitting ||
                  students.length ===
                    0
                }
                onClick={
                  openAttendanceConfirmation
                }
              >

                {isWeeklyHoliday(
                  selectedDate
                )
                  ? 'W - Holiday'
                  : attendanceSubmitting
                    ? 'Submitting...'
                    : 'Submit Attendance'}

              </button>

            </div>

          )}

        </div>

        {/* ====================================================
            PREVIOUS DATE CONFIRMATION
        ==================================================== */}

        {canMarkAttendance &&
          showPreviousDateConfirm && (

            <div className="attendance-confirm-overlay">

              <div className="attendance-confirm-modal">

                <button
                  type="button"
                  className="attendance-confirm-close"
                  onClick={cancelPreviousDate}
                  aria-label="Close request"
                >
                  ×
                </button>

                <div className="attendance-confirm-icon">
                  ?
                </div>

                <h2>
                  Request Previous-Date Attendance
                </h2>

                <p>
                  You selected{' '}
                  {formatDateForDisplay(
                    pendingDate
                  )}.
                </p>

                <p>
                  Admin permission is required before attendance can be marked for this previous date.
                </p>

                <div className="form-group">
                  <label htmlFor="previous-attendance-reason">Reason for request</label>
                  <textarea
                    id="previous-attendance-reason"
                    className="form-input"
                    rows="4"
                    value={permissionReason}
                    onChange={event => setPermissionReason(event.target.value)}
                    placeholder="Explain why attendance needs to be marked for this date"
                  />
                </div>

                {error && (
                  <div className="error-msg" role="alert">
                    {error}
                  </div>
                )}

                <div className="attendance-confirm-actions">

                  <button
                    type="button"
                    className="attendance-no-button"
                    onClick={cancelPreviousDate}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    className="attendance-yes-button"
                    onClick={sendPreviousDateRequest}
                    disabled={permissionRequestSending}
                  >
                    {permissionRequestSending ? 'Sending...' : 'Send Request'}
                  </button>

                </div>

              </div>

            </div>

          )}

        {/* ====================================================
            ATTENDANCE SUBMIT CONFIRMATION
        ==================================================== */}

        {canMarkAttendance &&
          showAttendanceConfirm && (

            <div className="attendance-confirm-overlay">

              <div className="attendance-confirm-modal">

                <button
                  type="button"
                  className="attendance-confirm-close"
                  onClick={
                    cancelAttendanceSubmit
                  }
                  disabled={
                    attendanceSubmitting
                  }
                >
                  ×
                </button>

                <div className="attendance-confirm-icon">
                  ?
                </div>

                <h2>
                  Confirm Attendance
                </h2>

                <p>
                  Are you sure you want
                  to submit the attendance?
                </p>

                <div className="attendance-summary">

                  <div className="summary-present">
                    Present:{' '}
                    {presentCount}
                  </div>

                  <div className="summary-absent">
                    Absent:{' '}
                    {absentCount}
                  </div>

                  <div className="summary-date">
                    Date:{' '}
                    {formatDateForDisplay(
                      selectedDate
                    )}
                  </div>

                </div>

                <div className="attendance-confirm-actions">

                  <button
                    type="button"
                    className="attendance-no-button"
                    onClick={
                      cancelAttendanceSubmit
                    }
                    disabled={
                      attendanceSubmitting
                    }
                  >
                    No
                  </button>

                  <button
                    type="button"
                    className="attendance-yes-button"
                    onClick={
                      submitAttendance
                    }
                    disabled={
                      attendanceSubmitting
                    }
                  >
                    {attendanceSubmitting
                      ? 'Submitting...'
                      : 'Yes, Submit'}
                  </button>

                </div>

              </div>

            </div>

          )}

      </main>

    </div>
  )
}