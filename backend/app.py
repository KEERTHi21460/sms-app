import  os
import secrets
import smtplib
from datetime import datetime, timezone
from email.message import EmailMessage
from werkzeug.utils import secure_filename
SCHEDULE_UPLOAD_DIR = os.path.join(os.getcwd(), "uploads", "schedules")
os.makedirs(SCHEDULE_UPLOAD_DIR, exist_ok=True)
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    jwt_required,
    get_jwt,
    get_jwt_identity
)
from db import get_connection       

from datetime import timedelta



app = Flask(__name__)
FRONTEND_DIST = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))

CORS(
    app,
    resources={
        r"/api/.*": {
            "origins": "*",
            "methods": [
                "GET",
                "POST",
                "PUT",
                "DELETE",
                "OPTIONS"
            ],
            "allow_headers": [
                "Content-Type",
                "Authorization"
            ]
        }
    },
    supports_credentials=False
)

app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "change-this-secret-before-deployment")
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=8)

jwt = JWTManager(app)

PASSWORD_OTPS = {}
PASSWORD_RESET_TOKENS = {}
communication_tables_ready = False


def send_password_code(recipient, code):
    sender = os.getenv("SMTP_EMAIL")
    smtp_password = os.getenv("SMTP_APP_PASSWORD")
    if not sender or not smtp_password:
        raise RuntimeError("SMTP_EMAIL and SMTP_APP_PASSWORD must be configured")

    message = EmailMessage()
    message["Subject"] = "SMS password verification code"
    message["From"] = sender
    message["To"] = recipient
    message.set_content(
        f"Your Student Management System verification code is {code}. "
        "It expires in 10 minutes. Do not share this code."
    )

    with smtplib.SMTP("smtp.gmail.com", 587, timeout=20) as smtp:
        smtp.starttls()
        smtp.login(sender, smtp_password)
        smtp.send_message(message)




def run_query(query, params=None, fetch=False, fetchone=False):

    conn = None
    cursor = None

    try:
        conn = get_connection()

        if conn is None:
            raise Exception("Could not connect to MySQL")

        cursor = conn.cursor(dictionary=True)

        cursor.execute(query, params or ())

        if fetch:
            return cursor.fetchall()

        if fetchone:
            return cursor.fetchone()

        conn.commit()

        return cursor.lastrowid

    except Exception as e:
        print("DATABASE ERROR:", e)
        raise

    finally:

        if cursor:
            cursor.close()

        if conn:
            conn.close()



def ensure_communication_tables():

    global communication_tables_ready
    if communication_tables_ready:
        return

    run_query("""
        CREATE TABLE IF NOT EXISTS announcements (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(150) NOT NULL,
            category VARCHAR(40) NOT NULL DEFAULT 'General',
            content TEXT NOT NULL,
            created_by INT DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (created_by) REFERENCES admins(id) ON DELETE SET NULL
        )
    """)
    run_query("""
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
        )
    """)
    communication_tables_ready = True


def get_current_role():

    try:
        claims = get_jwt()
        return claims.get("role", "user")

    except Exception:
        return "user"


def is_admin():

    return get_current_role() == "admin"


def can_manage_students():
    return get_current_role() in ("admin", "faculty", "faculty_admin")


def student_manager_required():
    if not can_manage_students():
        return jsonify({
            "success": False,
            "message": "Admin or faculty administrator access required"
        }), 403
    return None


def admin_required():

    if not is_admin():

        return jsonify({
            "success": False,
            "message": "Admin access required"
        }), 403

    return None


def get_current_account():

    identity = get_jwt_identity()
    claims = get_jwt()

    role = claims.get("role", "user")

    try:
        account_id = int(identity)

    except Exception:
        account_id = identity

    return account_id, role



@app.route("/", methods=["GET"])
def home():
    if os.path.isfile(os.path.join(FRONTEND_DIST, "index.html")):
        return send_from_directory(FRONTEND_DIST, "index.html")

    return jsonify({
        "service": "sms-app backend",
        "message": "Frontend build not found",
        "status": "success"
    })


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


@app.route("/<path:path>", methods=["GET"])
def serve_frontend(path):

    if path.startswith("api/") or not os.path.isdir(FRONTEND_DIST):
        return jsonify({"success": False, "message": "Not found"}), 404

    requested_file = os.path.join(FRONTEND_DIST, path)
    if os.path.isfile(requested_file):
        return send_from_directory(FRONTEND_DIST, path)

    return send_from_directory(FRONTEND_DIST, "index.html")




@app.route("/api/login", methods=["POST"])
def login():

    try:

        data = request.get_json(silent=True) or {}

        username = str(
            data.get("username", "")
        ).strip()

        password = str(
            data.get("password", "")
        )
        requested_role = str(data.get("requested_role", "")).strip().lower()

        if not username or not password:

            return jsonify({
                "success": False,
                "message": "Username and password are required"
            }), 400

        if requested_role not in ("admin", "faculty", "student"):
            return jsonify({
                "success": False,
                "message": "Please choose Admin, Faculty, or Student"
            }), 400

        

        admin = run_query(
            """
            SELECT
                id,
                username,
                password,
                full_name,
                email,
                phone,
                date_of_birth,
                profile_photo
            FROM admins
            WHERE username = %s
            LIMIT 1
            """,
            (username,),
            fetchone=True
        )

        if admin:
            password_valid = False

            try:
                password_valid = check_password_hash(
                    admin["password"],
                    password
                )

            except Exception:
                password_valid = False

            # Support old plain-text passwords
            if not password_valid:

                password_valid = (
                    str(admin["password"]) == password
                )

            if not password_valid:

                return jsonify({
                    "success": False,
                    "message": "Invalid username or password"
                }), 401

            if requested_role != "admin":
                return jsonify({
                    "success": False,
                    "message": "Invalid username or password"
                }), 401

            access_token = create_access_token(
                identity=str(admin["id"]),
                additional_claims={
                    "role": "admin"
                }
            )

            return jsonify({

                "success": True,

                "message": "Admin login successful",

                "access_token": access_token,

                "user": {

                    "id": admin["id"],

                    "username": admin["username"],

                    "full_name":
                        admin.get("full_name") or "",

                    "email":
                        admin.get("email") or "",

                    "phone":
                        admin.get("phone") or "",

                    "date_of_birth":
                        (
                            str(admin["date_of_birth"])
                            if admin.get("date_of_birth")
                            else ""
                        ),

                    "profile_photo":
                        admin.get("profile_photo") or "",

                    "role": "admin"
                }

            }), 200


        user = run_query(
            """
            SELECT
                users.id,
                users.username,
                users.password,
                users.full_name,
                users.email,
                users.phone,
                users.date_of_birth,
                users.profile_photo,
                users.role,
                users.linked_student_id,
                users.linked_faculty_id
            FROM users
            WHERE users.username = %s
            LIMIT 1
            """,
            (username,),
            fetchone=True
        )

        if user:

            password_valid = False

            try:

                password_valid = check_password_hash(
                    user["password"],
                    password
                )

            except Exception:

                password_valid = False

            if not password_valid:

                password_valid = (
                    str(user["password"]) == password
                )

            if not password_valid:

                return jsonify({
                    "success": False,
                    "message": "Invalid username or password"
                }), 401

            role = user.get("role") or "user"
            faculty_id = user.get("linked_faculty_id")
            if role == "student":
                role = "student"
            elif faculty_id and role == "faculty_admin":
                role = "faculty_admin"
            elif faculty_id:
                role = "faculty"
            elif user.get("linked_student_id"):
                role = "student"

            role_matches = (
                requested_role == "faculty" and role in ("faculty", "faculty_admin")
            ) or (
                requested_role == "student" and role == "student"
            )
            if not role_matches:
                return jsonify({
                    "success": False,
                    "message": "Invalid username or password"
                }), 401

            access_token = create_access_token(
                identity=str(user["id"]),
                additional_claims={
                    "role": role
                }
            )

            return jsonify({

                "success": True,

                "message": "Login successful",

                "access_token": access_token,

                "user": {

                    "id": user["id"],

                    "username": user["username"],

                    "full_name":
                        user.get("full_name") or "",

                    "email":
                        user.get("email") or "",

                    "phone":
                        user.get("phone") or "",

                    "date_of_birth":
                        (
                            str(user["date_of_birth"])
                            if user.get("date_of_birth")
                            else ""
                        ),

                    "profile_photo":
                        user.get("profile_photo") or "",

                    "role": role
                }

            }), 200

        return jsonify({

            "success": False,

            "message": "Invalid username or password"

        }), 401

    except Exception as e:

        print("LOGIN ERROR:", e)

        return jsonify({

            "success": False,

            "message": "Login failed",

            "error": str(e)

        }), 500




@app.route("/api/register", methods=["POST"])
def register():
    """Send a time-limited verification code to the account email."""
    try:
        data = request.get_json(silent=True) or {}
        username = str(data.get("username", "")).strip()
        email = str(data.get("email", "")).strip().lower()

        if not username or not email:
            return jsonify({"success": False, "message": "Username and Gmail address are required"}), 400

        account = run_query(
            "SELECT id, email, 'user' AS account_type FROM users WHERE username=%s AND email=%s LIMIT 1",
            (username, email), fetchone=True
        )
        if not account:
            account = run_query(
                "SELECT id, email, 'admin' AS account_type FROM admins WHERE username=%s AND email=%s LIMIT 1",
                (username, email), fetchone=True
            )
        if not account:
            return jsonify({"success": False, "message": "Username and Gmail address do not match"}), 404

        code = f"{secrets.randbelow(1000000):06d}"
        PASSWORD_OTPS[username.lower()] = {
            "code": code,
            "email": email,
            "account_id": account["id"],
            "account_type": account["account_type"],
            "expires_at": datetime.now(timezone.utc).timestamp() + 600,
            "attempts": 0,
        }
        send_password_code(email, code)
        return jsonify({"success": True, "message": "Verification code sent to your Gmail address"}), 200
    except Exception as e:
        print("FORGOT PASSWORD REQUEST ERROR:", e)
        return jsonify({"success": False, "message": "Could not send verification code", "error": str(e)}), 500


@app.route("/api/forgot-password/verify", methods=["POST"])
def verify_password_code():
    try:
        data = request.get_json(silent=True) or {}
        username = str(data.get("username", "")).strip().lower()
        email = str(data.get("email", "")).strip().lower()
        code = str(data.get("code", "")).strip()
        record = PASSWORD_OTPS.get(username)

        if not record or record["email"] != email:
            return jsonify({"success": False, "message": "Request a new verification code"}), 400
        if datetime.now(timezone.utc).timestamp() > record["expires_at"]:
            PASSWORD_OTPS.pop(username, None)
            return jsonify({"success": False, "message": "Verification code expired"}), 400
        record["attempts"] += 1
        if record["attempts"] > 5 or not secrets.compare_digest(record["code"], code):
            return jsonify({"success": False, "message": "Invalid verification code"}), 400

        reset_token = secrets.token_urlsafe(32)
        PASSWORD_RESET_TOKENS[reset_token] = {
            "username": username,
            "account_id": record["account_id"],
            "account_type": record["account_type"],
            "expires_at": datetime.now(timezone.utc).timestamp() + 600,
        }
        PASSWORD_OTPS.pop(username, None)
        return jsonify({"success": True, "reset_token": reset_token}), 200
    except Exception as e:
        print("VERIFY PASSWORD CODE ERROR:", e)
        return jsonify({"success": False, "message": "Could not verify code", "error": str(e)}), 500


