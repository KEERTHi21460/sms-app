
# Student Management System (React + Flask + MySQL)

## Folder structure
```
sms-app/
├── backend/
│   ├── app.py           <- Flask API (all CRUD routes)
│   ├── db.py             <- MySQL connection
│   ├── schema.sql         <- run this in MySQL first
│   ├── requirements.txt
│   └── .env               <- your DB password goes here
└── frontend/
    ├── src/
    │   ├── pages/ (Login, Dashboard, Students, Faculty, Departments)
    │   ├── components/Sidebar.jsx
    │   ├── App.jsx, main.jsx, api.js, index.css
    ├── index.html
    ├── package.json
    └── vite.config.js
```

---

## STEP 1 — Open the project in VS Code
```bash
cd sms-app
code .
```

---

## STEP 2 — Set up MySQL (do this once)
Open a terminal in VS Code and run:
```bash
mysql -u root -p sms_app < backend/schema.sql
```
This creates the `sms_app` database, all tables, and seed data (matches the mockup: 5 students, 4 faculty, 3 departments, admin/admin123 login).

Then edit `backend/.env` and put your real MySQL root password in `DB_PASSWORD`.

---

## STEP 3 — Run the Flask backend
In a VS Code terminal:
```bash
cd backend
python -m venv venv

# Activate venv:
# Windows:
venv\Scripts\activate
# Mac/Linux:
source venv/bin/activate

pip install -r requirements.txt
python app.py
```
Backend runs at **http://localhost:5000**. Every request (add/edit/delete student or faculty) writes straight into your MySQL `sms_db` — open MySQL Workbench or run `SELECT * FROM students;` in the mysql CLI and you'll see it update in real time.

---

## STEP 4 — Run the React frontend
Open a **second** VS Code terminal (keep backend running in the first):
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at **http://localhost:5173**.

Login with:
- Username: `admin`
- Password: `admin123`

---

## Deploy as one public link with Render

This repository includes `render.yaml` for a single Render web service. The deployed service serves both the React frontend and Flask API:

- App: `https://YOUR-SERVICE.onrender.com/`
- API: `https://YOUR-SERVICE.onrender.com/api/...`
- Health check: `https://YOUR-SERVICE.onrender.com/health`

1. Create a hosted MySQL database. Render does not provide MySQL, so use a provider such as Railway, Aiven, PlanetScale, or an existing cloud MySQL server.
2. Run `backend/schema.sql` against that database.
3. In Render, choose **New > Blueprint**, connect this GitHub repository, and deploy `render.yaml`.
4. Set the `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` environment variables from the MySQL provider. Keep the generated `JWT_SECRET_KEY`.
5. Add `SMTP_EMAIL` and `SMTP_APP_PASSWORD` if password-reset email is needed.

The frontend already calls `/api`, so no frontend URL change is required. Use the Render service URL as the single link.

---

## How the CRUD -> MySQL flow works
- React calls Flask endpoints (`/api/students`, `/api/faculty`, `/api/departments`, `/api/attendance`) via axios (`src/api.js`).
- Flask (`app.py`) runs real `INSERT` / `UPDATE` / `DELETE` / `SELECT` SQL against MySQL through `db.py`.
- Every write is committed immediately (`conn.commit()`), so it's visible right away in MySQL Workbench, DBeaver, or the `mysql` CLI.
- After every Add/Edit/Delete, the frontend re-fetches the list from the API, so the UI always reflects the current DB state.

## To verify a write hit MySQL directly
```bash
mysql -u root -p sms_app -e "SELECT * FROM students ORDER BY id DESC LIMIT 5;"
```
Run this after adding a student in the UI — the new row will be there.

## Extending
- Add Attendance / Reports / Calendar / Profile pages by copying the pattern in `Students.jsx` (each is just: fetch list -> render table -> form -> POST/PUT/DELETE -> re-fetch).
- The backend already has full attendance endpoints (`/api/attendance`, `/api/attendance/report`) ready to wire up to a UI page.
=======
## Extending

- Add Attendance / Reports / Calendar / Profile pages by copying the pattern in `Students.jsx` (each is just: fetch list -> render table -> form -> POST/PUT/DELETE -> re-fetch).

- The backend already has full attendance endpoints (`/api/attendance`, `/api/attendance/report`) ready to wire up to a UI page.
