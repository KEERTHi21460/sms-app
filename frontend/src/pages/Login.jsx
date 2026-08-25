import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../index.css";
import { getPasswordStrength } from "../passwordStrength";

function Login({ setLoggedIn }) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loginRole, setLoginRole] = useState("student");
    const [rememberMe, setRememberMe] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const passwordStrength = getPasswordStrength(password);

    const navigate = useNavigate();

    async function loginUser() {
        setError("");

        if (!username.trim() || !password.trim()) {
            setError("Please enter username and password");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(
                "/api/login",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        username: username.trim(),
                        password: password,
                        requested_role: loginRole
                    })
                }
            );

            const data = await response.json();

            console.log("========== LOGIN RESPONSE ==========");
            console.log("Response:", data);
            console.log("Access Token:", data.access_token);
            console.log("User:", data.user);
            console.log("Role:", data.user?.role);
            console.log("====================================");

            // Login failed
            if (!response.ok) {
                setError(
                    data.error || data.message || "Login failed"
                );
                return;
            }

            // Token missing
            if (!data.access_token) {
                console.error(
                    "Token missing from login response:",
                    data
                );

                setError(
                    "Login successful, but token was not received."
                );

                return;
            }

            // User information missing
            if (!data.user) {
                console.error(
                    "User information missing:",
                    data
                );

                setError(
                    "Login successful, but user information was not received."
                );

                return;
            }

            // ==========================================
            // SAVE USER INFORMATION
            // ==========================================

            sessionStorage.setItem(
                "sms_user",
                JSON.stringify(data.user)
            );

            // ==========================================
            // SAVE JWT TOKEN
            // ==========================================

            sessionStorage.setItem(
                "sms_token",
                data.access_token
            );

            // ==========================================
            // SAVE REMEMBER OPTION
            // ==========================================

            sessionStorage.setItem(
                "sms_remember",
                rememberMe ? "true" : "false"
            );

            // ==========================================
            // VERIFY TOKEN
            // ==========================================

            const savedToken =
                sessionStorage.getItem("sms_token");

            const savedUser =
                sessionStorage.getItem("sms_user");

            console.log(
                "Saved Token:",
                savedToken
            );

            console.log(
                "Saved User:",
                savedUser
            );

            // Token was not saved
            if (!savedToken) {
                setError(
                    "Token could not be saved. Please try again."
                );

                return;
            }

            // ==========================================
            // UPDATE LOGIN STATE
            // ==========================================

            if (setLoggedIn) {
                setLoggedIn(true);
            }

            // ==========================================
            // GO TO DASHBOARD
            // ==========================================

            navigate(
                "/dashboard",
                {
                    replace: true
                }
            );

        } catch (err) {

            console.error(
                "Login error:",
                err
            );

            setError(
                "Unable to connect to server. Please make sure Flask is running."
            );

        } finally {

            setLoading(false);

        }
    }


    function handleSubmit(event) {
        event.preventDefault();
        loginUser();
    }


    function handleForgotPassword() {
        navigate("/forgot-password");
    }


    return (
        <div className="login-page">

            <div className="login-card">

                {/* LOGO */}

                <div className="login-logo">
                    🎓
                </div>


                {/* TITLE */}

                <h1>
                    Student Management System
                </h1>


                <h2>
                    Welcome Back
                </h2>


                <p className="login-subtitle">
                    Sign in to continue to your account
                </p>

                <div className="login-role-selector" aria-label="Choose account type">
                    <button type="button" className={loginRole === "admin" ? "login-role-option active" : "login-role-option"} onClick={() => setLoginRole("admin")}>
                        <strong>Admin</strong><span>Full system access</span>
                    </button>
                    <button type="button" className={loginRole === "faculty" ? "login-role-option active" : "login-role-option"} onClick={() => setLoginRole("faculty")}>
                        <strong>Faculty</strong><span>Teaching workspace</span>
                    </button>
                    <button type="button" className={loginRole === "student" ? "login-role-option active" : "login-role-option"} onClick={() => setLoginRole("student")}>
                        <strong>Student</strong><span>Student workspace</span>
                    </button>
                </div>


                {/* ERROR */}

                {error && (
                    <div className="login-error">
                        {error}
                    </div>
                )}


                {/* LOGIN FORM */}

                <form onSubmit={handleSubmit}>

                    {/* USERNAME */}

                    <label>
                        Username
                    </label>

                    <div className="login-input-wrapper">

                        <span>
                            👤
                        </span>

                        <input
                            type="text"
                            placeholder="Enter your username"
                            value={username}
                            onChange={(event) =>
                                setUsername(
                                    event.target.value
                                )
                            }
                            autoComplete="username"
                        />

                    </div>


                    {/* PASSWORD */}

                    <label>
                        Password
                    </label>

                    <div className="login-input-wrapper">

                        <span>
                            🔒
                        </span>

                        <input
                            type={showPassword ? "text" : "password"}
                            placeholder="Enter your password"
                            value={password}
                            onChange={(event) =>
                                setPassword(
                                    event.target.value
                                )
                            }
                            autoComplete="current-password"
                        />

                        <button
                            type="button"
                            className="password-visibility-button"
                            onClick={() => setShowPassword((visible) => !visible)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            title={showPassword ? "Hide password" : "Show password"}
                        >
                            {showPassword ? (
                                <svg className="password-eye-icon" viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
                                    <circle cx="12" cy="12" r="2.8" />
                                </svg>
                            ) : (
                                <svg className="password-eye-icon" viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M3 3l18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.1 3.8M6.2 6.2C3.9 7.7 2.5 12 2.5 12s3.5 6 9.5 6c1.4 0 2.7-.3 3.8-.8" />
                                </svg>
                            )}
                        </button>

                    </div>

                    {passwordStrength.label && (
                        <div className={`password-strength ${passwordStrength.className}`}>
                            {passwordStrength.label}
                        </div>
                    )}


                    {/* OPTIONS */}

                    <div className="login-options">

                        <label className="remember-option">

                            <input
                                type="checkbox"
                                checked={rememberMe}
                                onChange={(event) =>
                                    setRememberMe(
                                        event.target.checked
                                    )
                                }
                            />

                            <span>
                                Remember me
                            </span>

                        </label>


                        <button
                            type="button"
                            className="forgot-button"
                            onClick={
                                handleForgotPassword
                            }
                        >
                            Forgot Password?
                        </button>

                    </div>


                    {/* LOGIN BUTTON */}

                    <button
                        type="submit"
                        className="login-button"
                        disabled={loading}
                    >
                        {loading
                            ? "Signing in..."
                            : "Login"}
                    </button>

                </form>


                {/* FOOTER */}

                <p className="login-footer">
                    Student Management System
                </p>

            </div>

        </div>
    );
}

export default Login;