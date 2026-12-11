from fastapi import FastAPI
from routers import auth, contacts, menu_items, registration, rsvp, tables, users, venues

app = FastAPI(
    title="Wedding RSVP API",
    description="Roles: guest (own RSVP), organizer (manages the wedding), admin (also manages users).",
)
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(rsvp.router)
app.include_router(registration.router)
app.include_router(contacts.router)
app.include_router(menu_items.router)
app.include_router(tables.router)
app.include_router(venues.router)


@app.get("/")
def root():
    return {"App status": "Running"}
