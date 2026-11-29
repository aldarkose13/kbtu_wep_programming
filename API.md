# API documentation

Base URL: `http://localhost:8000` (Swagger UI: `/docs`, OpenAPI JSON: `/openapi.json`).
All bodies are JSON. A ready-made Postman collection is in
[`postman/Wedding_RSVP.postman_collection.json`](postman/Wedding_RSVP.postman_collection.json).

## Authentication

Send `Authorization: Bearer <access_token>` on every request marked 🔒. A missing, expired or revoked
token returns **401**.

| Method | Path | Body | Success | Errors |
|--------|------|------|---------|--------|
| POST | `/auth/signup` | `{"username","password"}` | 201 user | 409, 422 |
| POST | `/auth/login` | `{"username","password"}` | 200 `{"access_token","token_type"}` | 401, 422 |
| GET 🔒 | `/users/me` | – | 200 user | 401 |
| PATCH 🔒 | `/users/me` | `{"username"}` | 200 user | 401, 409, 422 |
| PUT 🔒 | `/users/me/password` | `{"current_password","new_password"}` | 200 new token | 400, 401, 422 |
| DELETE 🔒 | `/users/me` | – | 204 | 401 |

A user is `{"id","username","created_at"}`. Usernames are 3–50 letters, digits, `.`, `_` or `-`, stored in
lower case. Passwords are 8–72 characters (at most 72 bytes). Changing the password revokes earlier tokens.

## Which routes need a token

- **Public:** `GET /`, `POST /auth/signup`, `POST /auth/login`, and `GET` on `/venues/`, `/venues/{id}`,
  `/venues/{id}/tables`, `/tables/`, `/tables/{id}`, `/menu-items/`, `/menu-items/{id}`.
- **🔒 Token required:** every other POST, PUT, PATCH and DELETE, everything under `/registration/`,
  `/contacts/` and `/users/`, and `GET /tables/{id}/registrations`.

## Menu items and contacts

| Method | Path | Success | Errors |
|--------|------|---------|--------|
| GET | `/menu-items/`, `/menu-items/{id}` | 200 | 404 |
| POST 🔒 | `/menu-items/` | 201 | 401, 409, 422 |
| PUT, PATCH 🔒 | `/menu-items/{id}` | 200 | 401, 404, 409, 422 |
| DELETE 🔒 | `/menu-items/{id}` | 204 | 401, 404 |
| GET 🔒 | `/contacts/`, `/contacts/{id}` | 200 | 401, 404 |
| POST 🔒 | `/contacts/` | 201 | 401, 404, 409, 422 |
| PUT, PATCH 🔒 | `/contacts/{id}` | 200 | 401, 404, 409, 422 |
| DELETE 🔒 | `/contacts/{id}` | 204 | 401, 404 |
| PUT 🔒 | `/registration/{id}/menu-items` | 200 registration | 401, 404, 409, 422 |

- Menu item: `{"name" (unique), "course": "starter"|"main"|"dessert"|"drink", "is_vegetarian"}`.
- Contact: `{"registration_id", "phone", "email"?, "notes"?}`. One per registration (409 for a second one).
- Dish selection: `{"menu_item_ids": [1, 4]}` replaces the selection; `[]` clears it. Attending guests only.

## PATCH

`/registration/{id}`, `/venues/{id}`, `/tables/{id}`, `/menu-items/{id}` and `/contacts/{id}` accept any
subset of their PUT fields. The result must satisfy the PUT rules; unknown fields return 422.

## Endpoints

Registration, table and venue endpoints (the token rules above apply):

