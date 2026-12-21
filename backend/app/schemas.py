from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, HttpUrl

Papel = Literal["cliente", "maker", "modelador"]
NivelAuxilio = Literal["ajuda_completa", "orientacao_rapida", "ja_sei"]
TipoImpressora = Literal["fdm", "resina", "industrial"]
CategoriaPedido = Literal["reparo", "sob_medida", "decoracao", "prototipo"]
EntradaPedido = Literal["arquivo", "foto", "ideia", "peca_quebrada"]
Entrega = Literal["retirada", "correio", "tanto_faz"]


class CadastroIn(BaseModel):
    nome: str = Field(min_length=2, max_length=120)
    email: EmailStr
    senha: str = Field(min_length=10, max_length=128)
    papel: Papel
    cidade: str = Field(min_length=2, max_length=120)
    bairro: str = Field(default="", max_length=120)
    nivel_auxilio: NivelAuxilio | None = None


class LoginIn(BaseModel):
    email: EmailStr
    senha: str = Field(min_length=1, max_length=128)


class UsuarioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome: str
    email: EmailStr
    papel: str
    cidade: str
    bairro: str
    nivel_auxilio: str | None
    criado_em: datetime


class ImpressoraIn(BaseModel):
    marca: str = Field(min_length=1, max_length=80)
    modelo: str = Field(min_length=1, max_length=120)
    tipo: TipoImpressora
    largura_cm: float = Field(gt=0, le=200)
    profundidade_cm: float = Field(gt=0, le=200)
    altura_cm: float = Field(gt=0, le=200)
    materiais: list[str] = Field(min_length=1, max_length=20)
    cores: list[str] = Field(default_factory=list, max_length=30)
    categorias: list[CategoriaPedido] = Field(default_factory=list, max_length=10)
    preco_hora_centavos: int = Field(ge=0, le=1000000)
    retirada_local: bool = True
    bairro: str = Field(default="", max_length=120)
    raio_km: float = Field(default=0, ge=0, le=500)
    limitacoes: str = Field(default="", max_length=1000)
    sobras: str = Field(default="", max_length=1000)
    calibracao: str = Field(default="", max_length=200)
    manutencao: str = Field(default="", max_length=200)
    agenda: str = Field(default="", max_length=300)
    preco_acabamento_centavos: int = Field(default=0, ge=0, le=1000000)
    aceita_correio: bool = False


