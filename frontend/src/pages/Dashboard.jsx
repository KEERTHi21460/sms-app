import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import ProfilePopup from "../components/ProfilePopup";

export default function Dashboard() {

    const [stats, setStats] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [showPopup, setShowPopup] = useState(false);

    const navigate = useNavigate();

    const user = JSON.parse(sessionStorage.getItem("sms_user") || "{}");

    const load = async () => {
        try {
            setLoading(true);
            setError("");

            const token = sessionStorage.getItem("sms_token");

            if (!token) {
                setError("Login token is missing. Please login again.");
                setLoading(false);
                return;
            }

            const response = await fetch("/api/dashboard", {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
            });

            const data = await response.json();

            if (response.status === 401 || response.status === 422) {
                sessionStorage.removeItem("sms_token");
                sessionStorage.removeItem("sms_user");
                setError("Your login session has expired. Please login again.");
                setTimeout(() => navigate("/login", { replace: true }), 1000);
                return;
            }

            if (!response.ok) {
                throw new Error(data.message || data.error || "Dashboard loading failed");
            }

            setStats(data);
        } catch (err) {
            setError(err.message || "Unable to load dashboard");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const role = stats?.role || user.role || "user";
    const isAdmin = role === "admin";
    const isFaculty = role === "faculty" || role === "faculty_admin";
    const isStudent = role === "student";
    const isUser = !isAdmin && !isFaculty && !isStudent;

    return (
        <div className="app-shell">

            <Sidebar />

            <main className="main-content">

                <div className="topbar" style={{ position: "relative" }}>

                    <div>
                        <h2>Dashboard</h2>
                        <p>Welcome back, {user.full_name || user.username || "Admin"}</p>
                        <p className="dashboard-role-label">
                            {role.charAt(0).toUpperCase() + role.slice(1)} Dashboard
                        </p>
                        <p>{new Date().toDateString()}</p>
                    </div>

                    <div
                        className="user-avatar"
                        onClick={() => setShowPopup((prev) => !prev)}
                        style={{ cursor: "pointer" }}
                    >
                        {(user.username || "A").charAt(0).toUpperCase()}
                    </div>

                    {showPopup && (
                        <ProfilePopup onClose={() => setShowPopup(false)} />
                    )}

                </div>

                {error && <div className="error-msg">{error}</div>}

                {loading && !error && (
                    <div className="panel">
                        <p style={{ margin: 0, color: "var(--text-muted)" }}>
                            Loading dashboard data...
                        </p>
                    </div>
                )}

                {stats && !loading && (
                    <div className="cards-row">

                        {isAdmin && (
                            <>
                                <div className="stat-card">
                                    <div className="label">Total Students</div>
                                    <div className="value">{stats.total_students ?? 0}</div>
                                </div>
                                <div className="stat-card">
                                    <div className="label">Total Faculty</div>
                                    <div className="value">{stats.total_faculty ?? 0}</div>
                                </div>
                                <div className="stat-card">
                                    <div className="label">Present Today</div>
                                    <div className="value" style={{ color: "var(--green)" }}>
                                        {stats.present_today ?? 0}
                                    </div>
                                </div>
                                <div className="stat-card">
                                    <div className="label">Absent Today</div>
                                    <div className="value" style={{ color: "var(--red)" }}>
                                        {stats.absent_today ?? 0}
                                    </div>
                                </div>
                                <div className="stat-card">
                                    <div className="label">Departments</div>
                                    <div className="value">{stats.total_departments ?? 0}</div>
                                </div>
                            </>
                        )}

                        {isFaculty && (
                            <>
                                <div className="stat-card">
                                    <div className="label">My Classes</div>
                                    <div className="value">
                                        {stats.my_classes ?? 0}
                                    </div>
                                </div>
                                <div className="stat-card">
                                    <div className="label">Total Faculty</div>
                                    <div className="value">{stats.total_faculty ?? 0}</div>
                                </div>
                                <div className="stat-card">
                                    <div className="label">Attendance</div>
                                    <div className="value">
                                        {stats.present_today ?? 0}/{stats.total_students ?? 0}
                                    </div>
                                </div>
                                <div className="stat-card">
                                    <div className="label">Today's Classes</div>
                                    <div className="value">{stats.todays_classes ?? 0}</div>
                                </div>
                            </>
                        )}

                        {(isStudent || isUser) && (
                            <>
                                <div className="stat-card">
                                    <div className="label">{isStudent ? "My Attendance" : "My Activity"}</div>
                                    <div className="value">
                                        {isStudent
                                            ? `${stats.my_attendance_present ?? 0}/${stats.my_attendance_total ?? 0}`
                                            : stats.my_students ?? 0}
                                    </div>
                                </div>
                                <div className="stat-card">
                                    <div className="label">Today's Classes</div>
                                    <div className="value">{stats.todays_classes ?? 0}</div>
                                </div>
                            </>
                        )}

                    </div>
                )}

                {isAdmin && (
                    <div className="panel">
                        <div className="panel-header"><h3>Students by Section</h3></div>
                        <table>
                            <thead><tr><th>Section</th><th>Student Count</th></tr></thead>
                            <tbody>
                                {stats?.by_section?.length > 0 ? (
                                    stats.by_section.map((section) => (
                                        <tr key={section.section}>
                                            <td>{section.section}</td>
                                            <td>{section.count}</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr><td colSpan="2">{loading ? "Loading..." : "No data found"}</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {!isAdmin && (
                    <div className="panel">
                        <div className="panel-header"><h3>Today's Schedule</h3></div>
                        <table>
                            <thead><tr><th>Time</th><th>Subject</th><th>Room</th></tr></thead>
                            <tbody>
                                {stats?.today_schedule?.length > 0 ? (
                                    stats.today_schedule.map((row, i) => (
                                        <tr key={i}>
                                            <td>{row.time}</td>
                                            <td>{row.subject}</td>
                                            <td>{row.room}</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr><td colSpan="3">No schedule available yet</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

            </main>

        </div>
    );
}