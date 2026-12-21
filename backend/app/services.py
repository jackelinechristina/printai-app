import re
import unicodedata

from sqlalchemy.orm import Session

from app.models import Auditoria
from app.schemas import PropostaIn

TERMOS_RECUSADOS = (
    "freio",
    "gas encanado",
    "botijao",
    "rede eletrica",
    "alta rotacao",
    "calor alto",
    "arma",
    "airbag",
    "cinto de seguranca",
)


def normalizar(texto: str) -> str:
    sem_acento = unicodedata.normalize("NFKD", texto)
    limpo = "".join(letra for letra in sem_acento if not unicodedata.combining(letra))
    return limpo.lower()


def termo_recusado(texto: str) -> str | None:
    normalizado = normalizar(texto)
    for termo in TERMOS_RECUSADOS:
        if termo in normalizado:
            return termo
    return None


def calcular_preco(dados: PropostaIn) -> dict[str, int]:
    material = round(dados.gramas * dados.preco_grama_centavos)
    maquina = round(dados.horas_maquina * dados.preco_hora_centavos)
    subtotal = material + maquina + dados.modelagem_centavos + dados.acabamento_centavos + dados.entrega_centavos
    taxa = round(subtotal * dados.taxa_percentual / 100)
    return {
        "material_centavos": material,
        "maquina_centavos": maquina,
        "taxa_centavos": taxa,
        "total_centavos": subtotal + taxa,
    }


def alerta_negociacao_fora(texto: str) -> bool:
    normalizado = normalizar(texto)
    padroes = (r"\bpix\b", r"whatsapp", r"https?://", r"\b\d{2}\s?9\d{4}[- ]?\d{4}\b")
    return any(re.search(padrao, normalizado) for padrao in padroes)


def auditar(db: Session, usuario_id: int | None, acao: str, entidade: str, entidade_id: int | None) -> None:
    db.add(Auditoria(usuario_id=usuario_id, acao=acao, entidade=entidade, entidade_id=entidade_id))
