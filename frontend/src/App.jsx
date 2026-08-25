import React, { useState } from "react";
import {
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Students from "./pages/Students";
import Faculty from "./pages/Faculty";
import Departments from "./pages/Departments";
import Attendance from "./pages/Attendance";
import Reports from "./pages/Reports";
import Announcements from "./pages/Announcements";
import Profile from "./pages/Profile";
import CreateAccount from "./pages/CreateAccount";
import ForgotPassword from "./pages/ForgotPassword";
import StudentManagement from "./pages/StudentManagement";
import FacultyAccessGate from "./components/FacultyAccessGate";
import Messages from "./pages/Messages";


function ProtectedRoute({ children }) {

    const token = sessionStorage.getItem("sms_token");
    const user = sessionStorage.getItem("sms_user");

    // User must have BOTH user information and JWT token
    if (!token || !user) {
        return <Navigate to="/login" replace />;
    }

    return children;
}

function FacultyRoute() {
    const user = JSON.parse(sessionStorage.getItem("sms_user") || "{}");
    const role = String(user.role || "user").toLowerCase();
    if (role === "student" || role === "user") return <FacultyAccessGate />;
    return <Faculty />;
}


export default function App() {

    const [loggedIn, setLoggedIn] = useState(
        Boolean(
            sessionStorage.getItem("sms_token") &&
            sessionStorage.getItem("sms_user")
        )
    );

    return (
        <Routes>

            {/* =========================
                PUBLIC ROUTES
            ========================= */}

            <Route
                path="/login"
                element={
                    loggedIn ? (
                        <Navigate to="/dashboard" replace />
                    ) : (
                        <Login setLoggedIn={setLoggedIn} />
                    )
                }
            />
            <Route
            path="/student-management"
            element={
            <ProtectedRoute>
                <StudentManagement />
                </ProtectedRoute>
            }
        />

            <Route
                path="/create-account"
                element={<CreateAccount />}
            />

            <Route
                path="/forgot-password"
                element={<ForgotPassword />}
            />


            {/* =========================
                PROTECTED ROUTES
            ========================= */}

            <Route
                path="/dashboard"
                element={
                    <ProtectedRoute>
                        <Dashboard />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/students"
                element={
                    <ProtectedRoute>
                        <Students />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/faculty"
                element={
                    <ProtectedRoute><FacultyRoute /></ProtectedRoute>
                }
            />

            <Route
                path="/departments"
                element={
                    <ProtectedRoute>
                        <Departments />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/attendance"
                element={
                    <ProtectedRoute>
                        <Attendance />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/reports"
                element={
                    <ProtectedRoute>
                        <Reports />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/announcements"
                element={
                    <ProtectedRoute>
                        <Announcements />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/profile"
                element={
                    <ProtectedRoute>
                        <Profile />
                    </ProtectedRoute>
                }
            />

            <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />

            {/* =========================
                DEFAULT ROUTES
            ========================= */}

            <Route
                path="/"
                element={<Navigate to="/login" replace />}
            />

            <Route
                path="*"
                element={<Navigate to="/dashboard" replace />}
            />

        </Routes>
    );
}