@app.route("/api/forgot-password/reset", methods=["POST"])
def reset_password_with_token():
    try:
        data = request.get_json(silent=True) or {}
        reset_token = str(data.get("reset_token", ""))
        new_password = str(data.get("new_password", ""))
        record = PASSWORD_RESET_TOKENS.get(reset_token)

        if not record or datetime.now(timezone.utc).timestamp() > record["expires_at"]:
            PASSWORD_RESET_TOKENS.pop(reset_token, None)
            return jsonify({"success": False, "message": "Password reset authorization expired"}), 400
        if len(new_password) < 6:
            return jsonify({"success": False, "message": "New password must contain at least 6 characters"}), 400

        table_name = "admins" if record["account_type"] == "admin" else "users"
        run_query(
            f"UPDATE {table_name} SET password=%s WHERE id=%s",
            (generate_password_hash(new_password), record["account_id"])
        )
        PASSWORD_RESET_TOKENS.pop(reset_token, None)
        return jsonify({"success": True, "message": "Password changed successfully"}), 200
    except Exception as e:
        print("RESET PASSWORD ERROR:", e)
        return jsonify({"success": False, "message": "Could not reset password", "error": str(e)}), 500

        existing_username = run_query(
            """
            SELECT id
            FROM users
            WHERE username = %s
            LIMIT 1
            """,
            (username,),
            fetchone=True
        )

        if existing_username:
            return jsonify({
                "success": False,
                "message": "Username already exists"
            }), 409

        existing_email = run_query(
            """
            SELECT id
            FROM users
            WHERE email = %s
            LIMIT 1
            """,
            (email,),
            fetchone=True
        )

        if existing_email:
            return jsonify({
                "success": False,
                "message": "Email already exists"
            }), 409

        faculty_link = run_query(
            """
            SELECT id, department, phone
            FROM faculty
            WHERE LOWER(email) = LOWER(%s)
            LIMIT 1
            """,
            (email,),
            fetchone=True
        )

        hashed_password = generate_password_hash(password)

        run_query(
            """
            INSERT INTO users
            (
                username,
                password,
                full_name,
                email,
                phone,
                date_of_birth,
                department,
                section,
                semester,
                college_name,
                address,
                role,
                linked_faculty_id
            )
                VALUES
                (
                    %s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s
                )
            """,
            (
                username,
                hashed_password,
                full_name,
                email,
                phone,
                date_of_birth,
                department,
                section,
                semester,
                college_name,
                address,
                "faculty" if faculty_link else "user",
                faculty_link["id"] if faculty_link else None
            )
        )

        return jsonify({

            "success": True,

            "message": "Account created successfully"

        }), 201

    except Exception as e:

        print("REGISTER ERROR:", e)

        return jsonify({

            "success": False,

            "message": "Account creation failed",

            "error": str(e)

        }), 500

@app.route("/api/signup", methods=["POST"])
def signup():

    try:

        data = request.get_json(silent=True) or {}

        username = str(
            data.get("username", "")
        ).strip()

        email = str(
            data.get("email", "")
        ).strip()

        password = str(
            data.get("password", "")
        )

        if not username or not email or not password:

            return jsonify({
                "success": False,
                "message":
                    "Username, email and password are required"
            }), 400

        existing_user = run_query(
            """
            SELECT id
            FROM users
            WHERE username = %s
            OR email = %s
            LIMIT 1
            """,
            (
                username,
                email
            ),
            fetchone=True
        )

        if existing_user:

            return jsonify({
                "success": False,
                "message":
                    "Username or email already exists"
            }), 409

        hashed_password = generate_password_hash(password)

        new_id = run_query(
            """
            INSERT INTO users
            (
                username,
                email,
                password,
                role
            )
            VALUES
            (%s,%s,%s,'user')
            """,
            (
                username,
                email,
                hashed_password
            )
        )

        return jsonify({

            "success": True,

            "message":
                "User account created successfully",

            "user_id":
                new_id,

            "username":
                username,

            "role":
                "user"

        }), 201

    except Exception as e:

        print("SIGNUP ERROR:", e)

        return jsonify({

            "success": False,

            "message":
                "Could not create user",

            "error":
                str(e)

        }), 500

@app.route("/api/forgot-password", methods=["POST"])
def forgot_password():

    try:

        data = request.get_json(silent=True) or {}

        username = str(
            data.get("username", "")
        ).strip()

        email = str(
            data.get("email", "")
        ).strip()

        new_password = str(
            data.get("new_password", "")
        )

        if not username or not email or not new_password:

            return jsonify({
                "success": False,
                "message":
                    "Username, email and new password are required"
            }), 400

        if len(new_password) < 6:

            return jsonify({
                "success": False,
                "message":
                    "New password must contain at least 6 characters"
            }), 400

        user = run_query(
            """
            SELECT id
            FROM users
            WHERE username = %s
            AND email = %s
            LIMIT 1
            """,
            (
                username,
                email
            ),
            fetchone=True
        )

        if not user:

            return jsonify({
                "success": False,
                "message":
                    "Username and email do not match"
            }), 404

        hashed_password = generate_password_hash(
            new_password
        )

        run_query(
            """
            UPDATE users
            SET password = %s
            WHERE id = %s
            """,
            (
                hashed_password,
                user["id"]
            )
        )

        return jsonify({

            "success": True,

            "message":
                "Password changed successfully"

        }), 200

    except Exception as e:

        print("FORGOT PASSWORD ERROR:", e)

        return jsonify({

            "success": False,

            "message":
                "Could not reset password",

            "error":
                str(e)

        }), 500

@app.route("/api/profile", methods=["GET"])
@jwt_required()
def get_my_profile():

    try:

        account_id, role = get_current_account()

        table_name = (
            "admins"
            if role == "admin"
            else "users"
        )

        profile = run_query(
            f"""
            SELECT
                id,
                username,
                email,
                full_name,
                phone,
                date_of_birth,
                profile_photo,
                department,
                gender,
                joined_on
            FROM {table_name}
            WHERE id = %s
            LIMIT 1
            """,
            (account_id,),
            fetchone=True
        )

        if not profile:

            return jsonify({
                "success": False,
                "message": "Profile not found"
            }), 404

        if profile.get("date_of_birth"):

            profile["date_of_birth"] = str(
                profile["date_of_birth"]
            )

        profile["role"] = role
        if profile.get("joined_on"):
            profile["joined_on"]=str(profile["joined_on"])

        return jsonify({

            "success": True,

            "profile": profile

        }), 200

    except Exception as e:

        print("GET PROFILE ERROR:", e)

        return jsonify({

            "success": False,

            "message":
                "Could not load profile",

            "error":
                str(e)

        }), 500

@app.route("/api/profile", methods=["PUT"])
@jwt_required()
def update_my_profile():

    try:

        account_id, role = get_current_account()

        data = request.get_json(silent=True) or {}

        username = str(
            data.get("username", "")
        ).strip()

        email = str(
            data.get("email", "")
        ).strip()

        full_name = str(
            data.get("full_name", "")
        ).strip()

        phone = str(
            data.get("phone", "")
        ).strip()

        date_of_birth = data.get(
            "date_of_birth"
        )

        profile_photo = str(
            data.get("profile_photo", "")
        ).strip()

        if not username:

            return jsonify({
                "success": False,
                "message": "Username is required"
            }), 400

        if not email:

            return jsonify({
                "success": False,
                "message": "Email is required"
            }), 400

        if not full_name:

            return jsonify({
                "success": False,
                "message": "Full name is required"
            }), 400

        table_name = (
            "admins"
            if role == "admin"
            else "users"
        )

        existing_username = run_query(
            f"""
            SELECT id
            FROM {table_name}
            WHERE username = %s
            AND id != %s
            LIMIT 1
            """,
            (
                username,
                account_id
            ),
            fetchone=True
        )

        if existing_username:

            return jsonify({
                "success": False,
                "message": "Username already exists"
            }), 409

        existing_email = run_query(
            f"""
            SELECT id
            FROM {table_name}
            WHERE email = %s
            AND id != %s
            LIMIT 1
            """,
            (
                email,
                account_id
            ),
            fetchone=True
        )

        if existing_email:

            return jsonify({
                "success": False,
                "message": "Email already exists"
            }), 409

        run_query(
            f"""
            UPDATE {table_name}
            SET
                username = %s,
                email = %s,
                full_name = %s,
                phone = %s,
                date_of_birth = %s,
                profile_photo = %s
            WHERE id = %s
            """,
            (
                username,
                email,
                full_name,
                phone or None,
                date_of_birth or None,
                profile_photo or None,
                account_id
            )
        )

        updated_profile = run_query(
            f"""
            SELECT
                id,
                username,
                email,
                full_name,
                phone,
                date_of_birth,
                profile_photo
            FROM {table_name}
            WHERE id = %s
            LIMIT 1
            """,
            (account_id,),
            fetchone=True
        )

        if updated_profile.get("date_of_birth"):

            updated_profile["date_of_birth"] = str(
                updated_profile["date_of_birth"]
            )

        updated_profile["role"] = role

        return jsonify({

            "success": True,

            "message":
                "Profile updated successfully",

            "profile":
                updated_profile

        }), 200

    except Exception as e:

        print("UPDATE PROFILE ERROR:", e)

        return jsonify({

            "success": False,

            "message":
                "Could not update profile",

            "error":
                str(e)

        }), 500

@app.route(
    "/api/profile/change-password",
    methods=["PUT"]
)
@jwt_required()
def change_my_password():

    connection = None
    cursor = None

    try:

        account_id, role = get_current_account()

        data = request.get_json(silent=True) or {}

        current_password = str(
            data.get("current_password", "")
        )

        new_password = str(
            data.get("new_password", "")
        )

        if not current_password:

            return jsonify({
                "success": False,
                "message":
                    "Current password is required"
            }), 400

        if not new_password:

            return jsonify({
                "success": False,
                "message":
                    "New password is required"
            }), 400

        if len(new_password) < 6:

            return jsonify({
                "success": False,
                "message":
                    "New password must contain at least 6 characters"
            }), 400

        table_name = (
            "admins"
            if role == "admin"
            else "users"
        )

        connection = get_connection()

        if connection is None:
            raise Exception("Could not connect to MySQL")

        cursor = connection.cursor(
            dictionary=True
        )

        cursor.execute(
            f"""
            SELECT
                id,
                password
            FROM {table_name}
            WHERE id = %s
            LIMIT 1
            """,
            (account_id,)
        )

        account = cursor.fetchone()

        if not account:

            return jsonify({
                "success": False,
                "message": "User not found"
            }), 404

        password_valid = False

        try:

            password_valid = check_password_hash(
                account["password"],
                current_password
            )

        except Exception:

            password_valid = False

        if not password_valid:

            password_valid = (
                str(account["password"])
                == current_password
            )

        if not password_valid:

            return jsonify({
                "success": False,
                "message":
                    "Current password is incorrect"
            }), 401

        new_password_hash = generate_password_hash(
            new_password
        )

        cursor.execute(
            f"""
            UPDATE {table_name}
            SET password = %s
            WHERE id = %s
            """,
            (
                new_password_hash,
                account_id
            )
        )

        connection.commit()

        return jsonify({

            "success": True,

            "message":
                "Password changed successfully"

        }), 200

    except Exception as e:

        if connection:
            connection.rollback()

        print(
            "CHANGE PASSWORD ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not change password",

            "error":
                str(e)

        }), 500

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()


