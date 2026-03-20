from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.health import router as health_router
from app.routes.imports import router as imports_router
from app.routes.practice import router as practice_router
from app.routes.stats import router as stats_router
from app.routes.users import router as users_router
from app.routes.wrong_book import router as wrong_book_router


def create_app() -> FastAPI:
    app = FastAPI(title="PDF Quiz API")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(health_router)
    app.include_router(imports_router)
    app.include_router(users_router)
    app.include_router(practice_router)
    app.include_router(wrong_book_router)
    app.include_router(stats_router)
    return app
