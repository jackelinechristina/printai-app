from datetime import UTC, datetime

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def agora() -> datetime:
    return datetime.now(UTC)


class Usuario(Base):
    __tablename__ = "usuarios"

    id: Mapped[int] = mapped_column(primary_key=True)
    nome: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    senha_hash: Mapped[str] = mapped_column(String(255))
    papel: Mapped[str] = mapped_column(String(20), index=True)
    cidade: Mapped[str] = mapped_column(String(120))
    bairro: Mapped[str] = mapped_column(String(120), default="")
    nivel_auxilio: Mapped[str | None] = mapped_column(String(30), nullable=True)
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)


class Sessao(Base):
    __tablename__ = "sessoes"

    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    expira_em: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)


class Impressora(Base):
    __tablename__ = "impressoras"

    id: Mapped[int] = mapped_column(primary_key=True)
    maker_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    marca: Mapped[str] = mapped_column(String(80))
    modelo: Mapped[str] = mapped_column(String(120))
    tipo: Mapped[str] = mapped_column(String(20), index=True)
    largura_cm: Mapped[float] = mapped_column(Float)
    profundidade_cm: Mapped[float] = mapped_column(Float)
    altura_cm: Mapped[float] = mapped_column(Float)
    materiais: Mapped[list] = mapped_column(JSON, default=list)
    cores: Mapped[list] = mapped_column(JSON, default=list)
    categorias: Mapped[list] = mapped_column(JSON, default=list)
    preco_hora_centavos: Mapped[int] = mapped_column(Integer)
    retirada_local: Mapped[bool] = mapped_column(Boolean, default=True)
    bairro: Mapped[str] = mapped_column(String(120), default="")
    raio_km: Mapped[float] = mapped_column(Float, default=0)
    limitacoes: Mapped[str] = mapped_column(Text, default="")
    sobras: Mapped[str] = mapped_column(Text, default="")
    calibracao: Mapped[str] = mapped_column(String(200), default="")
    manutencao: Mapped[str] = mapped_column(String(200), default="")
    agenda: Mapped[str] = mapped_column(String(300), default="")
    preco_acabamento_centavos: Mapped[int] = mapped_column(Integer, default=0)
    aceita_correio: Mapped[bool] = mapped_column(Boolean, default=False)
    ativa: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)


class Pedido(Base):
    __tablename__ = "pedidos"

    id: Mapped[int] = mapped_column(primary_key=True)
    cliente_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    maker_id: Mapped[int | None] = mapped_column(ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True, index=True)
    modelador_id: Mapped[int | None] = mapped_column(ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True)
    proposta_escolhida_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    titulo: Mapped[str] = mapped_column(String(160))
    categoria: Mapped[str] = mapped_column(String(30), index=True)
    descricao: Mapped[str] = mapped_column(Text)
    entrada_tipo: Mapped[str] = mapped_column(String(30))
    teto_preco_centavos: Mapped[int] = mapped_column(Integer)
    entrega: Mapped[str] = mapped_column(String(20))
    prazo_dias: Mapped[int] = mapped_column(Integer)
    aguenta_peso: Mapped[bool] = mapped_column(Boolean, default=False)
    enfrenta_calor: Mapped[bool] = mapped_column(Boolean, default=False)
    enfrenta_agua: Mapped[bool] = mapped_column(Boolean, default=False)
    tem_movimento: Mapped[bool] = mapped_column(Boolean, default=False)
    encaixe_preciso: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(30), default="aberto", index=True)
    pagamento_status: Mapped[str] = mapped_column(String(30), default="sem_pagamento")
    recebido: Mapped[bool] = mapped_column(Boolean, default=False)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)
    atualizado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora, onupdate=agora)

    propostas: Mapped[list["Proposta"]] = relationship(back_populates="pedido", cascade="all, delete-orphan")
    mensagens: Mapped[list["Mensagem"]] = relationship(back_populates="pedido", cascade="all, delete-orphan")
    evidencias: Mapped[list["Evidencia"]] = relationship(back_populates="pedido", cascade="all, delete-orphan")


class Proposta(Base):
    __tablename__ = "propostas"

    id: Mapped[int] = mapped_column(primary_key=True)
    pedido_id: Mapped[int] = mapped_column(ForeignKey("pedidos.id", ondelete="CASCADE"), index=True)
    maker_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    impressora_id: Mapped[int | None] = mapped_column(ForeignKey("impressoras.id", ondelete="SET NULL"), nullable=True)
    material: Mapped[str] = mapped_column(String(60))
    prazo_dias: Mapped[int] = mapped_column(Integer)
    gramas: Mapped[float] = mapped_column(Float)
    material_centavos: Mapped[int] = mapped_column(Integer)
    maquina_centavos: Mapped[int] = mapped_column(Integer)
    modelagem_centavos: Mapped[int] = mapped_column(Integer, default=0)
    acabamento_centavos: Mapped[int] = mapped_column(Integer, default=0)
    entrega_centavos: Mapped[int] = mapped_column(Integer, default=0)
    taxa_centavos: Mapped[int] = mapped_column(Integer)
    total_centavos: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="enviada")
    fila_economica: Mapped[bool] = mapped_column(Boolean, default=False)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)

    pedido: Mapped[Pedido] = relationship(back_populates="propostas")