@app.route("/api/dashboard", methods=["GET"])
@jwt_required()
def dashboard():

    try:
        account_id, role = get_current_account()

        total_students = run_query("SELECT COUNT(*) AS c FROM students", fetchone=True)["c"]
        total_faculty = run_query("SELECT COUNT(*) AS c FROM faculty", fetchone=True)["c"]
        total_departments = run_query("SELECT COUNT(*) AS c FROM departments", fetchone=True)["c"]

        present_today = run_query(
            "SELECT COUNT(*) AS c FROM attendance WHERE date = CURDATE() AND status = 'Present'",
            fetchone=True
        )["c"]

        absent_today = run_query(
            "SELECT COUNT(*) AS c FROM attendance WHERE date = CURDATE() AND status = 'Absent'",
            fetchone=True
        )["c"]

        by_section = run_query(
            "SELECT section, COUNT(*) AS count FROM students GROUP BY section",
            fetch=True
        )

        recent_attendance = run_query(
            """
            SELECT
                a.date,
                CONCAT(s.department, '-', a.section) AS class_section,
                SUM(a.status='Present') AS present,
                SUM(a.status='Absent') AS absent,
                SUM(a.status='Leave') AS leave_count
            FROM attendance a
            INNER JOIN students s ON s.id = a.student_id
            GROUP BY a.date, class_section
            ORDER BY a.date DESC
            LIMIT 5
            """,
            fetch=True
        )

        base = {
            "role": role,
            "total_students": total_students,
            "total_faculty": total_faculty,
            "total_departments": total_departments,
            "present_today": present_today,
            "absent_today": absent_today,
            "by_section": by_section,
            "recent_attendance": recent_attendance,
        }

        if role == "admin":
            return jsonify(base), 200

        # ---- FACULTY VIEW ----
        if role in ("faculty", "faculty_admin"):
            faculty_account = run_query(
                "SELECT linked_faculty_id FROM users WHERE id=%s",
                (account_id,),
                fetchone=True
            )
            faculty_id = faculty_account.get("linked_faculty_id") if faculty_account else None
            faculty_row = run_query(
                "SELECT department FROM faculty WHERE id=%s",
                (faculty_id,),
                fetchone=True
            ) if faculty_id else None
            faculty_department = faculty_row.get("department") if faculty_row else None
            scoped_students = run_query(
                "SELECT COUNT(*) AS c FROM students WHERE department=%s",
                (faculty_department,),
                fetchone=True
            )["c"] if faculty_department else 0
            base["my_classes"] = 1 if faculty_id else 0
            base["my_students"] = scoped_students
            base["todays_classes"] = 0
            base["today_schedule"] = []
            return jsonify(base), 200

        # ---- STUDENT / USER VIEW ----
        linked_student = run_query(
            "SELECT linked_student_id FROM users WHERE id=%s",
            (account_id,),
            fetchone=True
        )
        student_id = linked_student.get("linked_student_id") if linked_student else None
        own_total = run_query(
            "SELECT COUNT(*) AS c FROM attendance WHERE student_id=%s",
            (student_id,),
            fetchone=True
        )["c"] if student_id else 0
        own_present = run_query(
            "SELECT COUNT(*) AS c FROM attendance WHERE student_id=%s AND status='Present'",
            (student_id,),
            fetchone=True
        )["c"] if student_id else 0
        base["my_attendance_total"] = own_total
        base["my_attendance_present"] = own_present
        base["my_students"] = 1 if student_id else 0
        base["todays_classes"] = 0
        return jsonify(base), 200

    except Exception as e:
        print("DASHBOARD ERROR:", e)
        return jsonify({"success": False, "message": "Could not load dashboard", "error": str(e)}), 500


@app.route("/api/announcements", methods=["GET"])
@jwt_required()
def get_announcements():
    try:
        rows = run_query(
            """
            SELECT id, title, category, content, created_at
            FROM announcements
            ORDER BY created_at DESC, id DESC
            """,
            fetch=True
        )
        for row in rows:
            if row.get("created_at"):
                row["created_at"] = str(row["created_at"])
        return jsonify(rows), 200
    except Exception as e:
        print("GET ANNOUNCEMENTS ERROR:", e)
        return jsonify({"success": False, "message": "Could not load announcements", "error": str(e)}), 500


@app.route("/api/announcements", methods=["POST"])
@jwt_required()
def create_announcement():
    denied = admin_required()
    if denied:
        return denied
    try:
        data = request.get_json(silent=True) or {}
        title = str(data.get("title", "")).strip()
        category = str(data.get("category", "General")).strip() or "General"
        content = str(data.get("content", "")).strip()
        if not title or not content:
            return jsonify({"success": False, "message": "Title and announcement details are required"}), 400
        account_id, _ = get_current_account()
        announcement_id = run_query(
            "INSERT INTO announcements (title, category, content, created_by) VALUES (%s, %s, %s, %s)",
            (title, category, content, account_id)
        )
        return jsonify({"success": True, "message": "Announcement published successfully", "id": announcement_id}), 201
    except Exception as e:
        print("CREATE ANNOUNCEMENT ERROR:", e)
        return jsonify({"success": False, "message": "Could not publish announcement", "error": str(e)}), 500


@app.route("/api/announcements/<int:announcement_id>", methods=["DELETE"])
@jwt_required()
def delete_announcement(announcement_id):
    denied = admin_required()
    if denied:
        return denied
    try:
        run_query("DELETE FROM announcements WHERE id=%s", (announcement_id,))
        return jsonify({"success": True, "message": "Announcement deleted successfully"}), 200
    except Exception as e:
        print("DELETE ANNOUNCEMENT ERROR:", e)
        return jsonify({"success": False, "message": "Could not delete announcement", "error": str(e)}), 500


@app.route("/api/message-users", methods=["GET"])
@jwt_required()
def message_users():
    try:
        users = run_query("SELECT id, username, full_name, email, 'user' AS account_type FROM users ORDER BY full_name", fetch=True)
        admins = run_query("SELECT id, username, full_name, email, 'admin' AS account_type FROM admins ORDER BY full_name", fetch=True)
        return jsonify(users + admins), 200
    except Exception as e:
        return jsonify({"success": False, "message": "Could not load recipients", "error": str(e)}), 500


@app.route("/api/messages", methods=["GET"])
@jwt_required()
def get_messages():
    try:
        account_id, role = get_current_account()
        sender_type = "admin" if role == "admin" else "user"
        rows = run_query(
            """
            SELECT id, sender_type, sender_id, recipient_type, recipient_id,
                   subject, body, is_read, created_at
            FROM messages
            WHERE (recipient_type=%s AND recipient_id=%s)
               OR (sender_type=%s AND sender_id=%s)
            ORDER BY created_at DESC
            """,
            (sender_type, account_id, sender_type, account_id), fetch=True
        )
        for row in rows:
            if row.get("created_at"): row["created_at"] = str(row["created_at"])
        return jsonify(rows), 200
    except Exception as e:
        return jsonify({"success": False, "message": "Could not load messages", "error": str(e)}), 500


@app.route("/api/messages", methods=["POST"])
@jwt_required()
def send_message():
    try:
        account_id, role = get_current_account()
        data = request.get_json(silent=True) or {}
        recipient_id = int(data.get("recipient_id"))
        recipient_type = str(data.get("recipient_type", "user"))
        subject = str(data.get("subject", "")).strip()
        body = str(data.get("body", "")).strip()
        if recipient_type not in ("admin", "user") or not subject or not body:
            return jsonify({"success": False, "message": "Recipient, subject and message are required"}), 400
        sender_type = "admin" if role == "admin" else "user"
        run_query(
            "INSERT INTO messages (sender_type, sender_id, recipient_type, recipient_id, subject, body) VALUES (%s,%s,%s,%s,%s,%s)",
            (sender_type, account_id, recipient_type, recipient_id, subject, body)
        )
        return jsonify({"success": True, "message": "Message sent successfully"}), 201
    except Exception as e:
        return jsonify({"success": False, "message": "Could not send message", "error": str(e)}), 500

@app.route(
    "/api/students",
    methods=["GET"]
)
@jwt_required()
def get_students():

    try:

        search = request.args.get(
            "search",
            ""
        ).strip()

        department = request.args.get(
            "department"
        )

        section = request.args.get(
            "section"
        )

        query = """
            SELECT
                id,
                roll_number,
                full_name,
                department,
                section
            FROM students
            WHERE 1=1
        """

        params = []

        if search:

            query += """
                AND (
                    roll_number LIKE %s
                    OR full_name LIKE %s
                )
            """

            value = f"%{search}%"

            params.extend([value, value])

        if department and department != "All":

            query += """
                AND department=%s
            """

            params.append(department)

        if section and section != "All":

            query += """
                AND section=%s
            """

            params.append(section)

        query += """
            ORDER BY id DESC
        """

        rows = run_query(
            query,
            tuple(params),
            fetch=True
        )

        return jsonify(rows), 200

    except Exception as e:

        print("GET STUDENTS ERROR:", e)

        return jsonify({

            "success": False,

            "message":
                "Could not load students",

            "error":
                str(e)

        }), 500

@app.route(
    "/api/students",
    methods=["POST"]
)
@jwt_required()
def create_student():

    denied = student_manager_required()

    if denied:
        return denied

    try:

        data = request.get_json(silent=True) or {}

        roll_number = str(
            data.get("roll_number", "")
        ).strip()

        full_name = str(
            data.get("full_name", "")
        ).strip()

        department = str(
            data.get("department", "")
        ).strip()

        section = str(
            data.get("section", "")
        ).strip()

        if not roll_number:

            return jsonify({

                "success": False,

                "message":
                    "Roll number is required"

            }), 400

        if not full_name:

            return jsonify({

                "success": False,

                "message":
                    "Full name is required"

            }), 400

        existing = run_query(
            """
            SELECT id
            FROM students
            WHERE roll_number=%s
            LIMIT 1
            """,
            (roll_number,),
            fetchone=True
        )

        if existing:

            return jsonify({

                "success": False,

                "message":
                    "Roll number already exists"

            }), 409

        new_id = run_query(
            """
            INSERT INTO students
            (
                roll_number,
                full_name,
                department,
                section
            )
            VALUES
            (%s,%s,%s,%s)
            """,
            (
                roll_number,
                full_name,
                department or None,
                section or None
            )
        )

        return jsonify({

            "success": True,

            "message":
                "Student added successfully",

            "id":
                new_id

        }), 201

    except Exception as e:

        print("CREATE STUDENT ERROR:", e)

        return jsonify({

            "success": False,

            "message":
                "Could not add student",

            "error":
                str(e)

        }), 500