| Method | Path                    | Description                     | Success | Errors   |
|--------|-------------------------|---------------------------------|---------|----------|
| GET    | `/`                     | Health check                    | 200     | –        |
| GET    | `/registration/`        | List all registrations          | 200     | –        |
| GET    | `/registration/coming`  | List registrations with `attending: true` | 200 | – |
| GET    | `/registration/{id}`    | Get one registration by ID      | 200     | 404, 422 |
| POST   | `/registration/`        | Create a registration           | 201     | 422, 500 |
| PUT    | `/registration/{id}`    | Replace a registration          | 200     | 404, 422, 500 |
| PATCH  | `/registration/{id}/table` | Seat a guest at a table (or un-seat with `null`) | 200 | 404, 409, 422, 500 |
| DELETE | `/registration/{id}`    | Delete a registration           | 204 (no body) | 404, 422, 500 |
| GET    | `/tables/`              | List all tables                 | 200     | –        |
| GET    | `/tables/{id}`          | Get one table by ID             | 200     | 404, 422 |
| GET    | `/tables/{id}/registrations` | List the registrations seated at a table | 200 | 404, 422 |
| POST   | `/tables/`              | Create a table                  | 201     | 409, 422, 500 |
| PUT    | `/tables/{id}`          | Replace a table                 | 200     | 404, 409, 422, 500 |
| DELETE | `/tables/{id}`          | Delete a table (its guests become un-seated) | 204 (no body) | 404, 422, 500 |
| GET    | `/venues/`              | List all venues                 | 200     | –        |
| GET    | `/venues/{id}`          | Get one venue by ID             | 200     | 404, 422 |
| GET    | `/venues/{id}/tables`   | List the tables placed in a venue | 200   | 404, 422 |
| POST   | `/venues/`              | Create a venue                  | 201     | 422, 500 |
| PUT    | `/venues/{id}`          | Replace a venue                 | 200     | 404, 409, 422, 500 |
| DELETE | `/venues/{id}`          | Delete a venue (only if it has no tables) | 204 (no body) | 404, 409, 422, 500 |

## Data model

```
Venue 1 ──< N Table 1 ──< N Registration 1 ── 1 ContactInfo
                          Registration N >──< N MenuItem
User (accounts)
```

- `Registration` **1 ── 1** `ContactInfo`: `contact_infos.registration_id` is unique, `ON DELETE CASCADE`.
- `Registration` **N ── N** `MenuItem`: through `registration_menu_items`, `ON DELETE CASCADE` on both sides.
- `Venue` **1 ── N** `Table`: `tables.venue_id` → `venues.id`, nullable, `ON DELETE RESTRICT`.
  A venue holds many tables; a table is in at most one venue. A venue that still has tables cannot be deleted.
- `Table` **1 ── N** `Registration`: `registrations.table_id` → `tables.id`, nullable, `ON DELETE SET NULL`.
  A table seats many registrations; a registration sits at most one table.

## Request body (POST, PUT)

| Field              | Type    | Rules                                                      |
|--------------------|---------|------------------------------------------------------------|
| `name`             | string  | required, 1–100 chars                                      |
| `surname`          | string  | required, 1–100 chars                                      |
| `attending`        | boolean | required                                                   |
| `amount_of_people` | integer | optional (default 0), 0–10; must be ≥ 1 if `attending` is true; forced to 0 if false |

```json
{ "name": "Aigerim", "surname": "Sadykova", "attending": true, "amount_of_people": 2 }
```

## Response object

```json
{
  "id": 1,
  "name": "Aigerim",
  "surname": "Sadykova",
  "attending": true,
  "amount_of_people": 2,
  "created_at": "2026-10-07T14:35:10.123456",
  "table_id": null,
  "contact": null,
  "menu_item_ids": []
}
```

`table_id` is `null` until the guest is seated via `PATCH /registration/{id}/table`.

`GET /registration/` returns an array of these objects ordered by `id`.

## Seating a guest: `PATCH /registration/{id}/table`

Body: `{ "table_id": 3 }` to seat, `{ "table_id": null }` to un-seat. Returns the updated registration.

Rules (violations return **409**): the guest must be `attending`, and the table must have enough free seats
for `amount_of_people`. An unknown `table_id` returns **404**. `PUT /registration/{id}` also returns 409 if the
new `amount_of_people` no longer fits the guest's current table, and un-seats the guest if `attending` becomes false.

## Table request body (POST, PUT `/tables/`)

| Field      | Type    | Rules                          |
|------------|---------|--------------------------------|
| `name`     | string  | required, 1–100 chars, **unique** |
| `capacity` | integer | required, 1–50; on PUT it cannot drop below the seats already taken (409) |
| `venue_id` | integer \| null | optional; the venue the table is placed in. Unknown venue → 404. Venue already has `max_tables` tables, or the venue's tables would exceed `max_guests` seats in total → 409. PUT replaces the whole table, so omit/`null` un-places it |

