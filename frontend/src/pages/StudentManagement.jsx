import { useEffect, useState } from "react";
import Sidebar from "../components/Sidebar";
import StudentProfileModal from "../components/StudentProfileModal";
import { getPasswordStrength } from "../passwordStrength";

const API = "/api";

export default function StudentManagement() {

  // ==========================================
  // AUTH / ROLE
  // ==========================================

  const token = sessionStorage.getItem("sms_token");

  let storedUser = {};

  try {
    storedUser = JSON.parse(
      sessionStorage.getItem("sms_user") || "{}"
    );
  } catch {
    storedUser = {};
  }

  const currentRole = String(storedUser.role || "user").toLowerCase();
  const isAdmin = currentRole === "admin";
  const canManageStudents = isAdmin || ["faculty", "faculty_admin"].includes(currentRole);

  // ==========================================
  // TOGGLE: students | faculty
  // ==========================================

  const [activeTab, setActiveTab] = useState("students");
  const [managementSearch, setManagementSearch] = useState("");

  // ==========================================
  // SHARED MESSAGES
  // ==========================================

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function flashMessage(text) {
    setMessage(text);
    setTimeout(() => setMessage(""), 3000);
  }

  // ==========================================
  // STUDENTS STATE
  // ==========================================

  const [students, setStudents] = useState([]);
  const [showStudentForm, setShowStudentForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [viewingStudentId, setViewingStudentId] = useState(null);
  const [studentForm, setStudentForm] = useState({
    roll_number: "",
    full_name: "",
    department: "",
    section: "",
    gender: "",
    date_of_birth: "",
    email: "",
    phone: "",
    address: "",
    admission_no: "",
    status: "Active"
  });

  const fetchStudents = async () => {
    try {
      const response = await fetch(`${API}/students`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load students");
      }

      setStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    }
  };

  function handleStudentChange(e) {
    setStudentForm({
      ...studentForm,
      [e.target.name]: e.target.value
    });
  }

  function openAddStudentForm() {
    setEditingStudent(null);
    setStudentForm({
      roll_number: "",
      full_name: "",
      department: "",
      section: "",
      gender: "",
      date_of_birth: "",
      email: "",
      phone: "",
      address: "",
      admission_no: "",
      status: "Active"
    });
    setMessage("");
    setError("");
    setShowStudentForm(true);
  }

  function openEditStudentForm(student) {
    setEditingStudent(student);
    setStudentForm({
      roll_number: student.roll_number || "",
      full_name: student.full_name || "",
      department: student.department || "",
      section: student.section || "",
      gender: student.gender || "",
      date_of_birth: student.date_of_birth || "",
      email: student.email || "",
      phone: student.phone || "",
      address: student.address || "",
      admission_no: student.admission_no || "",
      status: student.status || "Active"
    });
    setMessage("");
    setError("");
    setShowStudentForm(true);
  }

  function closeStudentForm() {
    setShowStudentForm(false);
    setEditingStudent(null);
  }

  async function saveStudent(e) {
    e.preventDefault();
    setMessage("");
    setError("");

    try {
      let url = `${API}/students`;
      let method = "POST";

      if (editingStudent) {
        url = `${API}/students/${editingStudent.id}`;
        method = "PUT";
      }

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(studentForm)
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Unable to save student");
        return;
      }

      flashMessage(
        editingStudent
          ? "Student updated successfully"
          : "Student added successfully"
      );

      closeStudentForm();
      fetchStudents();
      fetchLoginAccounts();
    } catch (err) {
      setError("Unable to connect to the server");
    }
  }

  async function deleteStudent(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this student? This will also remove any login account linked to them."
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${API}/students/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Unable to delete student");
        return;
      }

      flashMessage("Student deleted successfully");
      fetchStudents();
      fetchLoginAccounts();
    } catch (err) {
      setError("Unable to connect to the server");
    }
  }

  // ==========================================
  // FACULTY STATE
  // ==========================================

  const [faculty, setFaculty] = useState([]);
  const [showFacultyForm, setShowFacultyForm] = useState(false);
  const [editingFacultyId, setEditingFacultyId] = useState(null);

  const [facultyForm, setFacultyForm] = useState({
    faculty_id: "",
    full_name: "",
    department: "",
    email: "",
    phone: "",
    salary: "",
    username: "",
    password: "",
    confirm_password: "",
    role: "faculty"
  });
  const facultyPasswordStrength = getPasswordStrength(facultyForm.password);

  async function fetchFaculty() {
    try {
      const response = await fetch(`${API}/faculty`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || "Could not load faculty");
      }

      setFaculty(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    }
  }

  function handleFacultyChange(e) {
    setFacultyForm({
      ...facultyForm,
      [e.target.name]: e.target.value
    });
  }

  function openAddFacultyForm() {
    setEditingFacultyId(null);
    setFacultyForm({
      faculty_id: "",
      full_name: "",
      department: "",
      email: "",
      phone: "",
      salary: "",
      username: "",
      password: "",
      confirm_password: "",
      role: "faculty"
    });
    setMessage("");
    setError("");
    setShowFacultyForm(true);
  }

  function openEditFacultyForm(item) {
    setEditingFacultyId(item.id);
    setFacultyForm({
      faculty_id: item.faculty_id || "",
      full_name: item.full_name || "",
      department: item.department || "",
      email: item.email || "",
      phone: item.phone || "",
      salary: item.salary ?? "",
      username: "",
      password: "",
      confirm_password: "",
      role: "faculty"
    });
    setMessage("");
    setError("");
    setShowFacultyForm(true);
  }

  function closeFacultyForm() {
    setShowFacultyForm(false);
    setEditingFacultyId(null);
  }

  async function saveFaculty(e) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!editingFacultyId) {
      if (!facultyForm.username.trim() || !facultyForm.password) {
        setError("Faculty username and password are required");
        return;
      }

      if (facultyForm.password !== facultyForm.confirm_password) {
        setError("Passwords do not match");
        return;
      }
    }

    try {
      const url = editingFacultyId
        ? `${API}/faculty/${editingFacultyId}`
        : `${API}/faculty`;

      const method = editingFacultyId ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          faculty_id: facultyForm.faculty_id.trim(),
          full_name: facultyForm.full_name.trim(),
          department: facultyForm.department.trim(),
          email: facultyForm.email.trim(),
          phone: facultyForm.phone.trim(),
          salary: facultyForm.salary === "" ? null : Number(facultyForm.salary),
          username: facultyForm.username.trim(),
          password: facultyForm.password,
          role: facultyForm.role
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || "Could not save faculty");
      }

      flashMessage(
        editingFacultyId
          ? "Faculty updated successfully"
          : "Faculty added successfully"
      );

      closeFacultyForm();
      fetchFaculty();
      fetchLoginAccounts();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteFaculty(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this faculty member? This will also remove any login account linked to them."
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${API}/faculty/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || "Could not delete faculty");
      }

      flashMessage("Faculty deleted successfully");
      fetchFaculty();
      fetchLoginAccounts();
    } catch (err) {
      setError(err.message);
    }
  }

  // ==========================================
  // LOGIN ACCOUNTS ("Add User")
  // ==========================================

  const [loginAccounts, setLoginAccounts] = useState([]);
  const [showUserForm, setShowUserForm] = useState(false);

  const [userForm, setUserForm] = useState({
    linked_id: "",
    full_name: "",
    username: "",
    password: "",
    confirm_password: "",
    role: "user"
  });
  const userPasswordStrength = getPasswordStrength(userForm.password);

  async function fetchLoginAccounts() {
    if (!isAdmin) return;

    try {
      const response = await fetch(`${API}/admin/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load user accounts");
      }

      setLoginAccounts(Array.isArray(data) ? data : []);
    } catch (err) {
      // Don't block the page over this
      console.error("LOAD LOGIN ACCOUNTS ERROR:", err);
    }
  }

  function openAddUserForm() {
    setUserForm({
      linked_id: "",
      full_name: "",
      username: "",
      password: "",
      confirm_password: "",
      role: "user"
    });
    setMessage("");
    setError("");
    setShowUserForm(true);
  }

  function closeUserForm() {
    setShowUserForm(false);
  }

  function handleUserFormChange(e) {
    const { name, value } = e.target;

    setUserForm((prev) => {
      const next = { ...prev, [name]: value };

      // Auto-fill the name when an existing record is picked
      if (name === "linked_id") {
        const source = activeTab === "students" ? students : faculty;

        const picked = source.find(
          (item) => String(item.id) === String(value)
        );

        if (picked) {
          next.full_name = picked.full_name || "";
        }
      }

      return next;
    });
  }

  async function saveUser(e) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!userForm.full_name.trim()) {
      setError("Please select a person or enter a name");
      return;
    }

    if (activeTab === "faculty" && !userForm.linked_id) {
      setError("Please select the faculty member for this login account");
      return;
    }

    if (!userForm.username.trim() || !userForm.password) {
      setError("Username and password are required");
      return;
    }

    if (userForm.password !== userForm.confirm_password) {
      setError("Passwords do not match");
      return;
    }

    try {
      const response = await fetch(`${API}/admin/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          username: userForm.username.trim(),
          password: userForm.password,
          full_name: userForm.full_name.trim(),
          linked_type: activeTab === "students" ? "student" : "faculty",
          linked_id: userForm.linked_id || null,
          role: activeTab === "faculty" ? userForm.role : "student"
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Could not create login account");
        return;
      }

      flashMessage("Login account created successfully");
      closeUserForm();
      fetchLoginAccounts();
    } catch (err) {
      setError("Unable to connect to the server");
    }
  }

  async function deleteLoginAccount(id) {
    const confirmed = window.confirm(
      "Remove this login account? The person will no longer be able to sign in with it."
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${API}/admin/users/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Could not remove login account");
        return;
      }

      flashMessage("Login account removed");
      fetchLoginAccounts();
    } catch (err) {
      setError("Unable to connect to the server");
    }
  }

  // ==========================================
  // LOAD ON MOUNT / TAB CHANGE
  // ==========================================

  useEffect(() => {
    fetchStudents();
    fetchFaculty();
    fetchLoginAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const searchText = managementSearch.trim().toLowerCase();
  const filteredStudents = students.filter((student) =>
    [student.roll_number, student.full_name, student.department, student.section]
      .some((value) => String(value || "").toLowerCase().includes(searchText))
  );
  const filteredFaculty = faculty.filter((item) =>
    [item.faculty_id, item.full_name, item.department, item.email, item.phone]
      .some((value) => String(value || "").toLowerCase().includes(searchText))
  );
  const currentAccounts = loginAccounts
    .filter((account) =>
      activeTab === "students"
        ? account.linked_student_id !== null
        : account.linked_faculty_id !== null
    )
    .filter((account) =>
      [account.username, account.full_name, account.student_roll_no, account.faculty_code]
        .some((value) => String(value || "").toLowerCase().includes(searchText))
    );

  return (
    <div className="app-shell">

      <Sidebar />

      <main className="main-content">

        <div className="page-header">
          <div>
            <h1>User Management</h1>
            <p>Add, edit and delete student and faculty records, and manage their login accounts</p>
          </div>
        </div>

        {/* =====================================
            STUDENTS / FACULTY TOGGLE
        ====================================== */}

        <div className="management-tabs">
          <button
            type="button"
            className={
              activeTab === "students"
                ? "management-tab active"
                : "management-tab"
            }
            onClick={() => setActiveTab("students")}
          >
            🎓 Students
          </button>

          <button
            type="button"
            className={
              activeTab === "faculty"
                ? "management-tab active"
                : "management-tab"
            }
            onClick={() => setActiveTab("faculty")}
          >
            👨‍🏫 Faculty
          </button>
        </div>

        <div className="management-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            value={managementSearch}
            onChange={(event) => setManagementSearch(event.target.value)}
            placeholder={`Search ${activeTab === "students" ? "students" : "faculty"}...`}
            aria-label={`Search ${activeTab === "students" ? "students" : "faculty"}`}
          />
          {managementSearch && (
            <button
              type="button"
              className="management-search-clear"
              onClick={() => setManagementSearch("")}
              aria-label="Clear search"
              title="Clear search"
            >
              ×
            </button>
          )}
        </div>

        {message && <div className="success-msg">{message}</div>}
        {error && <div className="error-msg">{error}</div>}

        {/* =====================================
            STUDENTS TAB
        ====================================== */}

        {activeTab === "students" && (
          <div className="panel">
            <div className="panel-header">
              <h3>Students</h3>

              {canManageStudents && (
                <div style={{ display: "flex", gap: 10 }}>
                  <button className="btn btn-secondary" onClick={openAddUserForm}>
                    + Add User
                  </button>
                  <button className="add-button" onClick={openAddStudentForm}>
                    + Add Student
                  </button>
                </div>
              )}
            </div>

            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Roll No</th>
                    <th>Name</th>
                    <th>Department</th>
                    <th>Section</th>
                    <th>Profile</th>
                    {canManageStudents && <th>Action</th>}
                  </tr>
                </thead>

                <tbody>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 6 : 5} className="empty-message">
                        {searchText ? "No students match your search" : "No students found"}
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((student) => (
                      <tr key={student.id}>
                        <td>{student.roll_number}</td>
                        <td>{student.full_name}</td>
                        <td>{student.department}</td>
                        <td>{student.section}</td>

                        <td>
                          <button
                            className="edit-btn"
                            title="View Profile"
                            onClick={() => setViewingStudentId(student.id)}
                          >
                            👤
                          </button>
                        </td>

                        {canManageStudents && (
                          <td>
                            <div className="action-buttons">
                              <button
                                className="edit-btn"
                                title="Edit"
                                onClick={() => openEditStudentForm(student)}
                              >
                                ✏️
                              </button>
                              <button
                                className="delete-btn"
                                title="Delete"
                                onClick={() => deleteStudent(student.id)}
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
        )}

        {/* =====================================
            FACULTY TAB
        ====================================== */}

        {activeTab === "faculty" && (
          <div className="panel">
            <div className="panel-header">
              <h3>Faculty</h3>

              {isAdmin && (
                <div style={{ display: "flex", gap: 10 }}>
                  <button className="add-button" onClick={openAddFacultyForm}>
                    + Add Faculty
                  </button>
                </div>
              )}
            </div>

            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Faculty ID</th>
                    <th>Name</th>
                    <th>Department</th>
                    <th>Email</th>
                    <th>Phone</th>
                    {isAdmin && <th>Salary</th>}
                    {isAdmin && <th>Action</th>}
                  </tr>
                </thead>

                <tbody>
                  {filteredFaculty.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 8 : 6} className="empty-message">
                        {searchText ? "No faculty match your search" : "No faculty found"}
                      </td>
                    </tr>
                  ) : (
                    filteredFaculty.map((item) => (
                      <tr key={item.id}>
                        <td>{item.faculty_id}</td>
                        <td>{item.full_name}</td>
                        <td>{item.department}</td>
                        <td>{item.email}</td>
                        <td>{item.phone}</td>

                        {isAdmin && <td>₹{item.salary}</td>}

                        {isAdmin && (
                          <td>
                            <div className="action-buttons">
                              <button
                                className="edit-btn"
                                title="Edit"
                                onClick={() => openEditFacultyForm(item)}
                              >
                                ✏️
                              </button>
                              <button
                                className="delete-btn"
                                title="Delete"
                                onClick={() => deleteFaculty(item.id)}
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
        )}

        {/* =====================================
            LOGIN ACCOUNTS FOR CURRENT TAB
        ====================================== */}

        {isAdmin && (
          <div className="panel">
            <div className="panel-header">
              <h3>
                {activeTab === "students" ? "Student" : "Faculty"} Login Accounts
              </h3>
            </div>

            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Full Name</th>
                    <th>Linked To</th>
                    <th>Profile</th>
                    
                  </tr>
                </thead>

                <tbody>
                  {currentAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="empty-message">
                        No login accounts yet
                      </td>
                    </tr>
                  ) : (
                    currentAccounts.map((account) => (
                      <tr key={account.id}>
                        <td>{account.username}</td>
                        <td>{account.full_name}</td>
                        <td>
                          {account.student_roll_no ||
                            account.faculty_code ||
                            "—"}
                        </td>
                        <td>
                          {activeTab === "students" && account.linked_student_id ? (
                            <button
                              className="edit-btn"
                              title="View Profile"
                              onClick={() => setViewingStudentId(account.linked_student_id)}
                            >
                              👁️
                            </button>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          <div className="action-buttons">
                            <button
                              className="delete-btn"
                              title="Remove login"
                              onClick={() => deleteLoginAccount(account.id)}
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =====================================
            ADD / EDIT STUDENT MODAL
        ====================================== */}

        {showStudentForm && (
          <div className="modal-overlay">
            <div className="modal student-form-modal">
              <div className="modal-header">
                <div>
                  <h2>{editingStudent ? "Edit Student" : "Add Student"}</h2>
                  <p>Enter student details</p>
                </div>
                <button
                  type="button"
                  className="modal-close"
                  onClick={closeStudentForm}
                  aria-label="Close student form"
                  title="Close"
                >
                  ×
                </button>
              </div>

              <form onSubmit={saveStudent}>
                <div className="form-group">
                  <label>Roll Number</label>
                  <input
                    className="form-input"
                    type="text"
                    name="roll_number"
                    value={studentForm.roll_number}
                    onChange={handleStudentChange}
                    placeholder="Enter roll number"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Name</label>
                  <input
                    className="form-input"
                    type="text"
                    name="full_name"
                    value={studentForm.full_name}
                    onChange={handleStudentChange}
                    placeholder="Enter student name"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Department</label>
                  <input
                    className="form-input"
                    type="text"
                    name="department"
                    value={studentForm.department}
                    onChange={handleStudentChange}
                    placeholder="Enter department"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Section</label>
                  <select
                    className="form-input"
                    name="section"
                    value={studentForm.section}
                    onChange={handleStudentChange}
                    required
                  >
                    <option value="">Select Section</option>
                    <option value="A">Section A</option>
                    <option value="B">Section B</option>
                    <option value="C">Section C</option>
                  </select>
                </div>

                <div className="student-details-grid">
                  <div className="form-group">
                    <label>Gender</label>
                    <select className="form-input" name="gender" value={studentForm.gender} onChange={handleStudentChange}>
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Date of Birth</label>
                    <input className="form-input" type="date" name="date_of_birth" value={studentForm.date_of_birth} onChange={handleStudentChange} />
                  </div>
                  <div className="form-group">
                    <label>Email</label>
                    <input className="form-input" type="email" name="email" value={studentForm.email} onChange={handleStudentChange} />
                  </div>
                  <div className="form-group">
                    <label>Phone</label>
                    <input className="form-input" name="phone" value={studentForm.phone} onChange={handleStudentChange} />
                  </div>
                  <div className="form-group">
                    <label>Admission No</label>
                    <input className="form-input" name="admission_no" value={studentForm.admission_no} onChange={handleStudentChange} />
                  </div>
                  <div className="form-group">
                    <label>Status</label>
                    <select className="form-input" name="status" value={studentForm.status} onChange={handleStudentChange}>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                      <option value="Graduated">Graduated</option>
                    </select>
                  </div>
                  <div className="form-group student-address-field">
                    <label>Address</label>
                    <textarea className="form-input" name="address" value={studentForm.address} onChange={handleStudentChange} rows="3" />
                  </div>
                </div>

                <div className="form-actions">
                  <button type="button" className="btn btn-secondary" onClick={closeStudentForm}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    {editingStudent ? "Update Student" : "Save Student"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =====================================
            ADD / EDIT FACULTY MODAL
        ====================================== */}

        {showFacultyForm && (
          <div className="modal-overlay">
            <div className="modal">
              <div className="modal-header">
                <div>
                  <h2>{editingFacultyId ? "Edit Faculty" : "Add New Faculty"}</h2>
                  <p>Enter faculty details</p>
                </div>
                <button className="modal-close" onClick={closeFacultyForm}>×</button>
              </div>

              <form onSubmit={saveFaculty}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
                  <div className="form-group">
                    <label>Faculty ID</label>
                    <input
                      className="form-input"
                      name="faculty_id"
                      value={facultyForm.faculty_id}
                      onChange={handleFacultyChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Full Name</label>
                    <input
                      className="form-input"
                      name="full_name"
                      value={facultyForm.full_name}
                      onChange={handleFacultyChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Department</label>
                    <input
                      className="form-input"
                      name="department"
                      value={facultyForm.department}
                      onChange={handleFacultyChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>Email</label>
                    <input
                      className="form-input"
                      type="email"
                      name="email"
                      value={facultyForm.email}
                      onChange={handleFacultyChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>Phone</label>
                    <input
                      className="form-input"
                      name="phone"
                      value={facultyForm.phone}
                      onChange={handleFacultyChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>Salary</label>
                    <input
                      className="form-input"
                      type="number"
                      name="salary"
                      value={facultyForm.salary}
                      onChange={handleFacultyChange}
                    />
                  </div>

                  {!editingFacultyId && (
                    <>
                      <div className="form-group">
                        <label>Login Username</label>
                        <input
                          className="form-input"
                          name="username"
                          value={facultyForm.username}
                          onChange={handleFacultyChange}
                          autoComplete="off"
                          required
                        />
                      </div>

                      <div className="form-group">
                        <label>Login Password</label>
                        <input
                          className="form-input"
                          type="password"
                          name="password"
                          value={facultyForm.password}
                          onChange={handleFacultyChange}
                          autoComplete="new-password"
                          required
                        />
                        {facultyPasswordStrength.label && (
                          <div className={`password-strength ${facultyPasswordStrength.className}`}>
                            {facultyPasswordStrength.label}
                          </div>
                        )}
                      </div>

                      <div className="form-group">
                        <label>Confirm Password</label>
                        <input
                          className="form-input"
                          type="password"
                          name="confirm_password"
                          value={facultyForm.confirm_password}
                          onChange={handleFacultyChange}
                          autoComplete="new-password"
                          required
                        />
                      </div>

                      <div className="form-group">
                        <label>Faculty Access Level</label>
                        <select
                          className="form-input"
                          name="role"
                          value={facultyForm.role}
                          onChange={handleFacultyChange}
                        >
                          <option value="faculty">Faculty</option>
                          <option value="faculty_admin">Faculty Administrator</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>

                <div className="form-actions">
                  <button type="button" className="btn btn-secondary" onClick={closeFacultyForm}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    {editingFacultyId ? "Update Faculty" : "Save Faculty"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =====================================
            ADD USER (LOGIN CREDENTIALS) MODAL
        ====================================== */}

        {showUserForm && (
          <div className="modal-overlay">
            <div className="modal">
              <div className="modal-header">
                <div>
                  <h2>Add User</h2>
                  <p>
                    Create a login for a {activeTab === "students" ? "student" : "faculty member"}
                  </p>
                </div>
                <button className="modal-close" onClick={closeUserForm}>×</button>
              </div>

              <form onSubmit={saveUser}>
                <div className="form-group">
                  <label>
                    {activeTab === "students" ? "Select Student" : "Select Faculty"} (optional)
                  </label>
                  <select
                    className="form-input"
                    name="linked_id"
                    value={userForm.linked_id}
                    onChange={handleUserFormChange}
                    required={activeTab === "faculty"}
                  >
                    <option value="">
                      {activeTab === "faculty" ? "— Select Faculty —" : "— Enter name manually —"}
                    </option>
                    {(activeTab === "students" ? students : faculty).map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.full_name}{" "}
                        {activeTab === "students"
                          ? `(${item.roll_number})`
                          : `(${item.faculty_id})`}
                      </option>
                    ))}
                  </select>
                </div>

                {activeTab === "faculty" && (
                  <div className="form-group">
                    <label>Faculty Access Level</label>
                    <select
                      className="form-input"
                      name="role"
                      value={userForm.role}
                      onChange={handleUserFormChange}
                    >
                      <option value="faculty">Faculty</option>
                      <option value="faculty_admin">Faculty Administrator</option>
                    </select>
                    <small>Faculty Administrator can add, edit and delete students, submit attendance, and view/download reports.</small>
                  </div>
                )}

                <div className="form-group">
                  <label>Name</label>
                  <input
                    className="form-input"
                    type="text"
                    name="full_name"
                    value={userForm.full_name}
                    onChange={handleUserFormChange}
                    placeholder="Full name"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Username</label>
                  <input
                    className="form-input"
                    type="text"
                    name="username"
                    value={userForm.username}
                    onChange={handleUserFormChange}
                    placeholder="Login username"
                    autoComplete="off"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Password</label>
                  <input
                    className="form-input"
                    type="password"
                    name="password"
                    value={userForm.password}
                    onChange={handleUserFormChange}
                    placeholder="Login password"
                    autoComplete="new-password"
                    required
                  />
                  {userPasswordStrength.label && (
                    <div className={`password-strength ${userPasswordStrength.className}`}>
                      {userPasswordStrength.label}
                    </div>
                  )}
                </div>

                <div className="form-group">
                  <label>Confirm Password</label>
                  <input
                    className="form-input"
                    type="password"
                    name="confirm_password"
                    value={userForm.confirm_password}
                    onChange={handleUserFormChange}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    required
                  />
                </div>

                <div className="form-actions">
                  <button type="button" className="btn btn-secondary" onClick={closeUserForm}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Save User
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {viewingStudentId && (
  <StudentProfileModal
    studentId={viewingStudentId}
    onEdit={canManageStudents ? (student) => {
      setViewingStudentId(null);
      openEditStudentForm(student);
    } : undefined}
    onClose={() => setViewingStudentId(null)}
  />
)}

      </main>

    </div>
  );
}