@app.route("/api/students/<int:id>", methods=["GET"])
@jwt_required()
def get_student_profile(id):

    try:

        student = run_query(
            """
            SELECT
                id, roll_number, full_name, department, section,
                gender, date_of_birth, email, phone, address,
                admission_no, status, photo_url
            FROM students
            WHERE id=%s
            LIMIT 1
            """,
            (id,),
            fetchone=True
        )

        if not student:
            return jsonify({"success": False, "message": "Student not found"}), 404

        if student.get("date_of_birth"):
            student["date_of_birth"] = str(student["date_of_birth"])

        return jsonify(student), 200

    except Exception as e:
        print("GET STUDENT PROFILE ERROR:", e)
        return jsonify({"success": False, "message": "Could not load student", "error": str(e)}), 500
@app.route("/api/students/<int:id>", methods=["PUT"])
@jwt_required()
def update_student(id):

    denied = student_manager_required()
    if denied:
        return denied

    try:
        data = request.get_json(silent=True) or {}

        roll_number = str(data.get("roll_number", "")).strip()
        full_name = str(data.get("full_name", "")).strip()
        department = str(data.get("department", "")).strip()
        section = str(data.get("section", "")).strip()
        reason = str(data.get("reason", "")).strip()
        gender = str(data.get("gender", "")).strip()
        date_of_birth = data.get("date_of_birth") or None
        email = str(data.get("email", "")).strip()
        phone = str(data.get("phone", "")).strip()
        address = str(data.get("address", "")).strip()
        admission_no = str(data.get("admission_no", "")).strip()
        status = str(data.get("status", "Active")).strip()

        if not roll_number or not full_name:
            return jsonify({"success": False, "message": "Roll number and full name are required"}), 400

        existing = run_query(
            "SELECT id FROM students WHERE roll_number=%s AND id!=%s",
            (roll_number, id),
            fetchone=True
        )

        if existing:
            return jsonify({"success": False, "message": "Roll number already exists"}), 409

        run_query(
            """
            UPDATE students
            SET roll_number=%s, full_name=%s, department=%s, section=%s,
                gender=%s, date_of_birth=%s, email=%s, phone=%s,
                address=%s, admission_no=%s, status=%s
            WHERE id=%s
            """,
            (
                roll_number, full_name, department or None, section or None,
                gender or None, date_of_birth, email or None, phone or None,
                address or None, admission_no or None, status, id
            )
        )

        return jsonify({"success": True, "message": "Student updated successfully"}), 200

    except Exception as e:
        print("UPDATE STUDENT ERROR:", e)
        return jsonify({"success": False, "message": "Could not update student", "error": str(e)}), 500

@app.route(
    "/api/students/<int:id>",
    methods=["DELETE"]
)
@jwt_required()
def delete_student(id):

    denied = student_manager_required()

    if denied:
        return denied

    try:

        run_query(
            """
            DELETE FROM students
            WHERE id=%s
            """,
            (id,)
        )

        return jsonify({

            "success": True,

            "message":
                "Student deleted successfully"

        }), 200

    except Exception as e:

        print("DELETE STUDENT ERROR:", e)

        return jsonify({

            "success": False,

            "message":
                "Could not delete student",

            "error":
                str(e)

        }), 500


@app.route(
    "/api/faculty",
    methods=["GET"]
)
@jwt_required()
def get_faculty():

    try:

        search = request.args.get(
            "search",
            ""
        ).strip()

        query = """
            SELECT
                id,
                faculty_id,
                full_name,
                department,
                email,
                phone,
                salary,
                created_at
            FROM faculty
        """

        params = []

        if search:

            query += """
                WHERE
                    faculty_id LIKE %s
                    OR full_name LIKE %s
                    OR department LIKE %s
                    OR email LIKE %s
            """

            value = f"%{search}%"

            params = [
                value,
                value,
                value,
                value
            ]

        query += """
            ORDER BY id DESC
        """

        rows = run_query(
            query,
            tuple(params),
            fetch=True
        )

        if not is_admin():

            for row in rows:
                row.pop(
                    "salary",
                    None
                )

        return jsonify(
            rows
        ), 200

    except Exception as e:

        print(
            "GET FACULTY ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not load faculty",

            "error":
                str(e)

        }), 500

@app.route(
    "/api/faculty",
    methods=["POST"]
)
@jwt_required()
def create_faculty():

    denied = admin_required()

    if denied:
        return denied

    try:

        data = request.get_json(
            silent=True
        ) or {}

        faculty_id = data.get(
            "faculty_id"
        )

        full_name = data.get(
            "full_name"
        )

        department = data.get(
            "department"
        )

        email = data.get(
            "email"
        )

        phone = data.get(
            "phone"
        )

        salary = data.get(
            "salary"
        )

        username = str(data.get("username", "")).strip()
        password = str(data.get("password", ""))
        account_role = str(data.get("role", "faculty")).strip().lower()

        if not faculty_id:

            return jsonify({

                "success": False,

                "message":
                    "Faculty ID is required"

            }), 400

        if not full_name:

            return jsonify({

                "success": False,

                "message":
                    "Full name is required"

            }), 400

        if not username or not password:
            return jsonify({
                "success": False,
                "message": "Faculty username and password are required"
            }), 400

        if len(password) < 4:
            return jsonify({
                "success": False,
                "message": "Password must be at least 4 characters"
            }), 400

        if account_role not in ("faculty", "faculty_admin"):
            account_role = "faculty"

        existing = run_query(
            """
            SELECT id
            FROM faculty
            WHERE faculty_id=%s
            """,
            (faculty_id,),
            fetchone=True
        )

        if existing:

            return jsonify({

                "success": False,

                "message":
                    "Faculty ID already exists"

            }), 409

        existing_username = run_query(
            "SELECT id FROM users WHERE username=%s LIMIT 1",
            (username,),
            fetchone=True
        )

        if existing_username:
            return jsonify({
                "success": False,
                "message": "Username already exists"
            }), 409

        account_email = str(email or "").strip()
        if not account_email:
            account_email = f"{username}@sms.local"

        existing_email = run_query(
            "SELECT id FROM users WHERE email=%s LIMIT 1",
            (account_email,),
            fetchone=True
        )

        if existing_email:
            return jsonify({
                "success": False,
                "message": "That email is already in use by a login account"
            }), 409

        new_id = run_query(
            """
            INSERT INTO faculty
            (
                faculty_id,
                full_name,
                department,
                email,
                phone,
                salary
            )
            VALUES
            (%s,%s,%s,%s,%s,%s)
            """,
            (
                faculty_id,
                full_name,
                department,
                email,
                phone,
                salary or 0
            )
        )

        try:
            run_query(
                """
                INSERT INTO users
                (
                    username,
                    password,
                    full_name,
                    email,
                    phone,
                    department,
                    role,
                    linked_faculty_id
                )
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
                """,
                (
                    username,
                    generate_password_hash(password),
                    full_name,
                    account_email,
                    phone or "",
                    department or "",
                    account_role,
                    new_id
                )
            )
        except Exception:
            run_query(
                "DELETE FROM faculty WHERE id=%s",
                (new_id,)
            )
            raise

        return jsonify({

            "success": True,

            "message":
                "Faculty added successfully",

            "id":
                new_id

        }), 201

    except Exception as e:

        print(
            "CREATE FACULTY ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not add faculty",

            "error":
                str(e)

        }), 500

@app.route(
    "/api/faculty/<int:id>",
    methods=["PUT"]
)
@jwt_required()
def update_faculty(id):

    denied = admin_required()

    if denied:
        return denied

    try:

        data = request.get_json(
            silent=True
        ) or {}

        faculty_id = str(
            data.get(
                "faculty_id",
                ""
            )
        ).strip()

        full_name = str(
            data.get(
                "full_name",
                ""
            )
        ).strip()

        department = str(
            data.get(
                "department",
                ""
            )
        ).strip()

        email = str(
            data.get(
                "email",
                ""
            )
        ).strip()

        phone = str(
            data.get(
                "phone",
                ""
            )
        ).strip()

        salary = data.get(
            "salary"
        )

        if not faculty_id or not full_name:

            return jsonify({

                "success": False,

                "message":
                    "Faculty ID and full name are required"

            }), 400

        existing = run_query(
            """
            SELECT id
            FROM faculty
            WHERE faculty_id=%s
            AND id!=%s
            """,
            (
                faculty_id,
                id
            ),
            fetchone=True
        )

        if existing:

            return jsonify({

                "success": False,

                "message":
                    "Faculty ID already exists"

            }), 409

        run_query(
            """
            UPDATE faculty
            SET
                faculty_id=%s,
                full_name=%s,
                department=%s,
                email=%s,
                phone=%s,
                salary=%s
            WHERE id=%s
            """,
            (
                faculty_id,
                full_name,
                department or None,
                email or None,
                phone or None,
                salary,
                id
            )
        )

        return jsonify({

            "success": True,

            "message":
                "Faculty updated successfully"

        }), 200

    except Exception as e:

        print(
            "UPDATE FACULTY ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not update faculty",

            "error":
                str(e)

        }), 500

@app.route(
    "/api/faculty/<int:id>",
    methods=["DELETE"]
)
@jwt_required()
def delete_faculty(id):

    denied = admin_required()

    if denied:
        return denied

    try:

        run_query(
            """
            DELETE FROM faculty
            WHERE id=%s
            """,
            (id,)
        )

        return jsonify({

            "success": True,

            "message":
                "Faculty deleted successfully"

        }), 200

    except Exception as e:

        print(
            "DELETE FACULTY ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not delete faculty",

            "error":
                str(e)

        }), 500


@app.route("/api/faculty/<int:id>/schedule", methods=["POST"])
@jwt_required()
def upload_faculty_schedule(id):

    denied = admin_required()
    if denied:
        return denied

    if "file" not in request.files:
        return jsonify({"success": False, "message": "No file uploaded"}), 400

    file = request.files["file"]

    if file.filename == "":
        return jsonify({"success": False, "message": "No file selected"}), 400

    if not file.filename.lower().endswith(".pdf"):
        return jsonify({"success": False, "message": "Only PDF schedules are supported"}), 400

    filename = secure_filename(f"faculty_{id}_schedule.pdf")
    filepath = os.path.join(SCHEDULE_UPLOAD_DIR, filename)
    file.save(filepath)

    run_query("UPDATE faculty SET schedule_pdf=%s WHERE id=%s", (filename, id))

    return jsonify({"success": True, "message": "Schedule uploaded successfully"}), 200