class ImpressoraOut(ImpressoraIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    maker_id: int
    ativa: bool
    criado_em: datetime


class PedidoIn(BaseModel):
    titulo: str = Field(min_length=3, max_length=160)
    categoria: CategoriaPedido
    descricao: str = Field(min_length=10, max_length=3000)
    entrada_tipo: EntradaPedido
    teto_preco_centavos: int = Field(gt=0, le=100000000)
    entrega: Entrega
    prazo_dias: int = Field(gt=0, le=180)
    aguenta_peso: bool = False
    enfrenta_calor: bool = False
    enfrenta_agua: bool = False
    tem_movimento: bool = False
    encaixe_preciso: bool = False


class PedidoOut(PedidoIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    cliente_id: int
    maker_id: int | None
    modelador_id: int | None
    proposta_escolhida_id: int | None
    status: str
    pagamento_status: str
    recebido: bool
    criado_em: datetime
    atualizado_em: datetime


class StatusIn(BaseModel):
    status: Literal["cancelado", "em_producao", "concluido"]


class PropostaIn(BaseModel):
    impressora_id: int | None = None
    material: str = Field(min_length=1, max_length=60)
    prazo_dias: int = Field(gt=0, le=180)
    gramas: float = Field(gt=0, le=100000)
    preco_grama_centavos: int = Field(ge=0, le=100000)
    horas_maquina: float = Field(gt=0, le=1000)
    preco_hora_centavos: int = Field(ge=0, le=1000000)
    modelagem_centavos: int = Field(default=0, ge=0, le=100000000)
    acabamento_centavos: int = Field(default=0, ge=0, le=100000000)
    entrega_centavos: int = Field(default=0, ge=0, le=100000000)
    taxa_percentual: float = Field(default=10, ge=0, le=50)
    fila_economica: bool = False


class PropostaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    pedido_id: int
    maker_id: int
    impressora_id: int | None
    material: str
    prazo_dias: int
    gramas: float
    material_centavos: int
    maquina_centavos: int
    modelagem_centavos: int
    acabamento_centavos: int
    entrega_centavos: int
    taxa_centavos: int
    total_centavos: int
    status: str
    fila_economica: bool = False
    maker_nome: str = ""
    maker_bairro: str = ""
    maker_cidade: str = ""
    impressora_resumo: str = ""
    evidencias_anteriores: int = 0
    selos: list[str] = Field(default_factory=list)
    criado_em: datetime


class MensagemIn(BaseModel):
    texto: str = Field(min_length=1, max_length=3000)


class MensagemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    pedido_id: int
    autor_id: int
    texto: str
    alerta_negociacao_fora: bool
    criado_em: datetime


class EvidenciaIn(BaseModel):
    foto_url: HttpUrl
    medida_critica_mm: float = Field(gt=0, le=10000)
    material_real: str = Field(min_length=1, max_length=60)
    video_url: HttpUrl | None = None
    embalagem_foto_url: HttpUrl | None = None


class EvidenciaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    pedido_id: int
    maker_id: int
    foto_url: str
    medida_critica_mm: float
    material_real: str
    video_url: str | None
    embalagem_foto_url: str | None
    status: str
    criado_em: datetime


class PadraoIn(BaseModel):
    aparelho: str = Field(min_length=2, max_length=120)
    marca: str = Field(min_length=1, max_length=80)
    modelo: str = Field(min_length=1, max_length=120)
    peca: str = Field(min_length=2, max_length=160)
    material: str = Field(min_length=1, max_length=60)
    medidas: str = Field(min_length=3, max_length=2000)
    reforco: str = Field(default="", max_length=2000)
    licenca: str = Field(min_length=3, max_length=120)


class PadraoOut(PadraoIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    criado_por_id: int
    validado: bool
    relatos_funcionou: int = 0
    relatos_quebrou: int = 0
    criado_em: datetime


class RelatoIn(BaseModel):
    funcionou: bool
    comentario: str = Field(default="", max_length=2000)


class RelatoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    padrao_id: int
    usuario_id: int
    funcionou: bool
    comentario: str
    criado_em: datetime


class AuditoriaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    usuario_id: int | None
    acao: str
    entidade: str
    entidade_id: int | None
    criado_em: datetime


CategoriaAvaliacao = Literal["qualidade", "encaixe", "prazo", "embalagem", "comunicacao"]


class AvaliacaoIn(BaseModel):
    categoria: CategoriaAvaliacao
    nota: int = Field(ge=1, le=5)
    comentario: str = Field(default="", max_length=2000)


class AvaliacaoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    pedido_id: int
    avaliador_id: int
    avaliado_id: int
    categoria: str
    nota: int
    comentario: str
    criado_em: datetime


class DisputaIn(BaseModel):
    motivo: str = Field(min_length=10, max_length=3000)


class DisputaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    pedido_id: int
    autor_id: int
    motivo: str
    status: str
    criado_em: datetime


class PerfilModeladorIn(BaseModel):
    especialidades: list[str] = Field(default_factory=list, max_length=20)
    programas: list[str] = Field(default_factory=list, max_length=20)
    formatos: list[str] = Field(default_factory=list, max_length=20)
    modela_por: list[str] = Field(default_factory=list, max_length=20)
    descricao: str = Field(default="", max_length=3000)
    preco_base_centavos: int = Field(default=0, ge=0, le=100000000)
    prazo_dias: int = Field(default=5, gt=0, le=180)
    licenca_biblioteca: bool = False


class PerfilModeladorOut(PerfilModeladorIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    usuario_id: int
    nome: str = ""
    cidade: str = ""
    bairro: str = ""
    criado_em: datetime
