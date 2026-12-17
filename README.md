# Student Management System

A responsive student-administration application built with React, Flask, and MySQL. Administrators can manage students, courses, enrollments, and assessment results from one dashboard.

## Features

- One-time, registration-code-protected initial admin setup; session-based login and logout
- Hashed passwords, protected API routes, and CSRF protection for state-changing requests
- Dashboard counts, student status breakdown, and recent registrations
- Student search, course filtering, and create/read/update/delete operations
- Course catalog management and enrollment-aware deletion protection
- Enrollment management with duplicate-enrollment validation
- Assessment CRUD, calculated totals/percentages, and letter grades
- Student, course enrollment, and academic performance reports
- Responsive React interface, Bootstrap 5 forms, and tables

## Architecture

```text
React + Vite + Bootstrap
        │ same-origin /api requests (Vite proxy in development)
        ▼
Flask JSON API ── session cookie + CSRF token
        │ parameterized MySQL Connector/Python queries
        ▼
MySQL (student_management_db)
```

The React app is in `frontend/`. Flask blueprints in `routes/` implement the API. `database/schema.sql` creates the normalized schema. Enrollments connect students to courses; each enrollment can have multiple named assessment records.

## Project structure

```text
Student_Management_System/
├── app.py
├── config.py
├── database.py
├── requirements.txt
├── .env.example
├── .gitignore
├── database/
│   └── schema.sql
├── routes/
│   ├── auth.py
│   ├── students.py
│   ├── courses.py
│   ├── enrollments.py
│   ├── academics.py
│   ├── dashboard.py
│   └── reports.py
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── components/
│       ├── hooks/
│       └── pages/
├── tests/
└── screenshots/
```

## Technology

- React, JavaScript, Vite, Bootstrap 5, React Router
- Python 3.10+ and Flask
- Flask-Login, Flask-WTF, Werkzeug password hashing
- MySQL 8 and MySQL Connector/Python

## Windows setup

### 1. Configure the environment

From the project directory, create a Python virtual environment and install backend packages:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Copy `.env.example` to `.env` if `.env` does not already exist. Set a private `SECRET_KEY`, a private `ADMIN_REGISTRATION_KEY`, and the MySQL settings in `.env`. Generate random values locally with:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

Never commit `.env` or paste its secrets into GitHub.

### 2. Create the database tables

Run `database/schema.sql` in MySQL Workbench. It creates `student_management_db` and the `admins`, `students`, `courses`, `enrollments`, and `academic_records` tables. The script uses `IF NOT EXISTS`; it does not drop existing data.

### 3. Create a least-privilege app account

In Workbench, replace the password placeholder with a new private password and run:

```sql
CREATE USER 'sms_app'@'127.0.0.1' IDENTIFIED BY 'replace_with_a_private_password';
GRANT SELECT, INSERT, UPDATE, DELETE ON student_management_db.* TO 'sms_app'@'127.0.0.1';
```

Set `MYSQL_USER=sms_app` and the same password in `.env`. Do not use the MySQL root account for the application.

### 4. Install frontend packages

```powershell
npm --prefix frontend install
```

### 5. Run the application

Start Flask in one terminal:

```powershell
.\.venv\Scripts\python.exe app.py
```

Start the React development server in a second terminal:

```powershell
npm --prefix frontend run dev
```

Open the Vite URL printed in the terminal, usually `http://localhost:5173`. On the first visit, enter the `ADMIN_REGISTRATION_KEY` to create the initial admin account. Registration is then closed; use the login form on later visits.

## Verification

Run the backend tests and production frontend build:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
npm --prefix frontend run build
```

Health endpoints:

- `GET /api/health` — Flask API status
- `GET /api/health/database` — MySQL connectivity

## API outline

All management endpoints require an authenticated admin session. Mutating requests require the CSRF token returned by `GET /api/auth/csrf-token`.

For Postman, first call `GET /api/auth/csrf-token`, keep the response cookies enabled, and send the returned value in the `X-CSRFToken` header for `POST`, `PUT`, and `DELETE` requests. Login and the one-time registration endpoint accept JSON bodies.

| Area | Routes |
|---|---|
| Authentication | `/api/auth/status`, `/api/auth/csrf-token`, `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me` |
| Dashboard | `/api/dashboard` |
| Students | `/api/students`, `/api/students/<id>` |
| Courses | `/api/courses`, `/api/courses/<id>` |
| Enrollments | `/api/enrollments`, `/api/enrollments/<id>` |
| Academic records | `/api/academic-records`, `/api/academic-records/performance`, `/api/academic-records/<id>` |
| Reports | `/api/reports/students`, `/api/reports/course-enrollment`, `/api/reports/academic-performance` |

## Screenshots

Add screenshots of the dashboard, student directory, and reports to `screenshots/` after running the application.

## Interview questions and sample answers

1. **Why use a separate React frontend and Flask API?**

   React handles interactive client-side views, while Flask provides a reusable JSON API for validation, authorization, and database access. The API can later support other clients.

2. **How is the database normalized?**

   Students and courses are separate entities. Their many-to-many relationship is stored in enrollments, while assessment marks are attached to a specific enrollment.

3. **How are SQL injection risks reduced?**

   User values are passed as MySQL Connector/Python parameters. Dynamic SQL is limited to fixed, server-defined filter fragments.

4. **How are passwords stored?**

   Werkzeug generates salted password hashes. The application stores and verifies hashes, not plaintext passwords.

5. **How does authentication work for the SPA?**

   Flask-Login stores the admin identity in a signed Flask session cookie. The cookie is HTTP-only, and protected API routes require an authenticated session.

6. **Why is CSRF protection needed?**

   Browsers automatically send session cookies. Flask-WTF requires a token in a request header for state-changing operations, reducing cross-site request forgery risk.

7. **How are grades calculated?**

   The application sums marks obtained and maximum marks for all assessments in an enrollment, calculates the weighted percentage, then maps the percentage to a grade.

8. **How does the app handle duplicate enrollments?**

   A unique constraint on `(student_id, course_id)` is enforced by MySQL. The API translates the resulting integrity error into a conflict response.

9. **Why prevent deleting courses with enrollments?**

   Enrollments and academic history reference courses. The foreign key restricts deletion so historical records remain consistent; courses can instead be deactivated.

10. **How is the initial admin created safely?**

    Registration requires a private setup code and is allowed only while the admin table is empty. A MySQL advisory lock prevents two simultaneous first-admin registrations.

11. **How does the React development server reach Flask without CORS?**

    Vite proxies `/api` requests to Flask, so the browser uses the same origin during development.

12. **What would you improve for production?**

    Add migrations, automated integration tests against a disposable database, structured audit logging, rate limiting, deployment secrets management, and HTTPS with secure cookies.