@app.route("/api/faculty/<int:id>/schedule", methods=["GET"])
@jwt_required()
def download_faculty_schedule(id):

    from flask import send_from_directory

    faculty = run_query(
        "SELECT schedule_pdf FROM faculty WHERE id=%s",
        (id,),
        fetchone=True
    )

    if not faculty or not faculty.get("schedule_pdf"):
        return jsonify({"success": False, "message": "No schedule uploaded yet"}), 404

    return send_from_directory(SCHEDULE_UPLOAD_DIR, faculty["schedule_pdf"])

@app.route(
    "/api/departments",
    methods=["GET"]
)
@jwt_required()
def get_departments():

    try:

        departments = run_query(
            """
            SELECT *
            FROM departments
            ORDER BY id
            """,
            fetch=True
        )

        return jsonify(
            departments
        ), 200

    except Exception as e:

        print(
            "GET DEPARTMENTS ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not load departments",

            "error":
                str(e)

        }), 500


@app.route(
    "/api/departments",
    methods=["POST"]
)
@jwt_required()
def create_department():

    denied = admin_required()

    if denied:
        return denied

    try:

        data = request.get_json(
            silent=True
        ) or {}

        dept_code = str(
            data.get(
                "dept_code",
                ""
            )
        ).strip()

        dept_name = str(
            data.get(
                "dept_name",
                ""
            )
        ).strip()

        if not dept_code or not dept_name:

            return jsonify({

                "success": False,

                "message":
                    "Department code and name are required"

            }), 400

        existing = run_query(
            """
            SELECT id
            FROM departments
            WHERE dept_code=%s
            LIMIT 1
            """,
            (dept_code,),
            fetchone=True
        )

        if existing:

            return jsonify({

                "success": False,

                "message":
                    "Department code already exists"

            }), 409

        new_id = run_query(
            """
            INSERT INTO departments
            (
                dept_code,
                dept_name
            )
            VALUES
            (%s,%s)
            """,
            (
                dept_code,
                dept_name
            )
        )

        return jsonify({

            "success": True,

            "message":
                "Department added successfully",

            "id":
                new_id

        }), 201

    except Exception as e:

        print(
            "CREATE DEPARTMENT ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not add department",

            "error":
                str(e)

        }), 500

@app.route(
    "/api/departments/<int:id>",
    methods=["DELETE"]
)
@jwt_required()
def delete_department(id):

    denied = admin_required()

    if denied:
        return denied

    try:

        run_query(
            """
            DELETE FROM departments
            WHERE id=%s
            """,
            (id,)
        )

        return jsonify({

            "success": True,

            "message":
                "Department deleted successfully"

        }), 200

    except Exception as e:

        print(
            "DELETE DEPARTMENT ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not delete department",

            "error":
                str(e)

        }), 500


@app.route(
    "/api/attendance",
    methods=["GET"]
)
@jwt_required()
def get_attendance():

    try:

        date = request.args.get(
            "date"
        )

        department = request.args.get(
            "department"
        )

        section = request.args.get(
            "section"
        )

        query = """
            SELECT
                a.id,
                a.student_id,
                a.roll_number,
                a.date,
                a.section,
                a.status,
                a.edit_count,
                s.full_name,
                s.department
            FROM attendance a
            INNER JOIN students s
                ON s.id = a.student_id
            WHERE 1=1
        """

        params = []

        if date:

            query += """
                AND a.date=%s
            """

            params.append(
                date
            )

        if department and department != "All":

            query += """
                AND s.department=%s
            """

            params.append(
                department
            )

        if section and section != "All":

            query += """
                AND a.section=%s
            """

            params.append(
                section
            )

        query += """
            ORDER BY a.id DESC
        """

        rows = run_query(
            query,
            tuple(params),
            fetch=True
        )

        return jsonify(
            rows
        ), 200

    except Exception as e:

        print(
            "GET ATTENDANCE ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not load attendance",

            "error":
                str(e)

        }), 500


def get_attendance_group(
    records,
    department=None,
    section=None
):

    try:

        department = (
            str(department).strip()
            if department
            else ""
        )

        section = (
            str(section).strip()
            if section
            else ""
        )

        student_ids = []

        for record in records:

            student_id = record.get(
                "student_id"
            )

            if student_id is not None:

                try:

                    student_ids.append(
                        int(student_id)
                    )

                except Exception:

                    return (
                        None,
                        None,
                        f"Invalid student ID: {student_id}"
                    )

        student_ids = list(
            set(student_ids)
        )

        if not student_ids:

            return (
                None,
                None,
                "Student records are required to determine "
                "department and section."
            )

        if department and section:

            return (
                department,
                section,
                None
            )

        placeholders = ",".join(
            ["%s"] * len(student_ids)
        )

        students = run_query(
            f"""
            SELECT
                id,
                department,
                section
            FROM students
            WHERE id IN ({placeholders})
            """,
            tuple(student_ids),
            fetch=True
        )

        if not students:

            return (
                None,
                None,
                "Students could not be found."
            )

        departments = set()
        sections = set()

        for student in students:

            if student.get("department"):

                departments.add(
                    str(
                        student["department"]
                    ).strip()
                )

            if student.get("section"):

                sections.add(
                    str(
                        student["section"]
                    ).strip()
                )

        if not department:

            if len(departments) == 1:

                department = next(
                    iter(departments)
                )

            elif len(departments) > 1:

                return (
                    None,
                    None,
                    "Students from different departments "
                    "cannot be processed together."
                )

        if not section:

            if len(sections) == 1:

                section = next(
                    iter(sections)
                )

            elif len(sections) > 1:

                return (
                    None,
                    None,
                    "Students from different sections "
                    "cannot be processed together."
                )

        if not department:

            return (
                None,
                None,
                "Department could not be determined "
                "from the selected students."
            )

        if not section:

            return (
                None,
                None,
                "Section could not be determined "
                "from the selected students."
            )

        return (
            department,
            section,
            None
        )

    except Exception as e:

        print(
            "GET ATTENDANCE GROUP ERROR:",
            e
        )

        return (
            None,
            None,
            str(e)
        )


@app.route(
    "/api/attendance",
    methods=["POST"]
)
@jwt_required()
def mark_attendance():

    try:

        account_id, role = get_current_account()
        if role not in ("admin", "faculty", "faculty_admin"):
            return jsonify({"success": False, "message": "Only administrators and faculty can mark attendance"}), 403

        data = request.get_json(
            silent=True
        ) or {}

        date = data.get(
            "date"
        )

        department = data.get(
            "department"
        )

        section = data.get(
            "section"
        )

        records = data.get(
            "records",
            []
        )

        permission_request_id = data.get(
            "permission_request_id"
        )

        if not date:

            return jsonify({

                "success": False,

                "message":
                    "Date is required"

            }), 400

        if not records:

            return jsonify({

                "success": False,

                "message":
                    "Attendance records are required"

            }), 400

        if not isinstance(records, list):

            return jsonify({

                "success": False,

                "message":
                    "Attendance records must be an array"

            }), 400

        department, section, group_error = (
            get_attendance_group(
                records,
                department,
                section
            )
        )

        if group_error:

            return jsonify({

                "success": False,

                "message":
                    group_error

            }), 400

        if role != "admin" and not permission_request_id:
            try:
                requested_date = datetime.strptime(str(date), "%Y-%m-%d").date()
            except ValueError:
                return jsonify({
                    "success": False,
                    "message": "Invalid attendance date"
                }), 400

            if requested_date < datetime.now().date():
                existing_request = run_query(
                    """
                    SELECT id
                    FROM attendance_permission_requests
                    WHERE requested_by=%s
                    AND request_type='MARK'
                    AND attendance_date=%s
                    AND department=%s
                    AND section=%s
                    AND status='PENDING'
                    LIMIT 1
                    """,
                    (account_id, date, department, section),
                    fetchone=True
                )

                request_id = existing_request["id"] if existing_request else run_query(
                    """
                    INSERT INTO attendance_permission_requests
                    (requested_by, requested_role, request_type, attendance_date,
                     department, section, reason)
                    VALUES (%s, %s, 'MARK', %s, %s, %s, %s)
                    """,
                    (
                        account_id,
                        role,
                        date,
                        department,
                        section,
                        f"Request to mark attendance for {department} Section {section}."
                    )
                )

                return jsonify({
                    "success": False,
                    "permission_required": True,
                    "request_id": request_id,
                    "message": "Admin permission is required to mark attendance for a previous date. Request sent."
                }), 409

        for record in records:

            if record.get("status") not in [
                "Present",
                "Absent",
                "Leave"
            ]:

                return jsonify({

                    "success": False,

                    "message":
                        "Please mark attendance for all students "
                        "before submitting."

                }), 400

        existing = run_query(
            """
            SELECT COUNT(*) AS total
            FROM attendance a
            INNER JOIN students s
                ON s.id = a.student_id
            WHERE a.date=%s
            AND a.section=%s
            AND s.department=%s
            """,
            (
                date,
                section,
                department
            ),
            fetchone=True
        )

        attendance_exists = (
            int(
                existing["total"] or 0
            ) > 0
        )


        if attendance_exists and role != "admin" and not permission_request_id:

            existing_request = run_query(
                """
                SELECT id
                FROM attendance_permission_requests
                WHERE requested_by=%s
                AND request_type IN ('RESUBMIT', 'MARK')
                AND attendance_date=%s
                AND department=%s
                AND section=%s
                AND status='PENDING'
                LIMIT 1
                """,
                (
                    account_id,
                    date,
                    department,
                    section
                ),
                fetchone=True
            )

            if existing_request:

                return jsonify({

                    "success": False,

                    "already_submitted":
                        True,

                    "permission_required":
                        True,

                    "request_id":
                        existing_request["id"],

                    "message":
                        f"Attendance already submitted for "
                        f"{department} - Section {section}. "
                        f"Admin permission is required."

                }), 409

            request_id = run_query(
                """
                INSERT INTO
                    attendance_permission_requests
                (
                    requested_by,
                    requested_role,
                    request_type,
                    attendance_date,
                    department,
                    section,
                    reason
                )
                VALUES
                (
                    %s,
                    %s,
                    'RESUBMIT',
                    %s,
                    %s,
                    %s,
                    %s
                )
                """,
                (
                    account_id,
                    role,
                    date,
                    department,
                    section,
                    (
                        "Request to resubmit attendance for "
                        f"{department} Section {section}."
                    )
                )
            )

            return jsonify({

                "success": False,

                "already_submitted":
                    True,

                "permission_required":
                    True,

                "request_id":
                    request_id,

                "message":
                    f"Attendance already submitted for "
                    f"{department} - Section {section}. "
                    f"Admin permission is required. "
                    f"Permission request sent."

            }), 409


        if permission_request_id:

            try:

                permission_request_id = int(
                    permission_request_id
                )

            except Exception:

                return jsonify({

                    "success": False,

                    "message":
                        "Invalid permission request ID."

                }), 400

            permission = run_query(
                """
                SELECT
                    id,
                    requested_by,
                    status
                FROM attendance_permission_requests
                WHERE id=%s
                AND request_type IN ('RESUBMIT', 'MARK')
                AND attendance_date=%s
                AND department=%s
                AND section=%s
                LIMIT 1
                """,
                (
                    permission_request_id,
                    date,
                    department,
                    section
                ),
                fetchone=True
            )

            if not permission:

                return jsonify({

                    "success": False,

                    "message":
                        "Permission request not found."

                }), 403

            if int(
                permission["requested_by"]
            ) != int(account_id):

                return jsonify({

                    "success": False,

                    "message":
                        "Permission request does not belong to you."

                }), 403

            if permission["status"] != "APPROVED":

                return jsonify({

                    "success": False,

                    "permission_pending":
                        permission["status"] == "PENDING",

                    "message":
                        (
                            "Admin permission has not been "
                            "approved yet."
                            if permission["status"] == "PENDING"
                            else
                            "This permission request has "
                            "already been used or rejected."
                        )

                }), 403
        for record in records:

            student_id = record.get(
                "student_id"
            )

            roll_number = record.get(
                "roll_number"
            )

            status = record.get(
                "status"
            )

            student = run_query(
                """
                SELECT id
                FROM students
                WHERE id=%s
                AND department=%s
                AND section=%s
                LIMIT 1
                """,
                (
                    student_id,
                    department,
                    section
                ),
                fetchone=True
            )

            if not student:

                return jsonify({

                    "success": False,

                    "message":
                        f"Student {student_id} does not belong "
                        f"to {department} Section {section}."

                }), 400

            run_query(
                """
                INSERT INTO attendance
                (
                    student_id,
                    roll_number,
                    date,
                    section,
                    status,
                    edit_count
                )
                VALUES
                (
                    %s,
                    %s,
                    %s,
                    %s,
                    %s,
                    0
                )
                ON DUPLICATE KEY UPDATE
                    status=VALUES(status),
                    section=VALUES(section)
                """,
                (
                    student_id,
                    roll_number,
                    date,
                    section,
                    status
                )
            )

        # ----------------------------------------------------
        # MARK RESUBMIT PERMISSION AS USED
        # ----------------------------------------------------

        if permission_request_id:

            run_query(
                """
                UPDATE attendance_permission_requests
                SET
                    status='USED',
                    approved_at=NOW()
                WHERE id=%s
                AND status='APPROVED'
                """,
                (
                    permission_request_id
                )
            )

        return jsonify({

            "success": True,

            "message":
                f"Attendance submitted successfully for "
                f"{department} - Section {section}.",

            "department":
                department,

            "section":
                section,

            "date":
                date

        }), 200

    except Exception as e:

        print(
            "MARK ATTENDANCE ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not save attendance",

            "error":
                str(e)

        }), 500

