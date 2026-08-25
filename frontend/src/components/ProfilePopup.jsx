import { useState } from "react";
import { useNavigate } from "react-router-dom";

export default function ProfilePopup({ onClose }) {
  const [showDetails, setShowDetails] = useState(false);
  const navigate = useNavigate();

  const user = JSON.parse(sessionStorage.getItem("sms_user") || "{}");
  const token = sessionStorage.getItem("sms_token");

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);

  async function openDetails() {
    setShowDetails(true);
    setLoading(true);

    try {
      const res = await fetch("/api/profile", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (res.ok) {
        setDetails(data.profile);
      }
    } catch (err) {
      console.error("PROFILE POPUP ERROR:", err);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    sessionStorage.removeItem("sms_user");
    sessionStorage.removeItem("sms_token");
    sessionStorage.removeItem("sms_profile");
    window.location.assign("/login");
  }

  const initial = (user.username || "U").charAt(0).toUpperCase();

  if (showDetails) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div>
              <h2>Profile (Basic Details)</h2>
            </div>
            <button className="modal-close" onClick={onClose}>×</button>
          </div>

          {loading ? (
            <p>Loading...</p>
          ) : (
            <div className="profile-details-list">
              <div className="profile-avatar" style={{ margin: "0 auto 12px" }}>
                <span>{initial}</span>
              </div>
              <h3 style={{ textAlign: "center" }}>{details?.full_name || user.username}</h3>
              <p style={{ textAlign: "center", color: "var(--text-muted)" }}>{details?.email}</p>

              <div className="form-group"><label>Role</label><p>{details?.role || "-"}</p></div>
              <div className="form-group"><label>Phone</label><p>{details?.phone || "-"}</p></div>
              <div className="form-group"><label>Department</label><p>{details?.department || "-"}</p></div>
              <div className="form-group"><label>Gender</label><p>{details?.gender || "-"}</p></div>
              <div className="form-group"><label>Joined On</label><p>{details?.joined_on || "-"}</p></div>
            </div>
          )}

          <div className="form-actions">
            <button className="btn btn-secondary" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-mini-dropdown" onClick={(e) => e.stopPropagation()}>
      <div className="profile-mini-header" onClick={openDetails} style={{ cursor: "pointer" }}>
        <div className="user-avatar">{initial}</div>
        <div>
          <strong>{user.full_name || user.username}</strong>
          <p style={{ margin: 0, fontSize: 12, color: "var(--text-muted)" }}>{user.email}</p>
        </div>
      </div>

      <button className="profile-mini-link" onClick={() => navigate("/profile")}>
        👤 Profile
      </button>

      <button className="profile-mini-link" onClick={logout}>
        🚪 Logout
      </button>
    </div>
  );
}