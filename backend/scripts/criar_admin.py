import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select

from app.database import Base, SessionLocal, engine
from app.models import Usuario
from app.security import hash_senha


def main() -> None:
    nome = os.environ["ADMIN_NOME"]
    email = os.environ["ADMIN_EMAIL"].lower()
    senha = os.environ["ADMIN_SENHA"]
    cidade = os.environ["ADMIN_CIDADE"]
    if len(senha) < 14:
        raise SystemExit("ADMIN_SENHA precisa ter pelo menos 14 caracteres.")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.scalar(select(Usuario).where(Usuario.email == email)) is not None:
            raise SystemExit("Este email já tem conta.")
        db.add(
            Usuario(
                nome=nome,
                email=email,
                senha_hash=hash_senha(senha),
                papel="admin",
                cidade=cidade,
            )
        )
        db.commit()
        print("Admin criado.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