```json
{ "name": "Head table", "capacity": 8, "venue_id": 1 }
```

## Table response object

```json
{ "id": 1, "name": "Head table", "capacity": 8, "seats_taken": 3, "created_at": "2026-11-12T12:00:00.000000", "venue_id": 1 }
```

`seats_taken` is the sum of `amount_of_people` over the registrations seated there.
`GET /tables/{id}/registrations` returns an array of registration objects (see above), ordered by `id`.

## Venue request body (POST, PUT `/venues/`)

| Field          | Type     | Rules                                                     |
|----------------|----------|-----------------------------------------------------------|
| `name`         | string   | required, 1–100 chars                                     |
| `address`      | string   | required, 1–255 chars                                     |
| `booking_time` | datetime | required, ISO 8601, e.g. `2027-06-20T18:00:00`            |
| `max_tables`   | integer  | required, 1–200; on PUT cannot drop below the current number of tables (409) |
| `max_guests`   | integer  | required, 1–5000; on PUT cannot drop below the seats the venue's tables already use (409) |

```json
{ "name": "Grand Hall", "address": "1 Abay Ave, Almaty", "booking_time": "2027-06-20T18:00:00", "max_tables": 5, "max_guests": 30 }
```

## Venue response object

```json
{
  "id": 1, "name": "Grand Hall", "address": "1 Abay Ave, Almaty",
  "booking_time": "2027-06-20T18:00:00", "max_tables": 5, "max_guests": 30,
  "tables_count": 2, "capacity_used": 10, "created_at": "2026-11-12T13:00:00.000000"
}
```

`tables_count` is the number of tables placed in the venue and `capacity_used` is the sum of their `capacity`.
`GET /venues/{id}/tables` returns an array of table objects (see above), ordered by `id`.
`DELETE /venues/{id}` returns **409** while the venue still has tables.

## Errors

| Status | Meaning | Body |
|--------|---------|------|
| 404 | No registration with that ID | `{"detail": "Registration with id 99 not found"}` |
| 404 | No venue with that ID (or unknown `venue_id` on a table) | `{"detail": "Venue with id 99 not found"}` |
| 404 | No table with that ID (or unknown `table_id` when seating) | `{"detail": "Table with id 99 not found"}` |
| 409 | Duplicate table name; table has too few seats; capacity or venue limits cut below current use; venue full; deleting a venue that has tables; guest not attending | `{"detail": "Table 'T1' has 1 free seat(s); 2 requested"}` |
| 422 | Validation failed (bad body or non-integer ID) | FastAPI validation error list |
| 500 | Database error (details are logged, not returned) | `{"detail": "Database error"}` |

## Examples

Add `-H "Authorization: Bearer $TOKEN"` to every call that needs a token.

```bash
curl -X POST   localhost:8000/registration/ -H "Content-Type: application/json" \
     -d '{"name":"Aigerim","surname":"Sadykova","attending":true,"amount_of_people":2}'
curl           localhost:8000/registration/
curl           localhost:8000/registration/1
curl -X PUT    localhost:8000/registration/1 -H "Content-Type: application/json" \
     -d '{"name":"Aigerim","surname":"Sadykova","attending":true,"amount_of_people":4}'
curl -X DELETE localhost:8000/registration/1

curl -X POST   localhost:8000/tables/ -H "Content-Type: application/json" -d '{"name":"Head table","capacity":8}'
curl -X PATCH  localhost:8000/registration/1/table -H "Content-Type: application/json" -d '{"table_id":1}'
curl           localhost:8000/tables/1/registrations
curl -X DELETE localhost:8000/tables/1

curl -X POST   localhost:8000/venues/ -H "Content-Type: application/json" \
     -d '{"name":"Grand Hall","address":"1 Abay Ave, Almaty","booking_time":"2027-06-20T18:00:00","max_tables":5,"max_guests":30}'
curl -X POST   localhost:8000/tables/ -H "Content-Type: application/json" -d '{"name":"T1","capacity":8,"venue_id":1}'
curl           localhost:8000/venues/1/tables
curl -X DELETE localhost:8000/venues/1   # 409 while tables remain
```
