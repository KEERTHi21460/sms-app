import { useEffect, useState } from "react";
import Sidebar from "../components/Sidebar";
import { getPasswordStrength } from "../passwordStrength";

const API = "/api";

export default function Profile() {
    const token = sessionStorage.getItem("sms_token");

    const [profile, setProfile] = useState(null);
    const [form, setForm] = useState({
        username: "",
        email: "",
        full_name: "",
        phone: "",
        date_of_birth: "",
        profile_photo: ""
    });

    const [editMode, setEditMode] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [changingPassword, setChangingPassword] = useState(false);
    const [passwordMessage, setPasswordMessage] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const newPasswordStrength = getPasswordStrength(newPassword);

    useEffect(() => {
        loadProfile();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    async function loadProfile() {
        setLoading(true);
        setError("");

        try {
            if (!token) {
                throw new Error("Login token is missing. Please login again.");
            }

            const res = await fetch(`${API}/profile`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.message || "Could not load profile");
            }

            setProfile(data.profile);

            setForm({
                username: data.profile.username || "",
                email: data.profile.email || "",
                full_name: data.profile.full_name || "",
                phone: data.profile.phone || "",
                date_of_birth: data.profile.date_of_birth || "",
                profile_photo: data.profile.profile_photo || ""
            });
        } catch (err) {
            console.error("PROFILE LOAD ERROR:", err);
            setError(
                err.message === "Failed to fetch"
                    ? "Could not reach the server. Make sure the Flask backend is running on http://127.0.0.1:5000."
                    : err.message
            );
        } finally {
            setLoading(false);
        }
    }

    function handleChange(e) {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        setMessage("");
        setError("");
    }

    function handlePhotoChange(e) {
        const file = e.target.files[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setError("Please select an image file.");
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            setError("Please select an image smaller than 2 MB.");
            return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
            setForm((prev) => ({ ...prev, profile_photo: reader.result }));
            setError("");
            setMessage("");
        };
        reader.readAsDataURL(file);
    }

    function startEditing() {
        setMessage("");
        setError("");
        setEditMode(true);
    }

    function cancelEditing() {
        setMessage("");
        setError("");
        setEditMode(false);

        if (profile) {
            setForm({
                username: profile.username || "",
                email: profile.email || "",
                full_name: profile.full_name || "",
                phone: profile.phone || "",
                date_of_birth: profile.date_of_birth || "",
                profile_photo: profile.profile_photo || ""
            });
        }
    }

    async function saveProfile(e) {
        e.preventDefault();
        setMessage("");
        setError("");

        if (!form.username.trim()) {
            setError("Username is required");
            return;
        }
        if (!form.email.trim()) {
            setError("Email is required");
            return;
        }
        if (!form.full_name.trim()) {
            setError("Full name is required");
            return;
        }

        setSaving(true);

        try {
            const res = await fetch(`${API}/profile`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    username: form.username.trim(),
                    email: form.email.trim(),
                    full_name: form.full_name.trim(),
                    phone: form.phone.trim(),
                    date_of_birth: form.date_of_birth || "",
                    profile_photo: form.profile_photo || ""
                })
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.message || "Could not update profile");
            }

            setProfile(data.profile);

            // keep the top-right avatar / ProfilePopup in sync
            const savedUser = JSON.parse(sessionStorage.getItem("sms_user") || "{}");
            sessionStorage.setItem(
                "sms_user",
                JSON.stringify({ ...savedUser, ...data.profile })
            );

            setEditMode(false);
            setMessage("Profile updated successfully");
        } catch (err) {
            console.error("PROFILE SAVE ERROR:", err);
            setError(
                err.message === "Failed to fetch"
                    ? "Could not reach the server. Make sure the Flask backend is running."
                    : err.message
            );
        } finally {
            setSaving(false);
        }
    }

    async function changePassword(e) {
        e.preventDefault();
        setPasswordMessage("");
        setPasswordError("");

        if (!currentPassword) {
            setPasswordError("Enter your current password");
            return;
        }
        if (!newPassword) {
            setPasswordError("Enter a new password");
            return;
        }
        if (newPassword.length < 6) {
            setPasswordError("New password must contain at least 6 characters");
            return;
        }
        if (newPassword !== confirmPassword) {
            setPasswordError("New passwords do not match");
            return;
        }

        setChangingPassword(true);

        try {
            const res = await fetch(`${API}/profile/change-password`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    current_password: currentPassword,
                    new_password: newPassword
                })
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.message || "Could not change password");
            }

            setPasswordMessage("Password changed successfully");
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
        } catch (err) {
            console.error("CHANGE PASSWORD ERROR:", err);
            setPasswordError(
                err.message === "Failed to fetch"
                    ? "Could not reach the server. Make sure the Flask backend is running."
                    : err.message
            );
        } finally {
            setChangingPassword(false);
        }
    }

    const initial = (form.full_name || form.username || "U").charAt(0).toUpperCase();
    const isAdmin = profile?.role === "admin";

    return (
        <div className="app-shell">
            <Sidebar />

            <main className="main-content">

                <div className="page-header">
                    <div>
                        <h1>My Profile</h1>
                        <p>Manage your account information</p>
                    </div>

                    {!editMode ? (
                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={startEditing}
                            disabled={loading}
                        >
                            Edit Profile
                        </button>
                    ) : (
                        <div style={{ display: "flex", gap: 10 }}>
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={cancelEditing}
                                disabled={saving}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                form="profile-form"
                                className="btn btn-primary"
                                disabled={saving}
                            >
                                {saving ? "Saving..." : "Save Changes"}
                            </button>
                        </div>
                    )}
                </div>

                {error && <div className="error-msg">{error}</div>}
                {message && <div className="success-msg">{message}</div>}

                {loading ? (
                    <div className="panel">
                        <p style={{ margin: 0, color: "var(--text-muted)" }}>
                            Loading profile...
                        </p>
                    </div>
                ) : profile && (
                    <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20, alignItems: "start" }}>

                        {/* PERSONAL INFORMATION */}
                        <form id="profile-form" className="panel" onSubmit={saveProfile}>
                            <div className="panel-header">
                                <h3>Personal Information</h3>
                                <span className={isAdmin ? "role-badge admin-role" : "role-badge user-role"}>
                                    {isAdmin ? "Admin" : profile.role}
                                </span>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 24 }}>
                                <div className="profile-image-wrapper" style={{ width: 72, height: 72 }}>
                                    {form.profile_photo ? (
                                        <img className="profile-image" src={form.profile_photo} alt={form.full_name} />
                                    ) : (
                                        <div className="profile-image-placeholder" style={{ fontSize: 28 }}>
                                            {initial}
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <h3 style={{ margin: 0 }}>{form.full_name || form.username}</h3>
                                    <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 13 }}>
                                        {isAdmin ? "Admin" : profile.role}
                                    </p>
                                </div>
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>

                                <div className="form-group">
                                    <label>Username</label>
                                    <input className="form-input" type="text" value={form.username} disabled />
                                </div>

                                <div className="form-group">
                                    <label>Email</label>
                                    <input
                                        className="form-input"
                                        type="email"
                                        name="email"
                                        value={form.email}
                                        onChange={handleChange}
                                        disabled={!editMode}
                                        placeholder="Enter email"
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Full Name</label>
                                    <input
                                        className="form-input"
                                        type="text"
                                        name="full_name"
                                        value={form.full_name}
                                        onChange={handleChange}
                                        disabled={!editMode}
                                        placeholder="Enter full name"
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Phone</label>
                                    <input
                                        className="form-input"
                                        type="text"
                                        name="phone"
                                        value={form.phone}
                                        onChange={handleChange}
                                        disabled={!editMode}
                                        placeholder="Enter phone number"
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Date of Birth</label>
                                    <input
                                        className="form-input"
                                        type="date"
                                        name="date_of_birth"
                                        value={form.date_of_birth}
                                        onChange={handleChange}
                                        disabled={!editMode}
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Profile Photo</label>
                                    {editMode ? (
                                        <input type="file" accept="image/*" onChange={handlePhotoChange} />
                                    ) : (
                                        <p style={{ margin: 0, color: form.profile_photo ? "#2563eb" : "var(--text-muted)" }}>
                                            {form.profile_photo ? "Profile photo saved" : "No profile photo"}
                                        </p>
                                    )}
                                </div>

                                <div className="form-group">
                                    <label>Role</label>
                                    <input className="form-input" type="text" value={profile.role} disabled />
                                </div>

                            </div>
                        </form>

                        {/* CHANGE PASSWORD */}
                        <div className="panel">
                            <div className="panel-header">
                                <h3>Change Password</h3>
                            </div>

                            {passwordError && <div className="error-msg">{passwordError}</div>}
                            {passwordMessage && <div className="success-msg">{passwordMessage}</div>}

                            <form onSubmit={changePassword}>
                                <div className="form-group">
                                    <label>Current Password</label>
                                    <input
                                        className="form-input"
                                        type="password"
                                        value={currentPassword}
                                        onChange={(e) => setCurrentPassword(e.target.value)}
                                        placeholder="Enter current password"
                                    />
                                </div>

                                <div className="form-group">
                                    <label>New Password</label>
                                    <input
                                        className="form-input"
                                        type="password"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="Minimum 6 characters"
                                    />
                                    {newPasswordStrength.label && (
                                        <div className={`password-strength ${newPasswordStrength.className}`}>
                                            {newPasswordStrength.label}
                                        </div>
                                    )}
                                </div>

                                <div className="form-group">
                                    <label>Confirm New Password</label>
                                    <input
                                        className="form-input"
                                        type="password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="Confirm new password"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    style={{ width: "100%" }}
                                    disabled={changingPassword}
                                >
                                    {changingPassword ? "Changing..." : "Change Password"}
                                </button>
                            </form>
                        </div>

                    </div>
                )}

            </main>
        </div>
    );
}