@app.route(
    "/api/attendance/update",
    methods=["PUT", "OPTIONS"]
)
@jwt_required(optional=True)
def update_attendance():

    if request.method == "OPTIONS":

        return "", 204

    connection = None
    cursor = None

    try:


        if not get_jwt_identity():

            return jsonify({

                "success": False,

                "message":
                    "Authentication required"

            }), 401

        account_id, role = get_current_account()

        if role not in ("admin", "faculty", "faculty_admin"):
            return jsonify({"success": False, "message": "Only administrators and faculty can edit attendance"}), 403


        data = request.get_json(
            silent=True
        )

        if data is None:

            return jsonify({

                "success": False,

                "message":
                    "Invalid or missing JSON request body"

            }), 400

        date = data.get(
            "date"
        )

        department = data.get(
            "department"
        )

        section = data.get(
            "section"
        )

        records = data.get(
            "records",
            []
        )

        permission_request_id = data.get(
            "permission_request_id"
        )

        if not date:

            return jsonify({

                "success": False,

                "message":
                    "Date is required."

            }), 400

        if (
            not isinstance(records, list)
            or not records
        ):

            return jsonify({

                "success": False,

                "message":
                    "Attendance records are required."

            }), 400


        department, section, group_error = (
            get_attendance_group(
                records,
                department,
                section
            )
        )

        if group_error:

            return jsonify({

                "success": False,

                "message":
                    group_error

            }), 400

        print("======================================")
        print("UPDATE ATTENDANCE REQUEST")
        print("account_id =", account_id)
        print("role =", role)
        print("date =", date)
        print("department =", department)
        print("section =", section)
        print("records =", len(records))
        print(
            "permission_request_id =",
            permission_request_id
        )
        print("======================================")

        validated_records = []

        for record in records:

            student_id = record.get(
                "student_id"
            )

            status = record.get(
                "status"
            )

            if student_id is None:

                return jsonify({

                    "success": False,

                    "message":
                        "Student ID is required."

                }), 400

            try:

                student_id = int(
                    student_id
                )

            except Exception:

                return jsonify({

                    "success": False,

                    "message":
                        f"Invalid student ID: {student_id}"

                }), 400

            if status not in [
                "Present",
                "Absent",
                "Leave"
            ]:

                return jsonify({

                    "success": False,

                    "message":
                        f"Invalid attendance status for "
                        f"student {student_id}."

                }), 400

            validated_records.append({

                "student_id":
                    student_id,

                "status":
                    status

            })


        student_ids = [
            item["student_id"]
            for item in validated_records
        ]

        placeholders = ",".join(
            ["%s"] * len(student_ids)
        )

        student_params = (
            tuple(student_ids)
            + (
                department,
                section
            )
        )

        valid_students = run_query(
            f"""
            SELECT id
            FROM students
            WHERE id IN ({placeholders})
            AND department=%s
            AND section=%s
            """,
            student_params,
            fetch=True
        )

        valid_student_ids = {
            int(row["id"])
            for row in valid_students
        }

        for item in validated_records:

            if (
                item["student_id"]
                not in valid_student_ids
            ):

                return jsonify({

                    "success": False,

                    "message":
                        f"Student {item['student_id']} does not "
                        f"belong to {department} Section {section}."

                }), 400

        info = run_query(
            """
            SELECT
                COUNT(*) AS total,
                COALESCE(
                    MAX(a.edit_count),
                    0
                ) AS edit_count
            FROM attendance a
            INNER JOIN students s
                ON s.id = a.student_id
            WHERE a.date=%s
            AND a.section=%s
            AND s.department=%s
            """,
            (
                date,
                section,
                department
            ),
            fetchone=True
        )

        total = int(
            info["total"] or 0
        )

        edit_count = int(
            info["edit_count"] or 0
        )

        print(
            "CURRENT ATTENDANCE:",
            "total =",
            total,
            "edit_count =",
            edit_count
        )

        if total == 0:

            return jsonify({

                "success": False,

                "message":
                    "Attendance not found for this department, "
                    "section and date."

            }), 404

        permission = None


        if role == "admin" and not permission_request_id:
            print("ADMIN EDIT: ALLOWED")
        elif not permission_request_id:

            print("NON-ADMIN EDIT: ADMIN APPROVAL REQUIRED.")

            existing_request = run_query(
                    """
                    SELECT
                        id
                    FROM attendance_permission_requests
                    WHERE requested_by=%s
                    AND request_type='EDIT'
                    AND attendance_date=%s
                    AND department=%s
                    AND section=%s
                    AND status='PENDING'
                    LIMIT 1
                    """,
                    (
                        account_id,
                        date,
                        department,
                        section
                    ),
                    fetchone=True
                )

            if existing_request:

                    return jsonify({

                        "success": False,

                        "permission_required":
                            True,

                        "request_id":
                            existing_request["id"],

                        "message":
                            f"Attendance for {department} - "
                            f"Section {section} has already been "
                            f"edited once. Admin permission is "
                            f"required. Your request is already "
                            f"pending."

                    }), 409

            request_id = run_query(
                    """
                    INSERT INTO
                        attendance_permission_requests
                    (
                        requested_by,
                        requested_role,
                        request_type,
                        attendance_date,
                        department,
                        section,
                        reason
                    )
                    VALUES
                    (
                        %s,
                        %s,
                        'EDIT',
                        %s,
                        %s,
                        %s,
                        %s
                    )
                    """,
                    (
                        account_id,
                        role,
                        date,
                        department,
                        section,
                        (
                            "Request to edit attendance again "
                            f"for {department} Section {section}."
                        )
                    )
                )

            return jsonify({

                    "success": False,

                    "permission_required":
                        True,

                    "request_id":
                        request_id,

                    "message":
                        f"Attendance for {department} - "
                        f"Section {section} can only be edited "
                        f"after admin approval. Permission request sent."

                }), 409

        # ----------------------------------------------------
        # PERMISSION ID PROVIDED
        # ----------------------------------------------------

        else:

            try:

                permission_request_id = int(
                    permission_request_id
                )

            except Exception:

                return jsonify({

                    "success": False,

                    "message":
                        "Invalid permission request ID."

                }), 400

            permission = run_query(
                """
                SELECT
                    id,
                    requested_by,
                    status,
                    request_type,
                    attendance_date,
                    department,
                    section
                FROM attendance_permission_requests
                WHERE id=%s
                AND request_type='EDIT'
                AND attendance_date=%s
                AND department=%s
                AND section=%s
                LIMIT 1
                """,
                (
                    permission_request_id,
                    date,
                    department,
                    section
                ),
                fetchone=True
            )

            if not permission:

                return jsonify({

                    "success": False,

                    "message":
                        "Permission request not found."

                }), 403

            if int(
                permission["requested_by"]
            ) != int(account_id):

                return jsonify({

                    "success": False,

                    "message":
                        "Permission request does not belong to you."

                }), 403

            if permission["status"] == "PENDING":

                return jsonify({

                    "success": False,

                    "permission_pending":
                        True,

                    "message":
                        "Admin permission has not been approved yet."

                }), 403

            if permission["status"] == "USED":

                return jsonify({

                    "success": False,

                    "message":
                        "This permission request has already "
                        "been used. A new admin permission is "
                        "required for another update."

                }), 403

            if permission["status"] == "REJECTED":

                return jsonify({

                    "success": False,

                    "message":
                        "This permission request was rejected "
                        "by the admin."

                }), 403

            if permission["status"] != "APPROVED":

                return jsonify({

                    "success": False,

                    "message":
                        "Invalid permission request status."

                }), 403

            print(
                "APPROVED PERMISSION FOUND:",
                permission_request_id
            )

        connection = get_connection()

        if connection is None:

            raise Exception(
                "Could not connect to MySQL"
            )

        cursor = connection.cursor(
            dictionary=True
        )


        cursor.execute(
            """
            SELECT
                COALESCE(
                    MAX(a.edit_count),
                    0
                ) AS edit_count
            FROM attendance a
            INNER JOIN students s
                ON s.id = a.student_id
            WHERE a.date=%s
            AND a.section=%s
            AND s.department=%s
            """,
            (
                date,
                section,
                department
            )
        )

        current_info = cursor.fetchone()

        current_edit_count = int(
            current_info["edit_count"] or 0
        )

        print(
            "TRANSACTION EDIT COUNT:",
            current_edit_count
        )

        if permission_request_id is None:

            if current_edit_count != 0:

                connection.rollback()

                return jsonify({

                    "success": False,

                    "permission_required":
                        True,

                    "message":
                        "Attendance has already been edited "
                        "once. Admin permission is required "
                        "for another update."

                }), 409


        else:

            if current_edit_count < 1:

                connection.rollback()

                return jsonify({

                    "success": False,

                    "message":
                        "This permission request is not required "
                        "yet. The first edit is allowed directly."

                }), 409

        updated_rows = 0

        for record in validated_records:

            cursor.execute(
                """
                UPDATE attendance a
                INNER JOIN students s
                    ON s.id = a.student_id
                SET
                    a.status=%s
                WHERE a.student_id=%s
                AND a.date=%s
                AND a.section=%s
                AND s.department=%s
                """,
                (
                    record["status"],
                    record["student_id"],
                    date,
                    section,
                    department
                )
            )

            updated_rows += cursor.rowcount

            print(
                "Updated student:",
                record["student_id"],
                "rows:",
                cursor.rowcount
            )

        # ----------------------------------------------------
        # MAKE SURE SOMETHING WAS UPDATED
        # ----------------------------------------------------

        if updated_rows == 0:

            connection.rollback()

            return jsonify({

                "success": False,

                "message":
                    "No attendance records were updated."

            }), 400

        new_edit_count = (
            current_edit_count + 1
        )

        cursor.execute(
            """
            UPDATE attendance a
            INNER JOIN students s
                ON s.id = a.student_id
            SET
                a.edit_count=%s
            WHERE a.date=%s
            AND a.section=%s
            AND s.department=%s
            """,
            (
                new_edit_count,
                date,
                section,
                department
            )
        )

        print(
            "Attendance edit count changed:",
            current_edit_count,
            "->",
            new_edit_count
        )

        if permission_request_id:

            cursor.execute(
                """
                UPDATE attendance_permission_requests
                SET
                    status='USED',
                    approved_at=NOW()
                WHERE id=%s
                AND requested_by=%s
                AND request_type='EDIT'
                AND status='APPROVED'
                """,
                (
                    permission_request_id,
                    account_id
                )
            )

            if cursor.rowcount != 1:

                connection.rollback()

                return jsonify({

                    "success": False,

                    "message":
                        "Permission request could not be consumed. "
                        "Please request admin permission again."

                }), 403

        # ----------------------------------------------------
        # COMMIT
        # ----------------------------------------------------

        connection.commit()

        print(
            "======================================"
        )

        print(
            "ATTENDANCE UPDATE SUCCESS"
        )

        print(
            "edit_count =",
            new_edit_count
        )

        print(
            "permission_used =",
            bool(permission_request_id)
        )

        print(
            "======================================"
        )

        return jsonify({

            "success": True,

            "message":
                f"Attendance updated successfully for "
                f"{department} - Section {section}.",

            "department":
                department,

            "section":
                section,

            "date":
                date,

            "edit_count":
                new_edit_count,

            "permission_used":
                bool(permission_request_id)

        }), 200

    except Exception as e:

        if connection:

            try:
                connection.rollback()
            except Exception:
                pass

        print(
            "======================================"
        )

        print(
            "UPDATE ATTENDANCE ERROR"
        )

        print(
            type(e).__name__
        )

        print(
            str(e)
        )

        print(
            "======================================"
        )

        return jsonify({

            "success": False,

            "message":
                "Could not update attendance",

            "error":
                str(e)

        }), 500

    finally:

        if cursor:

            try:
                cursor.close()
            except Exception:
                pass

        if connection:

            try:
                connection.close()
            except Exception:
                pass

