# API documentation

Base URL: `http://localhost:8000` (through the web app: `http://localhost:3000/api`).
Interactive docs: Swagger UI at `/docs`, OpenAPI JSON at `/openapi.json`.
All bodies are JSON. Postman collection: [`postman/Wedding_RSVP.postman_collection.json`](postman/Wedding_RSVP.postman_collection.json).

## Roles and permissions

Send `Authorization: Bearer <access_token>` on every request that needs a login.

| Role | Who | Can |
|------|-----|-----|
| *(no token)* | visitor | Read venues, tables and the menu; sign up; log in |
| `guest` | every new account | Everything a visitor can, plus manage **their own** RSVP (`/rsvp`) and their own account (`/users/me`) |
| `organizer` | the people running the wedding | Everything a guest can, plus manage venues, tables, the menu, **all** RSVPs, seating and contact details |
| `admin` | the site owner | Everything an organizer can, plus list users, change roles and delete accounts |

- Missing, expired, revoked or logged-out token → **401**. Logged in but the role is too low → **403**.
- Signup always creates a `guest`. Admins promote accounts with `PATCH /users/{id}/role`.
- The **first admin** is made on the server: sign up in the app, then run
  `docker compose exec backend python manage.py set-role <username> admin`.
  No admin or demo account is shipped with the project.

| Endpoint group | Visitor | guest | organizer | admin |
|----------------|:-:|:-:|:-:|:-:|
| `POST /auth/signup`, `POST /auth/login` | ✓ | ✓ | ✓ | ✓ |
| `GET` venues, tables, menu | ✓ | ✓ | ✓ | ✓ |
| `POST /auth/logout`, `/users/me*`, `/rsvp` | | ✓ | ✓ | ✓ |
| `GET /tables/{id}/registrations` | | | ✓ | ✓ |
| Create / change / delete venues, tables, menu | | | ✓ | ✓ |
| `/registration/*`, `/contacts/*` | | | ✓ | ✓ |
| `GET /users/`, `PATCH /users/{id}/role`, `DELETE /users/{id}` | | | | ✓ |

## Lists: search, filters, sorting, pagination

Every `GET` list endpoint marked **(page)** returns one page:

```json
{ "items": [ ... ], "total": 42, "page": 2, "limit": 10, "pages": 5 }
```

Common query parameters:

| Parameter | Default | Rules |
|-----------|---------|-------|
| `page` | `1` | ≥ 1 |
| `limit` | `10` | 1–100 |
| `sort` | see each endpoint | one of the listed fields, else 422 |
| `order` | `asc` | `asc` or `desc` |
| `search` | – | case-insensitive "contains" match, max 100 characters |

Ties are broken by `id`, so paging is stable. Invalid values return **422**.

| Endpoint | `search` matches | Filters | `sort` fields (default first) |
|----------|------------------|---------|-------------------------------|
| `GET /venues/` | name, address | `booked_from`, `booked_to` (ISO datetimes), `min_guests` | `id`, `name`, `booking_time`, `max_guests`, `created_at` |
| `GET /tables/` | name | `venue_id`, `placed` (bool: in a venue), `available` (bool: has free seats) | `id`, `name`, `capacity`, `created_at` |
| `GET /menu-items/` | name | `course` (`starter`/`main`/`dessert`/`drink`), `vegetarian` (bool) | `id`, `name`, `course`, `created_at` |
| `GET /registration/` | "name surname" | `attending` (bool), `seated` (bool), `table_id` | `id`, `name`, `surname`, `amount_of_people`, `created_at` |
| `GET /contacts/` | phone, email, notes | `has_email` (bool) | `id`, `phone`, `email`, `created_at` |
| `GET /users/` | username | `role` | `id`, `username`, `role`, `created_at` |

Examples:

```bash
curl "localhost:8000/venues/?search=almaty&sort=booking_time&order=desc&page=1&limit=5"
curl "localhost:8000/menu-items/?course=main&vegetarian=true"
curl "localhost:8000/registration/?attending=true&seated=false&sort=surname" -H "Authorization: Bearer $TOKEN"
```

## Authentication and accounts

