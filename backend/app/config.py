import os


def database_url() -> str:
    url = os.getenv("DATABASE_URL", "sqlite:///./printai.db")
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url.removeprefix("postgres://")
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url.removeprefix("postgresql://")
    return url


def cookie_secure() -> bool:
    return os.getenv("COOKIE_SECURE", "false").lower() == "true"


def cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173,http://localhost:4173")
    return [item.strip() for item in raw.split(",") if item.strip()]


SESSION_HOURS = int(os.getenv("SESSION_HOURS", "72"))
