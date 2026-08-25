import { useEffect, useState } from "react";

function calculateAge(dob) {
  if (!dob) return null;

  const birthDate = new Date(dob);
  if (Number.isNaN(birthDate.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    age--;
  }

  return age;
}

export default function StudentProfileModal({ studentId, onEdit, onClose }) {
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const token = sessionStorage.getItem("sms_token");

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        setError("");

        const res = await fetch(`/api/students/${studentId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();

        if (!res.ok) throw new Error(data.message || "Could not load student");

        setStudent(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [studentId]);

  const initial = (student?.full_name || "S").charAt(0).toUpperCase();
  const age = student ? calculateAge(student.date_of_birth) : null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal student-profile-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Student Profile</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        {loading && <p>Loading...</p>}
        {error && <div className="error-msg">{error}</div>}

        {student && (
          <>
            <div className="profile-overview" style={{ marginBottom: 20 }}>
              <div className="profile-avatar-large">
                {student.photo_url ? (
                  <img src={student.photo_url} alt={student.full_name} />
                ) : (
                  <span>{initial}</span>
                )}
              </div>
              <h2 style={{ marginBottom: 2 }}>{student.full_name}</h2>
              <p style={{ margin: 0, color: "var(--text-muted)" }}>
                Roll No: {student.roll_number}
              </p>
            </div>

            <div className="profile-details-list">
              <div className="form-group"><label>Roll No</label><p>{student.roll_number}</p></div>
              <div className="form-group"><label>Name</label><p>{student.full_name}</p></div>
              <div className="form-group"><label>Department</label><p>{student.department || "-"}</p></div>
              <div className="form-group"><label>Section</label><p>{student.section || "-"}</p></div>
              <div className="form-group"><label>Gender</label><p>{student.gender || "-"}</p></div>
              <div className="form-group"><label>Age</label><p>{age !== null ? age : "-"}</p></div>
              <div className="form-group"><label>Date of Birth</label><p>{student.date_of_birth || "-"}</p></div>
              <div className="form-group"><label>Email</label><p>{student.email || "-"}</p></div>
              <div className="form-group"><label>Phone</label><p>{student.phone || "-"}</p></div>
              <div className="form-group"><label>Address</label><p>{student.address || "-"}</p></div>
              <div className="form-group"><label>Admission No</label><p>{student.admission_no || "-"}</p></div>
              <div className="form-group"><label>Status</label><p>{student.status || "-"}</p></div>
            </div>
          </>
        )}

        <div className="form-actions">
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
          {student && onEdit && (
            <button className="btn btn-primary" onClick={() => onEdit(student)}>Edit Details</button>
          )}
        </div>
      </div>
    </div>
  );
}