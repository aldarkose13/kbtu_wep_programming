from fastapi import FastAPI
from routers import auth, contacts, menu_items, registration, tables, users, venues

app = FastAPI()
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(registration.router)
app.include_router(contacts.router)
app.include_router(menu_items.router)
app.include_router(tables.router)
app.include_router(venues.router)


@app.get("/")
def root():
    return {"App status": "Running"}
