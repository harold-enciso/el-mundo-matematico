from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded

from core.rate_limit import limiter
from routers import (
    auth_router,
    cursos_router,
    file_router,
    folder_router,
    juegos_router,
    kanban_router,
    legal_router,
    noti_router,
    pdf_router,
    progreso_router,
    stats_router,
    users_router,
)
from settings import CORS_Origins

app = FastAPI(
    title="El Mundo Matematico API",
    description="Contenido educativo de matemática",
    version="1.0.0",
)
app.state.limiter = limiter

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_Origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _es_error_email(error: dict) -> bool:
    ubicacion = error.get("loc", ())
    return "email" in ubicacion


def _construir_mensaje_validacion(request: Request, errors: list[dict]) -> str:
    if request.url.path.startswith("/auth") and any(
        _es_error_email(err) for err in errors
    ):
        return "Formato de email incorrecto, revisa e ingrésalo nuevamente"

    if not errors:
        return "Datos de entrada inválidos"

    primer_error = errors[0]
    mensaje = primer_error.get("msg", "Datos de entrada inválidos")
    ubicacion = [str(parte) for parte in primer_error.get("loc", ()) if parte != "body"]
    if ubicacion:
        return f"Error en '{'.'.join(ubicacion)}': {mensaje}"
    return mensaje


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self' https: data: blob: 'unsafe-inline' 'unsafe-eval';"
    )
    return response


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
    return JSONResponse(
        status_code=429,
        content={"detail": "Has superado el límite de peticiones. Inténtalo más tarde."},
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    mensaje = _construir_mensaje_validacion(request, list(exc.errors()))
    return JSONResponse(
        status_code=422,
        content={"detail": mensaje},
    )


app.include_router(pdf_router.router)
app.include_router(auth_router.router)
app.include_router(noti_router.router)
app.include_router(file_router.router)
app.include_router(folder_router.router)
app.include_router(cursos_router.router)
app.include_router(users_router.router)
app.include_router(legal_router.router)
app.include_router(progreso_router.router)
app.include_router(stats_router.router)
app.include_router(kanban_router.router)
app.include_router(juegos_router.router)


@app.get("/")
def ping():
    return {"status": "ok"}