# Wedding RSVP – React + FastAPI + PostgreSQL + Docker Compose

A wedding guest manager: venues, tables, guests, their contact details and dish choices,
behind JWT authentication.

## Roles

| Role | Who | What they see and can do |
|------|-----|--------------------------|
| Visitor (not logged in) | anyone | Home page with the venues and the menu (filter by course); sign up, log in |
| `guest` | every new account | Their own RSVP: attending, party size, dishes, contact details; see their table; change or withdraw it; manage their account |
| `organizer` | people running the wedding | Overview dashboard; guests (all RSVPs) with seating; contacts; venues; tables; menu |
| `admin` | site owner | Everything an organizer can, plus the Users page: search accounts, change roles, delete accounts |

New accounts are always guests. **Creating the first admin** (no admin or demo account ships with the project):

1. Sign up in the web app with the account that should become admin.
2. Run `docker compose exec backend python manage.py set-role <username> admin`.
3. Log in again; the **Users** page appears. From there, make the wedding organizers `organizer`.

## End-term requirements, and where they are

| Requirement | Where |
|---|---|
| Client-side frontend, REST API, relational DB | `frontend/` (React + Vite, nginx), `routers/` (FastAPI), PostgreSQL 16 |
| 3+ models with relationships, ORM | 7 SQLAlchemy models in `orm/models.py`: 1-1 (User–own RSVP, RSVP–Contact), 1-N (Venue–Table–RSVP), M-N (RSVP–MenuItem); Alembic migrations |
| 12+ meaningful endpoints | 48 endpoints, see [API.md](API.md) |
| Validation, status codes, errors | Pydantic models in `pydantic_models/`; 201/204/400/401/403/404/409/422/500; `commit_or_500` in `routers/common.py` |
| Signup, login, logout, protected routes/endpoints, permissions | `routers/auth.py` (logout revokes the token), `security.py` (`require_role`), `ProtectedRoute` in `frontend/src/auth.jsx` |
| Visitors vs logged-in users differ | `frontend/src/pages/Home.jsx`, role-based navigation in `frontend/src/main.jsx` |
| Filtering, search, sorting, pagination (query params) | `paginate` / `Paging` in `routers/common.py`; every list endpoint |
| Frontend create / view / edit / delete | Guests, Venues, Tables, Menu, Users, My RSVP, Profile pages in `frontend/src/pages/` |
| API services separated from UI | `frontend/src/services/*.js`; components never call `fetch` |
| Routes and query params survive reload | `frontend/src/hooks/useUrlParams.js`: search, filters, sort, page and the open form are in the URL; nginx `try_files` serves deep links |
| API docs and Postman collection | [API.md](API.md), Swagger UI at `/docs`, `postman/Wedding_RSVP.postman_collection.json` |
| Docker | `docker-compose.yaml` with `db`, `backend`, `frontend`, healthchecks, named volume |
| No secrets or demo credentials | `.env` is git-ignored; no seeded accounts; the first admin is promoted with `manage.py` |

### Known limitations

- The frontend stores the token in `localStorage`, which any script on the page could read.
- The stack serves plain HTTP and is meant for local use.

## Architecture

```
 browser ──:3000──► frontend (nginx + React) ──/api──► backend (FastAPI) ──5432──► db (PostgreSQL 16)
                                                       also on :8000               also on :5433
```

| Service    | Image / build                    | Host port | Purpose |
|------------|----------------------------------|-----------|---------|
| `frontend` | built from `frontend/Dockerfile` | 3000      | Web app; proxies `/api` to the backend, so no CORS is needed |
| `backend`  | built from `Dockerfile`          | 8000      | REST API; runs migrations on start |
| `db`       | `postgres:16`                    | 5433      | Database (data in the `pgdata` volume) |

Key points:

- **Startup order:** `db` → `backend` → `frontend`, each waiting for the previous healthcheck.
- **Networking:** all services share `app-net` and reach each other by service name.
- **Persistence:** DB files live in the named volume `pgdata`.
- **Migrations:** the backend runs `alembic upgrade head` before starting uvicorn.

## Project structure

```
.
├── docker-compose.yaml        # frontend, backend, db
├── Dockerfile                 # backend image
├── main.py                    # FastAPI app
├── manage.py                  # server-side commands: set-role, list-users
├── security.py                # passwords, JWT, logout check, roles
├── routers/                   # auth, users, rsvp, registration, contacts, menu_items, tables, venues
├── orm/                       # database.py, models.py
├── pydantic_models/           # request/ and response/ schemas
├── alembic/versions/          # schema and seed migrations
├── frontend/
│   ├── Dockerfile, nginx.conf
│   └── src/
│       ├── services/          # all HTTP calls (http.js + one module per resource)
│       ├── hooks/             # useFetch, useUrlParams (state in the URL)
│       ├── components/        # shared UI: list controls, pagination, RSVP form fields
│       ├── pages/             # one component per route
│       └── auth.jsx, main.jsx # session, role checks, routes
├── postman/                   # Postman collection
├── API.md                     # API documentation
└── .env.example               # configuration template (.env is not committed)
```

## Configuration and secrets

All configuration is read from environment variables. No credentials are in the
source code, and `.env` is excluded by both `.gitignore` and `.dockerignore`.

