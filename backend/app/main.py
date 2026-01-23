from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import RedirectResponse
from .database import init_db
from .routes import auth, dataset as dataset_router
from .models import user, dataset as dataset_model, dataset_version, dataset_share
import os
from pathlib import Path

app = FastAPI(title="Data Provenance Engine")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Root redirect
@app.get("/")
async def root():
    return RedirectResponse(url="/index.html")

# Include routers BEFORE mounting static files
app.include_router(auth.router)
app.include_router(dataset_router.router)

# Mount frontend static files at root
backend_dir = Path(__file__).parent.parent.parent
frontend_path = str(backend_dir / "frontend")
app.mount("/", StaticFiles(directory=frontend_path, html=True), name="frontend")

# Initialize database
@app.on_event("startup")
def startup_event():
    init_db()