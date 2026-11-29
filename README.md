# Wedding RSVP – React + FastAPI + PostgreSQL + Docker Compose

A wedding guest manager: venues, tables, guests, their contact details and dish choices,
behind JWT authentication.

## What was added, and where

| Requirement | What was added | Where |
|---|---|---|
| 3+ entities with 1-1, 1-N, M-N | **1-1:** `Registration` ↔ `ContactInfo` (new). **1-N:** `Venue` → `Table` → `Registration` (existing). **M-N:** `Registration` ↔ `MenuItem` (new) via `registration_menu_items`. Also `User` for accounts | `orm/models.py`, `alembic/versions/c3d4e5f6a7b8_add_users_contacts_menu.py` |
| 10+ records in every table | Data migration that runs on startup and keeps existing rows | `alembic/versions/d4e5f6a7b8c9_seed_data.py` |
| Full CRUD | CRUD for menu items and contacts; dish selection endpoint | `routers/menu_items.py`, `routers/contacts.py`, `routers/registration.py` |
| PATCH | Partial update for every entity, validated by the same rules as PUT | `routers/`, `pydantic_models/request/patch_request.py`, `merge_patch` in `routers/common.py` |
| Public GET, protected writes | Venue, table and menu GETs are public; writes and guest data need a token | `AUTH` dependency in `routers/` |
| Signup, login, JWT | bcrypt password hashes; expiring tokens, revoked on password change | `security.py`, `routers/auth.py`, `pydantic_models/request/auth_request.py`, `pydantic_models/response/auth_out.py` |
| Current user, update username, change password | `GET`, `PATCH`, `DELETE /users/me`; `PUT /users/me/password` | `routers/users.py`, `frontend/src/pages/Profile.jsx` |
| Frontend with 2+ protected routes | `/profile` and `/guests` (guest manager); public home, login, signup | `frontend/src/main.jsx`, `frontend/src/pages/` |
| API errors, loading states, JWT handling | One fetch wrapper, session context, route guard, retry buttons | `frontend/src/api.js`, `frontend/src/auth.jsx`, `frontend/src/ui.jsx` |
| Three Docker Compose services | `frontend` (nginx) added next to `backend` and `db`; backend healthcheck | `docker-compose.yaml`, `frontend/Dockerfile`, `frontend/nginx.conf` |
| Configuration | `JWT_SECRET`, `JWT_EXPIRE_MINUTES`, `SEED_USER_PASSWORD`; `pyjwt`, `bcrypt` | `.env.example`, `requirements.txt` |
| API tests and docs | Requests for auth, 401s, PATCH, 1-1 and M-N | `postman/`, `API.md`, this file |

### Behaviour changes from the previous version

- `/registration/*` and `GET /tables/{id}/registrations` now require a token, because they expose guest data.
- Creating, changing or deleting data now requires a token, so guests can no longer RSVP anonymously.
- Registration responses now include `contact` and `menu_item_ids`.
- Setting a guest to not attending now clears their dishes as well as their seat.

### Known limitations

- There are no roles: signup is open, and every logged-in user can manage all wedding data.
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
├── security.py                # passwords, JWT, current user
├── routers/                   # auth, users, registration, contacts, menu_items, tables, venues
├── orm/                       # database.py, models.py
├── pydantic_models/           # request/ and response/ schemas
├── alembic/versions/          # schema and seed migrations
├── frontend/
│   ├── Dockerfile, nginx.conf
│   └── src/                   # api.js, auth.jsx, ui.jsx, main.jsx, pages/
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
| `SEED_USER_PASSWORD` | Demo users' password, read when the seed first runs | `DemoPass123!` |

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

Demo accounts: `demo_aigerim`, `demo_daniyar`, `demo_madina`, `demo_arman`, `demo_dana`,
`demo_timur`, `demo_aliya`, `demo_nurlan`, `demo_kamila`, `demo_yerlan`, all with the password in
`SEED_USER_PASSWORD`. If that variable is empty they get a random password; use Sign up instead.

**Upgrading an existing checkout:** add the three new variables to `.env`, then run
`docker compose up --build` (`--build` is required).

Stop with `Ctrl+C` or `docker compose down` (data is kept).

## API

Full reference: [API.md](API.md). Postman collection:
[postman/Wedding_RSVP.postman_collection.json](postman/Wedding_RSVP.postman_collection.json)
(import it and run the requests in order; it signs up its own user).

```bash
curl http://localhost:8000/venues/            # public
curl -X POST http://localhost:8000/auth/login -H "Content-Type: application/json" \
  -d '{"username":"demo_aigerim","password":"DemoPass123!"}'
curl http://localhost:8000/registration/ -H "Authorization: Bearer <access_token>"
```

### Frontend development without rebuilding

With the backend running, `cd frontend && npm install && npm run dev` serves the app on
http://localhost:5173 and proxies `/api` to port 8000.

## Verifying data persistence

```bash
docker compose up -d --build
curl -X PATCH http://localhost:8000/venues/1 -H "Authorization: Bearer <access_token>" \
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
| Backend exits at start with `KeyError` | A variable is missing from `.env`; compare with `.env.example` |