| Method | Path | Role | Body | Success | Errors |
|--------|------|------|------|---------|--------|
| POST | `/auth/signup` | – | `{"username","password"}` | 201 user | 409 taken, 422 |
| POST | `/auth/login` | – | `{"username","password"}` | 200 `{"access_token","token_type":"bearer"}` | 401, 422 |
| POST | `/auth/logout` | any | – | 204 (this token is revoked) | 401 |
| GET | `/users/me` | any | – | 200 user | 401 |
| PATCH | `/users/me` | any | `{"username"}` | 200 user | 401, 409, 422 |
| PUT | `/users/me/password` | any | `{"current_password","new_password"}` | 200 new token (all older tokens revoked) | 400 wrong current password, 401, 422 |
| DELETE | `/users/me` | any | – | 204 (also deletes the user's own RSVP) | 401, 409 last admin |
| GET | `/users/` **(page)** | admin | – | 200 | 401, 403, 422 |
| PATCH | `/users/{id}/role` | admin | `{"role": "guest"\|"organizer"\|"admin"}` | 200 user | 401, 403, 404, 409 own role, 422 |
| DELETE | `/users/{id}` | admin | – | 204 | 401, 403, 404, 409 own account |

- User: `{"id", "username", "role", "created_at"}`. The password hash is never returned.
- Usernames: 3–50 letters, digits, `.`, `_` or `-`, stored in lower case. Passwords: 8–72 characters (≤ 72 bytes).
- Tokens expire after `JWT_EXPIRE_MINUTES`. Logout revokes only the token it was called with.

## Own RSVP (`/rsvp`, any logged-in user)

| Method | Path | Body | Success | Errors |
|--------|------|------|---------|--------|
| GET | `/rsvp` | – | 200 registration | 401, 404 not RSVPed yet |
| PUT | `/rsvp` | RSVP (below) | **201** first time, **200** after | 401, 404 unknown dish, 409 party no longer fits the table, 422 |
| DELETE | `/rsvp` | – | 204 | 401, 404 |

```json
{
  "name": "Aigerim", "surname": "Sadykova", "attending": true, "amount_of_people": 2,
  "menu_item_ids": [1, 4],
  "contact": { "phone": "+7 700 123 45 67", "email": "aigerim@example.com", "notes": "No nuts" }
}
```

- One RSVP per account; `PUT` creates or replaces it, with dishes and contact details, in one step.
- `contact: null` removes the contact details. Not attending clears the seat and the dishes.
- Guests cannot choose their table; the response shows `table_id` / `table_name` once an organizer seats them.

## Registrations (all RSVPs) – organizer

| Method | Path | Body | Success | Errors |
|--------|------|------|---------|--------|
| GET | `/registration/` **(page)** | – | 200 | 401, 403, 422 |
| GET | `/registration/{id}` | – | 200 | 401, 403, 404 |
| POST | `/registration/` | registration | 201 | 401, 403, 422 |
| PUT | `/registration/{id}` | registration | 200 | 401, 403, 404, 409, 422 |
| PATCH | `/registration/{id}` | any subset | 200 | 401, 403, 404, 409, 422 |
| DELETE | `/registration/{id}` | – | 204 | 401, 403, 404 |
| PATCH | `/registration/{id}/table` | `{"table_id": 3}` or `{"table_id": null}` | 200 | 401, 403, 404, 409, 422 |
| PUT | `/registration/{id}/menu-items` | `{"menu_item_ids": [1, 4]}` (`[]` clears) | 200 | 401, 403, 404, 409, 422 |

Registration body:

| Field | Type | Rules |
|-------|------|-------|
| `name`, `surname` | string | required, 1–100 chars |
| `attending` | boolean | required |
| `amount_of_people` | integer | 0–10; ≥ 1 when attending; forced to 0 when not |

Registration response:

```json
{
  "id": 1, "name": "Aigerim", "surname": "Sadykova", "attending": true, "amount_of_people": 2,
  "created_at": "2026-10-07T14:35:10.123456",
  "table_id": 3, "table_name": "Rose",
  "user_id": 12,
  "contact": { "id": 5, "registration_id": 1, "phone": "+7 700 123 45 67", "email": null, "notes": null, "created_at": "..." },
  "menu_item_ids": [1, 4]
}
```

`user_id` is set when a guest account made the RSVP itself, and `null` when an organizer entered it.

Seating rules (409): the guest must be attending and the table must have enough free seats.
Changing the party size returns 409 if it no longer fits the current table. Not attending un-seats the guest
and clears their dishes.

## Contacts – organizer

| Method | Path | Success | Errors |
|--------|------|---------|--------|
| GET | `/contacts/` **(page)** | 200 | 401, 403, 422 |
| GET | `/contacts/{id}` | 200 | 401, 403, 404 |
| POST | `/contacts/` | 201 | 401, 403, 404 unknown registration, 409 already has one, 422 |
| PUT, PATCH | `/contacts/{id}` | 200 | 401, 403, 404, 409, 422 |
| DELETE | `/contacts/{id}` | 204 | 401, 403, 404 |

Body: `{"registration_id", "phone" (5–30 of digits, spaces, + ( ) -), "email"?, "notes"? (≤ 500)}`.

## Venues

| Method | Path | Role | Success | Errors |
|--------|------|------|---------|--------|
| GET | `/venues/` **(page)** | – | 200 | 422 |
| GET | `/venues/{id}` | – | 200 | 404 |
| GET | `/venues/{id}/tables` | – | 200 list of tables | 404 |
| POST | `/venues/` | organizer | 201 | 401, 403, 422 |
| PUT, PATCH | `/venues/{id}` | organizer | 200 | 401, 403, 404, 409, 422 |
| DELETE | `/venues/{id}` | organizer | 204 | 401, 403, 404, 409 still has tables |

Body: `{"name" (1–100), "address" (1–255), "booking_time" (ISO datetime), "max_tables" (1–200), "max_guests" (1–5000)}`.
Response adds `id`, `tables_count`, `capacity_used` (sum of its tables' seats) and `created_at`.
Lowering `max_tables` / `max_guests` below what is already used → 409.

## Tables

| Method | Path | Role | Success | Errors |
|--------|------|------|---------|--------|
| GET | `/tables/` **(page)** | – | 200 | 422 |
| GET | `/tables/{id}` | – | 200 | 404 |
| GET | `/tables/{id}/registrations` | organizer | 200 list of registrations | 401, 403, 404 |
| POST | `/tables/` | organizer | 201 | 401, 403, 404 unknown venue, 409, 422 |
| PUT, PATCH | `/tables/{id}` | organizer | 200 | 401, 403, 404, 409, 422 |
| DELETE | `/tables/{id}` | organizer | 204 (its guests become unseated) | 401, 403, 404 |

Body: `{"name" (unique, 1–100), "capacity" (1–50), "venue_id"? }`. Response adds `id`, `seats_taken`, `created_at`.
409 when: the name is taken, the venue already has `max_tables` tables, the venue's seats would exceed
`max_guests`, or the capacity drops below the seats already taken.

## Menu items

| Method | Path | Role | Success | Errors |
|--------|------|------|---------|--------|
| GET | `/menu-items/` **(page)** | – | 200 | 422 |
| GET | `/menu-items/{id}` | – | 200 | 404 |
| POST | `/menu-items/` | organizer | 201 | 401, 403, 409 name taken, 422 |
| PUT, PATCH | `/menu-items/{id}` | organizer | 200 | 401, 403, 404, 409, 422 |
| DELETE | `/menu-items/{id}` | organizer | 204 (removed from every guest's selection) | 401, 403, 404 |

Body: `{"name" (unique, 1–100), "course": "starter"|"main"|"dessert"|"drink", "is_vegetarian": false}`.

## PATCH

Every `PATCH /{resource}/{id}` accepts any subset of the PUT fields. The merged result is validated with the
PUT rules; unknown fields return 422.

## Data model

```
User 1 ── 0..1 Registration (own RSVP)
Venue 1 ──< Table 1 ──< Registration 1 ── 0..1 ContactInfo
                        Registration >──< MenuItem   (registration_menu_items)
RevokedToken (logged-out token ids)
```

| Relation | Column | On delete |
|----------|--------|-----------|
| User 1–1 Registration | `registrations.user_id` (unique, nullable) | account deleted → its RSVP deleted |
| Venue 1–N Table | `tables.venue_id` (nullable) | RESTRICT (409 while tables remain) |
| Table 1–N Registration | `registrations.table_id` (nullable) | SET NULL (guests become unseated) |
| Registration 1–1 ContactInfo | `contact_infos.registration_id` (unique) | CASCADE |
| Registration N–N MenuItem | `registration_menu_items` | CASCADE on both sides |

## Errors

All errors are JSON: `{"detail": "..."}`, or for 422 a list of validation errors.

| Status | When |
|--------|------|
| 400 | Wrong current password when changing it |
| 401 | No token, bad / expired / logged-out / revoked token, wrong login |
| 403 | Logged in, but the role is too low |
| 404 | Unknown id (registration, table, venue, menu item, contact, user) or no own RSVP yet |
| 409 | Conflicts: taken username / table name / dish name, seats or venue limits, venue with tables, own role, last admin |
| 422 | Invalid body, path or query parameter |
| 500 | Database error (details are logged, not returned) |
