

-- Run this file while connected to the target database.
-- Local setup: mysql -u root -p sms_app < backend/schema.sql
-- Railway: select the `railway` database before running this file.


CREATE TABLE IF NOT EXISTS admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100),
    email VARCHAR(100),
    phone VARCHAR(20),
    date_of_birth DATE DEFAULT NULL,
    department VARCHAR(50),
    gender VARCHAR(20) DEFAULT NULL,
    joined_on DATE DEFAULT NULL,
    profile_photo VARCHAR(255) DEFAULT NULL,
    role VARCHAR(50) DEFAULT 'Administrator',
    photo VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE IF NOT EXISTS departments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dept_code VARCHAR(10) UNIQUE NOT NULL,
    dept_name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS announcements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    category VARCHAR(40) NOT NULL DEFAULT 'General',
    content TEXT NOT NULL,
    created_by INT DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES admins(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sender_type VARCHAR(20) NOT NULL,
    sender_id INT NOT NULL,
    recipient_type VARCHAR(20) NOT NULL,
    recipient_id INT NOT NULL,
    subject VARCHAR(150) NOT NULL,
    body TEXT NOT NULL,
    is_read TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attendance_permission_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    requested_by INT NOT NULL,
    requested_role VARCHAR(30) NOT NULL,
    request_type VARCHAR(20) NOT NULL,
    attendance_date DATE NOT NULL,
    department VARCHAR(50),
    section VARCHAR(10),
    reason TEXT,
    status VARCHAR(20) DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_at TIMESTAMP NULL DEFAULT NULL
);


CREATE TABLE IF NOT EXISTS faculty (
    id INT AUTO_INCREMENT PRIMARY KEY,
    faculty_id VARCHAR(20) UNIQUE NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    department VARCHAR(50),
    email VARCHAR(100),
    phone VARCHAR(20),
    salary DECIMAL(10,2),
    schedule_pdf VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    roll_number VARCHAR(20) UNIQUE NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    department VARCHAR(50),
    section VARCHAR(10),
    semester INT,
    password VARCHAR(255),
    photo VARCHAR(255) DEFAULT NULL,
    gender VARCHAR(20) DEFAULT NULL,
    date_of_birth DATE DEFAULT NULL,
    phone VARCHAR(20) DEFAULT NULL,
    address TEXT,
    admission_no VARCHAR(50) DEFAULT NULL,
    status VARCHAR(20) DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE IF NOT EXISTS attendance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    roll_number VARCHAR(20) NOT NULL,
    date DATE NOT NULL,
    section VARCHAR(10),
    status ENUM('Present','Absent','Leave') DEFAULT 'Present',
    edit_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    UNIQUE KEY unique_attendance (student_id, date)
);

-- ============================================================
-- USERS TABLE (login accounts for students/faculty)
-- Created by admin from the "User Management" module, or via
-- self-registration on the Create Account page.
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100),
    email VARCHAR(100),
    phone VARCHAR(20),
    date_of_birth DATE DEFAULT NULL,
    department VARCHAR(50),
    section VARCHAR(10),
    semester VARCHAR(10),
    college_name VARCHAR(150),
    address TEXT,
    profile_photo VARCHAR(255) DEFAULT NULL,
    role VARCHAR(20) DEFAULT 'user',
    linked_student_id INT DEFAULT NULL,
    linked_faculty_id INT DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (linked_student_id) REFERENCES students(id) ON DELETE SET NULL,
    FOREIGN KEY (linked_faculty_id) REFERENCES faculty(id) ON DELETE SET NULL
);

-- If `users` already exists on your DB without the two link
-- columns, run just these two lines instead of the block above:
--
-- ALTER TABLE users ADD COLUMN linked_student_id INT DEFAULT NULL;
-- ALTER TABLE users ADD COLUMN linked_faculty_id INT DEFAULT NULL;

INSERT INTO admins (username, password, full_name, email, phone, role)
VALUES ('admin', 'admin123', 'Admin User', 'admin@college.edu', '9876543210', 'Administrator')
ON DUPLICATE KEY UPDATE username=username;

INSERT INTO departments (dept_code, dept_name) VALUES
('CSE','Computer Science'), ('ECE','Electronics'), ('EEE','Electrical')
ON DUPLICATE KEY UPDATE dept_code=dept_code;

INSERT INTO faculty (faculty_id, full_name, department, email, phone, salary) VALUES
('F001','Dr. Srinivas Rao','CSE','srinivas@college.edu','9876543210',75000),
('F002','Mrs. Keerthi Lakshmi','CSE','keerthi@college.edu','9876543211',62000),
('F003','Mr. Om Prakash','ECE','om@college.edu','9876543212',60000),
('F004','Dr. Reddy Chinni','EEE','chinni@college.edu','9876543213',58000)
ON DUPLICATE KEY UPDATE faculty_id=faculty_id;

INSERT INTO students (roll_number, full_name, email, department, section, semester, password) VALUES
('CS2026001','Keerthi Reddy','keerthi@gmail.com','CSE','A',4,'pass123'),
('CS2026002','Om Prakash','om@gmail.com','CSE','A',4,'pass123'),
('CS2026003','Reddy Chinni','chinni@gmail.com','CSE','B',4,'pass123'),
('CS2026004','Sweety P','sweety@gmail.com','CSE','B',4,'pass123'),
('CS2026005','Manoj Kumar','manoj@gmail.com','CSE','C',4,'pass123')
ON DUPLICATE KEY UPDATE roll_number=roll_number;