class Mensagem(Base):
    __tablename__ = "mensagens"

    id: Mapped[int] = mapped_column(primary_key=True)
    pedido_id: Mapped[int] = mapped_column(ForeignKey("pedidos.id", ondelete="CASCADE"), index=True)
    autor_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"))
    texto: Mapped[str] = mapped_column(Text)
    alerta_negociacao_fora: Mapped[bool] = mapped_column(Boolean, default=False)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)

    pedido: Mapped[Pedido] = relationship(back_populates="mensagens")


class Evidencia(Base):
    __tablename__ = "evidencias"

    id: Mapped[int] = mapped_column(primary_key=True)
    pedido_id: Mapped[int] = mapped_column(ForeignKey("pedidos.id", ondelete="CASCADE"), index=True)
    maker_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"))
    foto_url: Mapped[str] = mapped_column(String(500))
    medida_critica_mm: Mapped[float] = mapped_column(Float)
    material_real: Mapped[str] = mapped_column(String(60))
    video_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    embalagem_foto_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="pendente")
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)

    pedido: Mapped[Pedido] = relationship(back_populates="evidencias")


class Padrao(Base):
    __tablename__ = "padroes_reparo"

    id: Mapped[int] = mapped_column(primary_key=True)
    criado_por_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"))
    aparelho: Mapped[str] = mapped_column(String(120), index=True)
    marca: Mapped[str] = mapped_column(String(80), index=True)
    modelo: Mapped[str] = mapped_column(String(120), index=True)
    peca: Mapped[str] = mapped_column(String(160), index=True)
    material: Mapped[str] = mapped_column(String(60))
    medidas: Mapped[str] = mapped_column(Text)
    reforco: Mapped[str] = mapped_column(Text, default="")
    licenca: Mapped[str] = mapped_column(String(120))
    validado: Mapped[bool] = mapped_column(Boolean, default=False)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)

    relatos: Mapped[list["RelatoPadrao"]] = relationship(back_populates="padrao", cascade="all, delete-orphan")


class RelatoPadrao(Base):
    __tablename__ = "relatos_padrao"

    id: Mapped[int] = mapped_column(primary_key=True)
    padrao_id: Mapped[int] = mapped_column(ForeignKey("padroes_reparo.id", ondelete="CASCADE"), index=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"))
    funcionou: Mapped[bool] = mapped_column(Boolean)
    comentario: Mapped[str] = mapped_column(Text, default="")
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)

    padrao: Mapped[Padrao] = relationship(back_populates="relatos")


class Auditoria(Base):
    __tablename__ = "auditoria"

    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int | None] = mapped_column(ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True)
    acao: Mapped[str] = mapped_column(String(80), index=True)
    entidade: Mapped[str] = mapped_column(String(80))
    entidade_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)


class Avaliacao(Base):
    __tablename__ = "avaliacoes"

    id: Mapped[int] = mapped_column(primary_key=True)
    pedido_id: Mapped[int] = mapped_column(ForeignKey("pedidos.id", ondelete="CASCADE"), index=True)
    avaliador_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    avaliado_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    categoria: Mapped[str] = mapped_column(String(40), index=True)
    nota: Mapped[int] = mapped_column(Integer)
    comentario: Mapped[str] = mapped_column(Text, default="")
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)


class Disputa(Base):
    __tablename__ = "disputas"

    id: Mapped[int] = mapped_column(primary_key=True)
    pedido_id: Mapped[int] = mapped_column(ForeignKey("pedidos.id", ondelete="CASCADE"), index=True)
    autor_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    motivo: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="aberta")
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)


class PerfilModelador(Base):
    __tablename__ = "perfis_modelador"

    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), unique=True, index=True)
    especialidades: Mapped[list] = mapped_column(JSON, default=list)
    programas: Mapped[list] = mapped_column(JSON, default=list)
    formatos: Mapped[list] = mapped_column(JSON, default=list)
    modela_por: Mapped[list] = mapped_column(JSON, default=list)
    descricao: Mapped[str] = mapped_column(Text, default="")
    preco_base_centavos: Mapped[int] = mapped_column(Integer, default=0)
    prazo_dias: Mapped[int] = mapped_column(Integer, default=5)
    licenca_biblioteca: Mapped[bool] = mapped_column(Boolean, default=False)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)
