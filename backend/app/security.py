import hashlib
import secrets
from datetime import UTC, datetime, timedelta

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import SESSION_HOURS
from app.models import Sessao, Usuario

hasher = PasswordHasher()
COOKIE_NAME = "printai_sessao"


def hash_senha(senha: str) -> str:
    return hasher.hash(senha)


def conferir_senha(senha: str, senha_hash: str) -> bool:
    try:
        return hasher.verify(senha_hash, senha)
    except (InvalidHashError, VerifyMismatchError):
        return False


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def criar_sessao(db: Session, usuario: Usuario) -> str:
    token = secrets.token_urlsafe(48)
    sessao = Sessao(
        usuario_id=usuario.id,
        token_hash=hash_token(token),
        expira_em=datetime.now(UTC) + timedelta(hours=SESSION_HOURS),
    )
    db.add(sessao)
    db.commit()
    return token


def usuario_da_sessao(db: Session, token: str | None) -> Usuario | None:
    if not token:
        return None
    sessao = db.scalar(select(Sessao).where(Sessao.token_hash == hash_token(token)))
    if sessao is None:
        return None
    expira = sessao.expira_em
    if expira.tzinfo is None:
        expira = expira.replace(tzinfo=UTC)
    if expira < datetime.now(UTC):
        db.delete(sessao)
        db.commit()
        return None
    usuario = db.get(Usuario, sessao.usuario_id)
    if usuario is None or not usuario.ativo:
        return None
    return usuario


def encerrar_sessao(db: Session, token: str | None) -> None:
    if not token:
        return
    sessao = db.scalar(select(Sessao).where(Sessao.token_hash == hash_token(token)))
    if sessao is not None:
        db.delete(sessao)
        db.commit()
