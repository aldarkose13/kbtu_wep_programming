from fastapi import FastAPI
from routers import registration, tables, venues

app = FastAPI()
app.include_router(registration.router)
app.include_router(tables.router)
app.include_router(venues.router)


@app.get("/")
def root():
    return {"App status": "Running"}