| Variable            | Description                          | Example (`.env.example`) |
|---------------------|--------------------------------------|--------------------------|
| `POSTGRES_USER`     | DB user (created on first DB start)  | `wedding_user`           |
| `POSTGRES_PASSWORD` | DB password                          | `change_me`              |
| `POSTGRES_DB`       | DB name                              | `wedding`                |
| `DB_HOST`           | DB hostname seen by the backend      | `db`                     |
| `DB_PORT`           | DB port seen by the backend          | `5432`                   |
| `JWT_SECRET`        | Signs tokens; required, 32+ characters | placeholder, replace it |
| `JWT_EXPIRE_MINUTES` | Token lifetime                      | `60`                     |

> **Important:** Postgres reads `POSTGRES_USER` / `POSTGRES_PASSWORD` only when the
> `pgdata` volume is first created. If you change them later, run
> `docker compose down -v` (this **deletes all DB data**) to re-initialize.

## Getting started

Requirements: Docker with Docker Compose v2.

```bash
git clone https://github.com/aldarkose13/kbtu_wep_programming.git
cd kbtu_wep_programming
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
# edit .env: set a real POSTGRES_PASSWORD and JWT_SECRET
docker compose up --build
```

The whole stack starts with that single command. When you see uvicorn
report it is running:

- Web app: http://localhost:3000
- API: http://localhost:8000
- Interactive docs (Swagger UI): http://localhost:8000/docs (paste a token into **Authorize**)

Then create your admin account as described under [Roles](#roles).
The database is seeded with sample venues, tables, guests and dishes, but no user accounts.

**Upgrading an existing checkout:** run `docker compose up --build` (`--build` is required). The
new migration adds roles and removes the demo accounts of older versions; `SEED_USER_PASSWORD`
is no longer used and can be deleted from `.env`.

Stop with `Ctrl+C` or `docker compose down` (data is kept).

## API

Full reference: [API.md](API.md). Postman collection:
[postman/Wedding_RSVP.postman_collection.json](postman/Wedding_RSVP.postman_collection.json)
(import it, set the `admin_username` and `admin_password` collection variables to your admin
account, and run the whole collection; it creates its own guest and organizer accounts and deletes
everything it created at the end).

```bash
curl http://localhost:8000/venues/            # public
curl -X POST http://localhost:8000/auth/login -H "Content-Type: application/json" \
  -d '{"username":"<your username>","password":"<your password>"}'
curl http://localhost:8000/registration/ -H "Authorization: Bearer <access_token>"
```

### Frontend development without rebuilding

With the backend running, `cd frontend && npm install && npm run dev` serves the app on
http://localhost:5173 and proxies `/api` to port 8000.

## Verifying data persistence

```bash
docker compose up -d --build
curl -X PATCH http://localhost:8000/venues/1 -H "Authorization: Bearer <organizer token>" \
  -H "Content-Type: application/json" -d '{"name":"Renamed"}'

docker compose down            # removes containers, keeps the volume
docker compose up -d           # brand-new containers
curl http://localhost:8000/venues/1         # the change is still there
```

Do **not** use `docker compose down -v` for this test: `-v` deletes the volume.

## Inspecting the database

```bash
# Without any host port (uses the container's own psql)
docker compose exec db psql -U <POSTGRES_USER> -d <POSTGRES_DB> -c "SELECT * FROM registrations;"

# From the host (if you have psql installed), via the published port 5433
psql -h localhost -p 5433 -U <POSTGRES_USER> -d <POSTGRES_DB>
```

If you get `password authentication failed`, either you hit a different local
Postgres on port 5432 (use 5433), or the volume was created with older credentials
(see the note under *Configuration*).

## Database migrations (Alembic)

Alembic is configured in `alembic/env.py` to use the same environment variables and
the models in `orm/models.py`. Migrations run automatically on container start.

To change the schema:

1. Edit `orm/models.py`.
2. Generate a migration (the DB must be running; `./alembic/versions` is mounted
   into the container so the new file appears on your machine):
   ```bash
   docker compose up -d db
   docker compose run --rm backend alembic revision --autogenerate -m "describe change"
   ```
3. Review the generated file in `alembic/versions/`, then commit it.
4. Apply it: `docker compose up --build` (or `docker compose run --rm backend alembic upgrade head`).

Roll back one step: `docker compose run --rm backend alembic downgrade -1`.

## Useful commands

```bash
docker compose ps                  # service status and ports
docker compose logs -f backend     # follow backend logs
docker compose down                # stop, keep data
docker compose down -v             # stop AND delete the database volume
docker compose build --no-cache    # rebuild the backend image
```

## Docker requirements checklist

- [x] Separate `frontend`, `backend` and `db` services with ports, network and healthchecks
- [x] Custom Dockerfiles for backend and frontend
- [x] Configuration via `.env`; `.env.example` provided; no secrets in Git
- [x] Named volume `pgdata` for persistent data
- [x] `.dockerignore` and `.gitignore`
- [x] Entire app starts with `docker compose up`

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `port is already allocated` on 3000, 8000 or 5433 | Another process uses it; stop it or change the left side of the `ports` mapping |
| `password authentication failed` | See *Inspecting the database* |
| `relation "registrations" does not exist` | The migration did not run; check `docker compose logs backend` and that `alembic/versions/` contains the migration |
| `No module named 'bcrypt'` in backend logs | Old backend image: run `docker compose up --build` |
| `403` on organizer pages | Your account is a guest; an admin must change its role (see *Roles*) |
| Backend exits at start with `KeyError` | A variable is missing from `.env`; compare with `.env.example` |
