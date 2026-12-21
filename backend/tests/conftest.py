import os
import tempfile

os.environ["DATABASE_URL"] = "sqlite:///" + tempfile.mktemp(suffix=".db")
os.environ["COOKIE_SECURE"] = "false"

import pytest
from fastapi.testclient import TestClient

from app.database import Base, SessionLocal, engine
from app.main import app
from app.models import Usuario
from app.security import hash_senha


@pytest.fixture(autouse=True)
def banco_limpo():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def cliente_http():
    with TestClient(app) as client:
        yield client


def cadastrar(client: TestClient, email: str, papel: str) -> dict:
    resposta = client.post(
        "/cadastro",
        json={
            "nome": "Pessoa Teste",
            "email": email,
            "senha": "senha-forte-123",
            "papel": papel,
            "cidade": "Belo Horizonte",
            "bairro": "Centro",
            "nivel_auxilio": "ajuda_completa" if papel == "cliente" else None,
        },
    )
    assert resposta.status_code == 201, resposta.text
    return resposta.json()


def logar(client: TestClient, email: str) -> dict:
    resposta = client.post("/login", json={"email": email, "senha": "senha-forte-123"})
    assert resposta.status_code == 200, resposta.text
    return resposta.json()


def novo_usuario(email: str, papel: str) -> TestClient:
    client = TestClient(app)
    cadastrar(client, email, papel)
    logar(client, email)
    return client


def criar_admin() -> TestClient:
    db = SessionLocal()
    admin = Usuario(
        nome="Admin Teste",
        email="admin@exemplo.com.br",
        senha_hash=hash_senha("senha-forte-123"),
        papel="admin",
        cidade="Belo Horizonte",
    )
    db.add(admin)
    db.commit()
    db.close()
    client = TestClient(app)
    logar(client, "admin@exemplo.com.br")
    return client


def pedido_valido() -> dict:
    return {
        "titulo": "Trava da porta da geladeira",
        "categoria": "reparo",
        "descricao": "Peça quebrada no clique, tenho foto e medida com régua.",
        "entrada_tipo": "peca_quebrada",
        "teto_preco_centavos": 8000,
        "entrega": "retirada",
        "prazo_dias": 5,
        "encaixe_preciso": True,
    }


def impressora_valida() -> dict:
    return {
        "marca": "Creality",
        "modelo": "Ender 3",
        "tipo": "fdm",
        "largura_cm": 22,
        "profundidade_cm": 22,
        "altura_cm": 25,
        "materiais": ["PETG", "PLA"],
        "cores": ["preto"],
        "categorias": ["reparo"],
        "preco_hora_centavos": 900,
        "retirada_local": True,
        "bairro": "Centro",
        "raio_km": 5,
        "limitacoes": "Não imprime flexível.",
    }
