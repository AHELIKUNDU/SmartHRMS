# SmartHRMS: Milestone 1 (setup and database)

Needs Python 3.11+, Node 20+, and PostgreSQL (or Docker). Commands are for PowerShell.

## 1. Database
Local PostgreSQL:  `psql -U postgres -c "CREATE DATABASE smarthrms_db;"`
Or Docker:         `docker compose up -d`   (password: postgres_dev)
Use one of the two, not both (both use port 5432).

## 2. Backend
    cd backend
    python -m venv venv
    .\venv\Scripts\Activate.ps1
    pip install -r requirements.txt
    copy .env.example .env      # then put your password in .env
    alembic upgrade head
    uvicorn app.main:app --reload

If the password contains @ : / or #, URL-encode it (@ becomes %40).
Check http://127.0.0.1:8000/api/v1/health and http://127.0.0.1:8000/docs

## 3. Frontend (second terminal)
    cd frontend
    npm install
    npm run dev

Open http://localhost:5173 and add a department.

## 4. Test (in backend, venv active)
    pytest

## Done when
- health shows "database": "connected"
- an added department is still listed after a page refresh
- pytest passes

## Stage 3: login and roles
In backend (venv active):

    pip install -r requirements.txt
    python -c "import secrets; print(secrets.token_hex(32))"
    # add to .env:  JWT_SECRET_KEY=<that value>
    alembic upgrade head
    python create_admin.py
    pytest
    uvicorn app.main:app --reload

Then log in at http://localhost:5173. Create other users at /docs (Authorize, then POST /api/v1/auth/users).