@app.route(
    "/api/attendance/status",
    methods=["GET"]
)
@jwt_required()
def attendance_status():

    try:

        date = request.args.get(
            "date"
        )

        department = request.args.get(
            "department"
        )

        section = request.args.get(
            "section"
        )

        if not date:

            return jsonify({

                "success": False,

                "message":
                    "Date is required."

            }), 400

        if not department or not section:

            return jsonify({

                "success": True,

                "submitted":
                    False,

                "attendance_count":
                    0,

                "student_count":
                    0,

                "edit_count":
                    0,

                "can_edit":
                    False,

                "permission_required":
                    False

            }), 200

        result = run_query(
            """
            SELECT

                (
                    SELECT COUNT(*)
                    FROM attendance a
                    INNER JOIN students s
                        ON s.id = a.student_id
                    WHERE a.date=%s
                    AND a.section=%s
                    AND s.department=%s
                ) AS attendance_count,

                (
                    SELECT COUNT(*)
                    FROM students s2
                    WHERE s2.department=%s
                    AND s2.section=%s
                ) AS student_count,

                COALESCE(
                    (
                        SELECT MAX(a2.edit_count)
                        FROM attendance a2
                        INNER JOIN students s3
                            ON s3.id = a2.student_id
                        WHERE a2.date=%s
                        AND a2.section=%s
                        AND s3.department=%s
                    ),
                    0
                ) AS edit_count
            """,
            (
                date,
                section,
                department,

                department,
                section,

                date,
                section,
                department
            ),
            fetchone=True
        )

        attendance_count = int(
            result["attendance_count"] or 0
        )

        student_count = int(
            result["student_count"] or 0
        )

        edit_count = int(
            result["edit_count"] or 0
        )

        submitted = (
            student_count > 0
            and attendance_count >= student_count
        )

        can_edit = (
            submitted
            and edit_count == 0
        )

        permission_required = (
            submitted
            and edit_count >= 1
        )

        return jsonify({

            "success":
                True,

            "submitted":
                submitted,

            "attendance_count":
                attendance_count,

            "student_count":
                student_count,

            "edit_count":
                edit_count,

            "can_edit":
                can_edit,

            "permission_required":
                permission_required

        }), 200

    except Exception as e:

        print(
            "ATTENDANCE STATUS ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not check attendance status",

            "error":
                str(e)

        }), 500

@app.route(
    "/api/attendance/permission-requests",
    methods=["POST"]
)
@jwt_required()
def create_attendance_permission_request():

    try:
        account_id, role = get_current_account()

        if role not in ("faculty", "faculty_admin"):
            return jsonify({
                "success": False,
                "message": "Only faculty can request previous-date attendance permission"
            }), 403

        data = request.get_json(silent=True) or {}
        attendance_date = str(data.get("date", "")).strip()
        department = str(data.get("department", "")).strip()
        section = str(data.get("section", "")).strip()
        reason = str(data.get("reason", "")).strip()

        if not attendance_date or not department or not section or section == "All":
            return jsonify({
                "success": False,
                "message": "Select one department and section before requesting permission"
            }), 400

        if not reason:
            return jsonify({
                "success": False,
                "message": "A reason is required for the attendance permission request"
            }), 400

        try:
            requested_date = datetime.strptime(attendance_date, "%Y-%m-%d").date()
        except ValueError:
            return jsonify({
                "success": False,
                "message": "Invalid attendance date"
            }), 400

        if requested_date >= datetime.now().date():
            return jsonify({
                "success": False,
                "message": "Permission is only required for previous dates"
            }), 400

        existing = run_query(
            """
            SELECT id, status
            FROM attendance_permission_requests
            WHERE requested_by=%s
            AND request_type='MARK'
            AND attendance_date=%s
            AND department=%s
            AND section=%s
            ORDER BY id DESC
            LIMIT 1
            """,
            (account_id, attendance_date, department, section),
            fetchone=True
        )

        if existing and existing["status"] in ("PENDING", "APPROVED"):
            return jsonify({
                "success": True,
                "request_id": existing["id"],
                "status": existing["status"],
                "message": (
                    "Permission already approved"
                    if existing["status"] == "APPROVED"
                    else "Permission request is already pending"
                )
            }), 200

        request_id = run_query(
            """
            INSERT INTO attendance_permission_requests
            (requested_by, requested_role, request_type, attendance_date,
             department, section, reason)
            VALUES (%s, %s, 'MARK', %s, %s, %s, %s)
            """,
            (
                account_id,
                role,
                attendance_date,
                department,
                section,
                reason
            )
        )

        try:
            admin_account = run_query(
                "SELECT id FROM admins ORDER BY id LIMIT 1",
                fetchone=True
            )
            if admin_account:
                run_query(
                    """
                    INSERT INTO messages
                    (sender_type, sender_id, recipient_type, recipient_id,
                     subject, body)
                    VALUES ('user', %s, 'admin', %s, %s, %s)
                    """,
                    (
                        account_id,
                        admin_account["id"],
                        "Previous-date attendance permission request",
                        f"{department} Section {section}, {attendance_date}: {reason}"
                    )
                )
        except Exception as notification_error:
            print("PERMISSION REQUEST NOTIFICATION ERROR:", notification_error)

        return jsonify({
            "success": True,
            "request_id": request_id,
            "status": "PENDING",
            "message": "Attendance permission request sent to admin"
        }), 201

    except Exception as e:
        print("CREATE PERMISSION REQUEST ERROR:", e)
        return jsonify({
            "success": False,
            "message": "Could not send attendance permission request",
            "error": str(e)
        }), 500

@app.route(
    "/api/attendance/permission-requests",
    methods=["GET"]
)
@jwt_required()
def get_attendance_permission_requests():

    denied = admin_required()

    if denied:
        return denied

    try:

        requests = run_query(
            """
            SELECT
                id,
                requested_by,
                requested_role,
                request_type,
                attendance_date,
                department,
                section,
                reason,
                status,
                created_at,
                approved_at
            FROM attendance_permission_requests
            ORDER BY id DESC
            """,
            fetch=True
        )

        return jsonify(
            requests
        ), 200

    except Exception as e:

        print(
            "PERMISSION REQUEST ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not load permission requests",

            "error":
                str(e)

        }), 500

@app.route(
    "/api/attendance/permission-requests/<int:request_id>",
    methods=["PUT"]
)
@jwt_required()
def update_attendance_permission_request(
    request_id
):

    denied = admin_required()

    if denied:
        return denied

    try:

        data = request.get_json(
            silent=True
        ) or {}

        action = str(
            data.get(
                "action",
                ""
            )
        ).upper()

        if action not in [
            "APPROVED",
            "REJECTED"
        ]:

            return jsonify({

                "success": False,

                "message":
                    "Action must be APPROVED or REJECTED"

            }), 400

        existing = run_query(
            """
            SELECT
                id,
                status,
                request_type,
                requested_by,
                requested_role
            FROM attendance_permission_requests
            WHERE id=%s
            LIMIT 1
            """,
            (request_id,),
            fetchone=True
        )

        if not existing:

            return jsonify({

                "success": False,

                "message":
                    "Permission request not found"

            }), 404

        if existing["status"] != "PENDING":

            return jsonify({

                "success": False,

                "message":
                    "This request has already been processed"

            }), 400

        if action == "APPROVED":

            run_query(
                """
                UPDATE attendance_permission_requests
                SET
                    status='APPROVED',
                    approved_at=NOW()
                WHERE id=%s
                AND status='PENDING'
                """,
                (request_id,)
            )

        else:

            run_query(
                """
                UPDATE attendance_permission_requests
                SET
                    status='REJECTED'
                WHERE id=%s
                AND status='PENDING'
                """,
                (request_id,)
            )

        try:
            recipient_type = "admin" if existing.get("requested_role") == "admin" else "user"
            run_query(
                "INSERT INTO messages (sender_type, sender_id, recipient_type, recipient_id, subject, body) VALUES ('admin', %s, %s, %s, %s, %s)",
                (
                    get_jwt_identity(),
                    recipient_type,
                    existing["requested_by"],
                    "Attendance edit request update",
                    f"Your attendance edit request was {action.lower()} by the administrator."
                )
            )
        except Exception as notification_error:
            print("PERMISSION NOTIFICATION ERROR:", notification_error)

        return jsonify({

            "success": True,

            "message":
                f"Permission request "
                f"{action.lower()} successfully."

        }), 200

    except Exception as e:

        print(
            "UPDATE PERMISSION REQUEST ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not update permission request",

            "error":
                str(e)

        }), 500

