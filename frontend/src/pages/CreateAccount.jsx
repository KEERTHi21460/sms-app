import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./CreateAccount.css";
import { getPasswordStrength } from "../passwordStrength";

export default function CreateAccount() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        full_name: "",
        email: "",
        phone: "",
        date_of_birth: "",
        department: "",
        section: "",
        semester: "",
        college_name: "",
        address: "",
        username: "",
        password: "",
        confirm_password: ""
    });

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const passwordStrength = getPasswordStrength(formData.password);

    const handleChange = (event) => {
        const { name, value } = event.target;

        setFormData({
            ...formData,
            [name]: value
        });
    };

    const createAccount = async (event) => {
        event.preventDefault();

        setMessage("");
        setError("");

        if (formData.password !== formData.confirm_password) {
            setError("Passwords do not match");
            return;
        }

        setLoading(true);

        try {
            // FIX: don't send confirm_password to the backend, it's a
            // client-side-only check and the API doesn't expect it.
            const { confirm_password, ...payload } = formData;

            const response = await fetch(
                "/api/register",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(payload)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                setError(data.message || "Account creation failed");
                setLoading(false);
                return;
            }

            setMessage("Account created successfully. You can now login.");

            setTimeout(() => {
                navigate("/login");
            }, 1500);

        } catch (error) {
            console.error(error);
            setError("Unable to connect to server");
        }

        setLoading(false);
    };

    return (
        <div className="create-account-page">

            <div className="create-account-card">

                <h1>Create Account</h1>

                <p className="create-account-subtitle">
                    Enter your details to create your account
                </p>

                {error && (
                    <div className="create-error">
                        {error}
                    </div>
                )}

                {message && (
                    <div className="create-success">
                        {message}
                    </div>
                )}

                <form onSubmit={createAccount}>

                    <div className="form-row">

                        <div className="form-group">
                            <label>Full Name</label>
                            <input
                                type="text"
                                name="full_name"
                                value={formData.full_name}
                                onChange={handleChange}
                                required
                            />

                        </div>

                        <div className="form-group">
                            <label>Email</label>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                required
                            />
                        </div>

                    </div>

                    <div className="form-row">

                        <div className="form-group">
                            <label>Phone Number</label>
                            <input
                                type="tel"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Date of Birth</label>
                            <input
                                type="date"
                                name="date_of_birth"
                                value={formData.date_of_birth}
                                onChange={handleChange}
                                required
                            />
                        </div>

                    </div>

                    <div className="form-row">

                        <div className="form-group">
                            <label>Department</label>

                            <select
                                name="department"
                                value={formData.department}
                                onChange={handleChange}
                                required
                            >
                                <option value="">
                                    Select Department
                                </option>

                                <option value="CSE">
                                    Computer Science and Engineering
                                </option>

                                <option value="ECE">
                                    Electronics and Communication Engineering
                                </option>

                                <option value="EEE">
                                    Electrical and Electronics Engineering
                                </option>

                                <option value="MECH">
                                    Mechanical Engineering
                                </option>

                                <option value="CIVIL">
                                    Civil Engineering
                                </option>
                            </select>

                        </div>

                        <div className="form-group">
                            <label>Section</label>

                            <select
                                name="section"
                                value={formData.section}
                                onChange={handleChange}
                                required
                            >
                                <option value="">
                                    Select Section
                                </option>

                                <option value="A">Section A</option>
                                <option value="B">Section B</option>
                                <option value="C">Section C</option>
                            </select>

                        </div>

                    </div>

                    <div className="form-row">

                        <div className="form-group">
                            <label>Semester</label>

                            <select
                                name="semester"
                                value={formData.semester}
                                onChange={handleChange}
                                required
                            >
                                <option value="">
                                    Select Semester
                                </option>

                                <option value="1">1</option>
                                <option value="2">2</option>
                                <option value="3">3</option>
                                <option value="4">4</option>
                                <option value="5">5</option>
                                <option value="6">6</option>
                                <option value="7">7</option>
                                <option value="8">8</option>
                            </select>

                        </div>

                        <div className="form-group">
                            <label>College Name</label>

                            <input
                                type="text"
                                name="college_name"
                                value={formData.college_name}
                                onChange={handleChange}
                                required
                            />

                        </div>

                    </div>

                    <div className="form-group">
                        <label>Address</label>

                        <textarea
                            name="address"
                            value={formData.address}
                            onChange={handleChange}
                            required
                        ></textarea>

                    </div>

                    <div className="form-row">

                        <div className="form-group">
                            <label>Username</label>

                            <input
                                type="text"
                                name="username"
                                value={formData.username}
                                onChange={handleChange}
                                required
                            />

                        </div>

                        <div className="form-group">
                            <label>Password</label>

                            <input
                                type="password"
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                required
                            />

                            {passwordStrength.label && (
                                <div className={`password-strength ${passwordStrength.className}`}>
                                    {passwordStrength.label}
                                </div>
                            )}

                        </div>

                    </div>

                    <div className="form-group">
                        <label>Confirm Password</label>

                        <input
                            type="password"
                            name="confirm_password"
                            value={formData.confirm_password}
                            onChange={handleChange}
                            required
                        />

                    </div>

                    <button
                        type="submit"
                        className="create-account-button"
                        disabled={loading}
                    >
                        {loading ? "Creating Account..." : "Create Account"}
                    </button>

                </form>

                <button
                    className="back-login-button"
                    onClick={() => navigate("/login")}
                >
                    Already have an account? Login
                </button>

            </div>

        </div>
    );
}