@app.route(
    "/api/attendance/report",
    methods=["GET"]
)
@jwt_required()
def attendance_report():

    try:

        from_date = request.args.get(
            "from_date"
        )

        to_date = request.args.get(
            "to_date"
        )

        section = request.args.get(
            "section"
        )

        department = request.args.get("department")

        if not from_date or not to_date:

            return jsonify({

                "success": False,

                "message":
                    "from_date and to_date are required"

            }), 400

        query = """
            SELECT
                section,
                SUM(status='Present') AS present,
                SUM(status='Absent') AS absent,
                SUM(status='Leave') AS leave_count,
                COUNT(*) AS total
            FROM attendance
            WHERE date BETWEEN %s AND %s
        """

        params = [
            from_date,
            to_date
        ]

        if section and section != "All":

            query += """
                AND section=%s
            """

            params.append(
                section
            )

        if department and department != "All":
            query += " AND EXISTS (SELECT 1 FROM students s WHERE s.id = attendance.student_id AND s.department=%s)"
            params.append(department)

        query += """
            GROUP BY section
            ORDER BY section
        """

        rows = run_query(
            query,
            tuple(params),
            fetch=True
        )

        return jsonify(
            rows
        ), 200

    except Exception as e:

        print(
            "ATTENDANCE REPORT ERROR:",
            e
        )

        return jsonify({

            "success": False,

            "message":
                "Could not generate attendance report",

            "error":
                str(e)

        }), 500


@app.route("/api/attendance/report/export", methods=["GET"])
@jwt_required()
def export_attendance_report():
    """Return the selected attendance report as an Excel-compatible CSV file."""
    try:
        from_date = request.args.get("from_date")
        to_date = request.args.get("to_date")
        section = request.args.get("section")
        department = request.args.get("department")

        if not from_date or not to_date:
            return jsonify({"success": False, "message": "from_date and to_date are required"}), 400

        query = """
            SELECT s.roll_number, s.full_name, s.department, a.section,
                   a.date, a.status
            FROM attendance a
            INNER JOIN students s ON s.id = a.student_id
            WHERE a.date BETWEEN %s AND %s
        """
        params = [from_date, to_date]

        if section and section != "All":
            query += " AND a.section=%s"
            params.append(section)
        if department and department != "All":
            query += " AND s.department=%s"
            params.append(department)

        query += " ORDER BY a.date, s.department, a.section, s.roll_number"
        rows = run_query(query, tuple(params), fetch=True)

        import csv
        from io import StringIO
        output = StringIO()
        writer = csv.writer(output)
        writer.writerow(["Roll Number", "Student Name", "Department", "Section", "Date", "Status"])
        for row in rows:
            writer.writerow([
                row.get("roll_number"), row.get("full_name"), row.get("department"),
                row.get("section"), row.get("date"), row.get("status")
            ])

        response = app.response_class(output.getvalue(), mimetype="application/vnd.ms-excel")
        response.headers["Content-Disposition"] = f'attachment; filename="attendance_{from_date}_{to_date}.xls"'
        return response
    except Exception as e:
        print("EXPORT ATTENDANCE ERROR:", e)
        return jsonify({"success": False, "message": "Could not export attendance report", "error": str(e)}), 500


@app.before_request
def handle_preflight():

    if request.method != "OPTIONS" and request.path.startswith("/api/"):
        ensure_communication_tables()

    if request.method == "OPTIONS":

        response = jsonify({
            "success": True
        })

        response.headers[
            "Access-Control-Allow-Origin"
        ] = "*"

        response.headers[
            "Access-Control-Allow-Headers"
        ] = "Content-Type, Authorization"

        response.headers[
            "Access-Control-Allow-Methods"
        ] = "GET, POST, PUT, DELETE, OPTIONS"

        return response, 204


@app.errorhandler(400)
def handle_400(error):

    return jsonify({

        "success": False,

        "message":
            "Bad request",

        "error":
            str(error)

    }), 400


@app.errorhandler(401)
def handle_401(error):

    return jsonify({

        "success": False,

        "message":
            "Authentication required",

        "error":
            str(error)

    }), 401


@app.errorhandler(403)
def handle_403(error):

    return jsonify({

        "success": False,

        "message":
            "Access forbidden",

        "error":
            str(error)

    }), 403
# ============================================================
# ADMIN - USER LOGIN ACCOUNTS
# (Admin creates username/password logins for students/faculty)
# ============================================================

@app.route(
    "/api/admin/users",
    methods=["GET"]
)
@jwt_required()
def list_login_accounts():

    forbidden = admin_required()

    if forbidden:
        return forbidden

    try:

        rows = run_query(
            """
            SELECT
                u.id,
                u.username,
                u.full_name,
                u.email,
                u.department,
                u.section,
                u.role,
                u.linked_student_id,
                u.linked_faculty_id,
                s.roll_number AS student_roll_no,
                f.faculty_id AS faculty_code
                
            FROM users u
            LEFT JOIN students s ON u.linked_student_id = s.id
            LEFT JOIN faculty f ON u.linked_faculty_id = f.id
            ORDER BY u.id DESC
            """,
            fetch=True
        )

        return jsonify(rows), 200

    except Exception as e:

        print("LIST LOGIN ACCOUNTS ERROR:", e)

        return jsonify({
            "success": False,
            "message": "Could not load user accounts",
            "error": str(e)
        }), 500


@app.route(
    "/api/admin/users",
    methods=["POST"]
)
@jwt_required()
def create_login_account():

    forbidden = admin_required()

    if forbidden:
        return forbidden

    try:

        data = request.get_json(silent=True) or {}

        username = str(data.get("username", "")).strip()
        password = str(data.get("password", ""))
        full_name = str(data.get("full_name", "")).strip()
        linked_type = str(data.get("linked_type", "")).strip()
        linked_id = data.get("linked_id")
        requested_role = str(data.get("role", "")).strip().lower()

        if not username or not password or not full_name:

            return jsonify({
                "success": False,
                "message": "Name, username and password are required"
            }), 400

        if len(password) < 4:

            return jsonify({
                "success": False,
                "message": "Password must be at least 4 characters"
            }), 400

        existing = run_query(
            "SELECT id FROM users WHERE username = %s LIMIT 1",
            (username,),
            fetchone=True
        )

        if existing:

            return jsonify({
                "success": False,
                "message": "Username already exists"
            }), 409

        department = ""
        section = ""
        email = str(data.get("email", "")).strip()
        phone = ""
        linked_student_id = None
        linked_faculty_id = None

        # email is NOT NULL + UNIQUE on the users table, and the
        # Add User form does not collect one, so auto-generate a
        # placeholder that is guaranteed unique (username is unique)
        if not email:
            email = f"{username}@sms.local"

        existing_email = run_query(
            "SELECT id FROM users WHERE email = %s LIMIT 1",
            (email,),
            fetchone=True
        )

        if existing_email:
            return jsonify({
                "success": False,
                "message": "That email is already in use. Try a different username."
            }), 409

        if linked_type == "student" and linked_id:

            student = run_query(
                """
                SELECT department, section
                FROM students
                WHERE id = %s
                LIMIT 1
                """,
                (linked_id,),
                fetchone=True
            )

            if not student:
                return jsonify({
                    "success": False,
                    "message": "Selected student not found"
                }), 404

            department = student.get("department") or ""
            section = student.get("section") or ""
            linked_student_id = linked_id

        elif linked_type == "faculty" and linked_id:

            fac = run_query(
                """
                SELECT department, email, phone
                FROM faculty
                WHERE id = %s
                LIMIT 1
                """,
                (linked_id,),
                fetchone=True
            )

            if not fac:
                return jsonify({
                    "success": False,
                    "message": "Selected faculty not found"
                }), 404

            department = fac.get("department") or ""
            phone = fac.get("phone") or ""
            linked_faculty_id = linked_id

        hashed_password = generate_password_hash(password)
        account_role = (
            "faculty_admin" if requested_role == "faculty_admin" and linked_faculty_id else
            "faculty" if linked_type == "faculty" else
            "student" if linked_type == "student" else
            "user"
        )

        new_id = run_query(
            """
            INSERT INTO users
            (
                username,
                password,
                full_name,
                email,
                phone,
                department,
                section,
                role,
                linked_student_id,
                linked_faculty_id
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                username,
                hashed_password,
                full_name,
                email,
                phone,
                department,
                section,
                account_role,
                linked_student_id,
                linked_faculty_id
            )
        )

        return jsonify({
            "success": True,
            "message": "Login account created successfully",
            "id": new_id
        }), 201

    except Exception as e:

        print("CREATE LOGIN ACCOUNT ERROR:", e)

        return jsonify({
            "success": False,
            "message": "Could not create login account",
            "error": str(e)
        }), 500


@app.route(
    "/api/admin/users/<int:user_id>",
    methods=["DELETE"]
)
@jwt_required()
def delete_login_account(user_id):

    forbidden = admin_required()

    if forbidden:
        return forbidden

    try:

        run_query(
            "DELETE FROM users WHERE id = %s",
            (user_id,)
        )

        return jsonify({
            "success": True,
            "message": "Login account removed"
        }), 200

    except Exception as e:

        print("DELETE LOGIN ACCOUNT ERROR:", e)

        return jsonify({
            "success": False,
            "message": "Could not remove login account",
            "error": str(e)
        }), 500


@app.errorhandler(404)
def handle_404(error):

    return jsonify({

        "success": False,

        "message":
            "API endpoint not found",

        "error":
            str(error),

        "path":
            request.path

    }), 404


@app.errorhandler(405)
def handle_405(error):

    return jsonify({

        "success": False,

        "message":
            "HTTP method not allowed",

        "error":
            str(error),

        "path":
            request.path

    }), 405


@app.errorhandler(500)
def handle_500(error):

    return jsonify({

        "success": False,

        "message":
            "Internal server error",

        "error":
            str(error)

    }), 500



if __name__ == "__main__":

    ensure_communication_tables()

    app.run(
        host="0.0.0.0",
        port=5000,
        debug=False
    )