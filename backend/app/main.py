from contextlib import asynccontextmanager

from fastapi import Cookie, Depends, FastAPI, HTTPException, Query, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.config import SESSION_HOURS, cookie_secure, cors_origins
from app.database import Base, engine, get_db
from app.models import Auditoria, Avaliacao, Disputa, Evidencia, Impressora, Mensagem, Padrao, Pedido, PerfilModelador, Proposta, RelatoPadrao, Usuario
from app.schemas import (
    AuditoriaOut,
    AvaliacaoIn,
    AvaliacaoOut,
    DisputaIn,
    DisputaOut,
    PerfilModeladorIn,
    PerfilModeladorOut,
    CadastroIn,
    EvidenciaIn,
    EvidenciaOut,
    ImpressoraIn,
    ImpressoraOut,
    LoginIn,
    MensagemIn,
    MensagemOut,
    PadraoIn,
    PadraoOut,
    PedidoIn,
    PedidoOut,
    PropostaIn,
    PropostaOut,
    RelatoIn,
    RelatoOut,
    StatusIn,
    UsuarioOut,
)
from app.security import COOKIE_NAME, conferir_senha, criar_sessao, encerrar_sessao, hash_senha, usuario_da_sessao
from app.services import alerta_negociacao_fora, auditar, calcular_preco, termo_recusado


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="Printai API",
    version="1.0.0",
    description="Rede local de impressão 3D guiada, com preço aberto, evidência e biblioteca de padrões de reparo.",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def cabecalhos_seguranca(request: Request, call_next):
    resposta = await call_next(request)
    resposta.headers["X-Content-Type-Options"] = "nosniff"
    resposta.headers["X-Frame-Options"] = "DENY"
    resposta.headers["Referrer-Policy"] = "no-referrer"
    resposta.headers["Cache-Control"] = "no-store"
    return resposta


def usuario_atual(
    db: Session = Depends(get_db),
    printai_sessao: str | None = Cookie(default=None),
) -> Usuario:
    usuario = usuario_da_sessao(db, printai_sessao)
    if usuario is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Faça login para continuar.")
    return usuario


def exigir_papel(usuario: Usuario, *papeis: str) -> None:
    if usuario.papel not in papeis and usuario.papel != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Seu papel não permite esta ação.")


def buscar_pedido(db: Session, pedido_id: int) -> Pedido:
    pedido = db.get(Pedido, pedido_id)
    if pedido is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pedido não encontrado.")
    return pedido


def pode_ver_pedido(usuario: Usuario, pedido: Pedido) -> bool:
    if usuario.papel == "admin":
        return True
    if usuario.id in (pedido.cliente_id, pedido.maker_id, pedido.modelador_id):
        return True
    return pedido.status == "aberto" and usuario.papel in ("maker", "modelador")


def exigir_ver_pedido(usuario: Usuario, pedido: Pedido) -> None:
    if not pode_ver_pedido(usuario, pedido):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Você não participa deste pedido.")


def padrao_out(padrao: Padrao) -> PadraoOut:
    dados = PadraoOut.model_validate(padrao)
    dados.relatos_funcionou = sum(1 for relato in padrao.relatos if relato.funcionou)
    dados.relatos_quebrou = sum(1 for relato in padrao.relatos if not relato.funcionou)
    return dados



SELOS = {
    "qualidade": "Qualidade comprovada",
    "encaixe": "Encaixe preciso",
    "prazo": "Prazo cumprido",
    "embalagem": "Boa embalagem",
    "comunicacao": "Boa comunicação",
}


def proposta_out(db: Session, proposta: Proposta) -> PropostaOut:
    dados = PropostaOut.model_validate(proposta)
    maker = db.get(Usuario, proposta.maker_id)
    if maker is not None:
        dados.maker_nome = maker.nome
        dados.maker_bairro = maker.bairro
        dados.maker_cidade = maker.cidade
    if proposta.impressora_id is not None:
        impressora = db.get(Impressora, proposta.impressora_id)
        if impressora is not None:
            dados.impressora_resumo = impressora.marca + " " + impressora.modelo + " (" + impressora.tipo.upper() + ")"
            if impressora.bairro:
                dados.maker_bairro = impressora.bairro
    dados.evidencias_anteriores = len(list(db.scalars(select(Evidencia).where(Evidencia.maker_id == proposta.maker_id, Evidencia.status == "aprovada"))))
    notas: dict[str, list[int]] = {}
    for avaliacao in db.scalars(select(Avaliacao).where(Avaliacao.avaliado_id == proposta.maker_id)):
        notas.setdefault(avaliacao.categoria, []).append(avaliacao.nota)
    dados.selos = [SELOS[categoria] for categoria, valores in notas.items() if categoria in SELOS and sum(valores) / len(valores) >= 4.5]
    return dados


@app.get("/", tags=["sistema"])
def raiz() -> dict[str, str]:
    return {"nome": "Printai API", "documentacao": "/docs", "saude": "/saude"}


@app.get("/saude", tags=["sistema"])
def saude() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/cadastro", response_model=UsuarioOut, status_code=status.HTTP_201_CREATED, tags=["conta"])
def cadastrar(dados: CadastroIn, db: Session = Depends(get_db)) -> Usuario:
    existente = db.scalar(select(Usuario).where(Usuario.email == dados.email.lower()))
    if existente is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Este email já tem conta.")
    if dados.papel != "cliente" and dados.nivel_auxilio is not None:
        raise HTTPException(status_code=422, detail="Nível de auxílio é só para quem vai imprimir.")
    usuario = Usuario(
        nome=dados.nome.strip(),
        email=dados.email.lower(),
        senha_hash=hash_senha(dados.senha),
        papel=dados.papel,
        cidade=dados.cidade.strip(),
        bairro=dados.bairro.strip(),
        nivel_auxilio=dados.nivel_auxilio,
    )
    db.add(usuario)
    db.flush()
    auditar(db, usuario.id, "cadastro", "usuario", usuario.id)
    db.commit()
    db.refresh(usuario)
    return usuario


@app.post("/login", response_model=UsuarioOut, tags=["conta"])
def login(dados: LoginIn, response: Response, db: Session = Depends(get_db)) -> Usuario:
    usuario = db.scalar(select(Usuario).where(Usuario.email == dados.email.lower()))
    if usuario is None or not usuario.ativo or not conferir_senha(dados.senha, usuario.senha_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email ou senha não conferem.")
    token = criar_sessao(db, usuario)
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        max_age=SESSION_HOURS * 3600,
        httponly=True,
        secure=cookie_secure(),
        samesite="lax",
        path="/",
    )
    auditar(db, usuario.id, "login", "usuario", usuario.id)
    db.commit()
    return usuario


@app.post("/logout", status_code=status.HTTP_204_NO_CONTENT, tags=["conta"])
def logout(
    response: Response,
    db: Session = Depends(get_db),
    printai_sessao: str | None = Cookie(default=None),
) -> Response:
    encerrar_sessao(db, printai_sessao)
    response.delete_cookie(key=COOKIE_NAME, path="/", httponly=True, secure=cookie_secure(), samesite="lax")
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@app.get("/eu", response_model=UsuarioOut, tags=["conta"])
def eu(usuario: Usuario = Depends(usuario_atual)) -> Usuario:
    return usuario


@app.post("/impressoras", response_model=ImpressoraOut, status_code=status.HTTP_201_CREATED, tags=["maker"])
def criar_impressora(
    dados: ImpressoraIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Impressora:
    exigir_papel(usuario, "maker")
    impressora = Impressora(maker_id=usuario.id, **dados.model_dump())
    db.add(impressora)
    db.flush()
    auditar(db, usuario.id, "criar_impressora", "impressora", impressora.id)
    db.commit()
    db.refresh(impressora)
    return impressora


@app.get("/impressoras", response_model=list[ImpressoraOut], tags=["maker"])
def listar_impressoras(
    tipo: str | None = None,
    material: str | None = None,
    limite: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> list[Impressora]:
    consulta = select(Impressora).where(Impressora.ativa.is_(True))
    if tipo:
        consulta = consulta.where(Impressora.tipo == tipo)
    impressoras = list(db.scalars(consulta.order_by(Impressora.id.desc()).limit(limite)))
    if material:
        alvo = material.lower()
        impressoras = [item for item in impressoras if alvo in [valor.lower() for valor in item.materiais]]
    return impressoras


@app.get("/impressoras/minhas", response_model=list[ImpressoraOut], tags=["maker"])
def minhas_impressoras(
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> list[Impressora]:
    exigir_papel(usuario, "maker")
    return list(db.scalars(select(Impressora).where(Impressora.maker_id == usuario.id).order_by(Impressora.id.desc())))


@app.patch("/impressoras/{impressora_id}", response_model=ImpressoraOut, tags=["maker"])
def atualizar_impressora(
    impressora_id: int,
    dados: ImpressoraIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Impressora:
    impressora = db.get(Impressora, impressora_id)
    if impressora is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Impressora não encontrada.")
    if impressora.maker_id != usuario.id and usuario.papel != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Esta impressora não é sua.")
    for campo, valor in dados.model_dump().items():
        setattr(impressora, campo, valor)
    auditar(db, usuario.id, "atualizar_impressora", "impressora", impressora.id)
    db.commit()
    db.refresh(impressora)
    return impressora


@app.delete("/impressoras/{impressora_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["maker"])
def excluir_impressora(
    impressora_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Response:
    impressora = db.get(Impressora, impressora_id)
    if impressora is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Impressora não encontrada.")
    if impressora.maker_id != usuario.id and usuario.papel != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Esta impressora não é sua.")
    auditar(db, usuario.id, "excluir_impressora", "impressora", impressora.id)
    db.delete(impressora)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/pedidos", response_model=PedidoOut, status_code=status.HTTP_201_CREATED, tags=["pedidos"])
def criar_pedido(
    dados: PedidoIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Pedido:
    exigir_papel(usuario, "cliente")
    termo = termo_recusado(dados.titulo + " " + dados.descricao)
    if termo is not None:
        raise HTTPException(status_code=422, detail="Este pedido envolve risco que o Printai não aceita.")
    pedido = Pedido(cliente_id=usuario.id, **dados.model_dump())
    db.add(pedido)
    db.flush()
    auditar(db, usuario.id, "criar_pedido", "pedido", pedido.id)
    db.commit()
    db.refresh(pedido)
    return pedido


@app.get("/pedidos", response_model=list[PedidoOut], tags=["pedidos"])
def listar_pedidos(
    limite: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> list[Pedido]:
    if usuario.papel == "admin":
        consulta = select(Pedido)
    elif usuario.papel == "cliente":
        consulta = select(Pedido).where(Pedido.cliente_id == usuario.id)
    elif usuario.papel == "maker":
        consulta = select(Pedido).where(or_(Pedido.status == "aberto", Pedido.maker_id == usuario.id))
    else:
        consulta = select(Pedido).where(or_(Pedido.status == "aberto", Pedido.modelador_id == usuario.id))
    return list(db.scalars(consulta.order_by(Pedido.id.desc()).limit(limite)))


@app.get("/pedidos/{pedido_id}", response_model=PedidoOut, tags=["pedidos"])
def obter_pedido(
    pedido_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Pedido:
    pedido = buscar_pedido(db, pedido_id)
    exigir_ver_pedido(usuario, pedido)
    return pedido


@app.patch("/pedidos/{pedido_id}", response_model=PedidoOut, tags=["pedidos"])
def atualizar_pedido(
    pedido_id: int,
    dados: PedidoIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Pedido:
    pedido = buscar_pedido(db, pedido_id)
    if pedido.cliente_id != usuario.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Este pedido não é seu.")
    if pedido.status != "aberto":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Pedido já em andamento não pode ser editado.")
    if termo_recusado(dados.titulo + " " + dados.descricao) is not None:
        raise HTTPException(status_code=422, detail="Este pedido envolve risco que o Printai não aceita.")
    for campo, valor in dados.model_dump().items():
        setattr(pedido, campo, valor)
    auditar(db, usuario.id, "atualizar_pedido", "pedido", pedido.id)
    db.commit()
    db.refresh(pedido)
    return pedido


@app.delete("/pedidos/{pedido_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["pedidos"])
def excluir_pedido(
    pedido_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Response:
    pedido = buscar_pedido(db, pedido_id)
    if pedido.cliente_id != usuario.id and usuario.papel != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Este pedido não é seu.")
    if pedido.status not in ("aberto", "cancelado"):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Pedido em andamento não pode ser excluído.")
    auditar(db, usuario.id, "excluir_pedido", "pedido", pedido.id)
    db.delete(pedido)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.patch("/pedidos/{pedido_id}/status", response_model=PedidoOut, tags=["pedidos"])
def mudar_status(
    pedido_id: int,
    dados: StatusIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Pedido:
    pedido = buscar_pedido(db, pedido_id)
    if dados.status == "cancelado":
        if pedido.cliente_id != usuario.id or pedido.status not in ("aberto", "aguardando_aceite"):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Este pedido não pode ser cancelado agora.")
        pedido.status = "cancelado"
        if pedido.pagamento_status == "retido":
            pedido.pagamento_status = "reembolsado"
    elif dados.status == "em_producao":
        if pedido.maker_id != usuario.id or pedido.status != "aguardando_aceite":
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Só o maker escolhido aceita o projeto.")
        pedido.status = "em_producao"
    else:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Conclusão exige evidência aprovada e recebimento confirmado.")
    auditar(db, usuario.id, "mudar_status_" + dados.status, "pedido", pedido.id)
    db.commit()
    db.refresh(pedido)
    return pedido


@app.post("/pedidos/{pedido_id}/propostas", response_model=PropostaOut, status_code=status.HTTP_201_CREATED, tags=["propostas"])
def criar_proposta(
    pedido_id: int,
    dados: PropostaIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Proposta:
    exigir_papel(usuario, "maker")
    pedido = buscar_pedido(db, pedido_id)
    if pedido.status != "aberto":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Este pedido não aceita novas propostas.")
    if dados.impressora_id is not None:
        impressora = db.get(Impressora, dados.impressora_id)
        if impressora is None or impressora.maker_id != usuario.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Use uma impressora cadastrada por você.")
    valores = calcular_preco(dados)
    proposta = Proposta(
        pedido_id=pedido.id,
        maker_id=usuario.id,
        impressora_id=dados.impressora_id,
        material=dados.material,
        prazo_dias=dados.prazo_dias,
        gramas=dados.gramas,
        modelagem_centavos=dados.modelagem_centavos,
        acabamento_centavos=dados.acabamento_centavos,
        entrega_centavos=dados.entrega_centavos,
        fila_economica=dados.fila_economica,
        **valores,
    )
    db.add(proposta)
    db.flush()
    auditar(db, usuario.id, "criar_proposta", "proposta", proposta.id)
    db.commit()
    db.refresh(proposta)
    return proposta_out(db, proposta)


@app.get("/pedidos/{pedido_id}/propostas", response_model=list[PropostaOut], tags=["propostas"])
def listar_propostas(
    pedido_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> list[Proposta]:
    pedido = buscar_pedido(db, pedido_id)
    if pedido.cliente_id == usuario.id or usuario.papel == "admin":
        consulta = select(Proposta).where(Proposta.pedido_id == pedido.id)
    elif usuario.papel == "maker":
        consulta = select(Proposta).where(Proposta.pedido_id == pedido.id, Proposta.maker_id == usuario.id)
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Você não pode ver estas propostas.")
    return [proposta_out(db, proposta) for proposta in db.scalars(consulta.order_by(Proposta.total_centavos))]


@app.post("/pedidos/{pedido_id}/propostas/{proposta_id}/escolher", response_model=PedidoOut, tags=["propostas"])
def escolher_proposta(
    pedido_id: int,
    proposta_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Pedido:
    pedido = buscar_pedido(db, pedido_id)
    if pedido.cliente_id != usuario.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Este pedido não é seu.")
    if pedido.status != "aberto":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Este pedido já tem maker escolhido.")
    proposta = db.get(Proposta, proposta_id)
    if proposta is None or proposta.pedido_id != pedido.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Proposta não encontrada neste pedido.")
    pedido.maker_id = proposta.maker_id
    pedido.proposta_escolhida_id = proposta.id
    pedido.status = "aguardando_aceite"
    pedido.pagamento_status = "retido"
    proposta.status = "escolhida"
    auditar(db, usuario.id, "escolher_proposta", "pedido", pedido.id)
    db.commit()
    db.refresh(pedido)
    return pedido


@app.get("/pedidos/{pedido_id}/mensagens", response_model=list[MensagemOut], tags=["chat"])
def listar_mensagens(
    pedido_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> list[Mensagem]:
    pedido = buscar_pedido(db, pedido_id)
    if usuario.id not in (pedido.cliente_id, pedido.maker_id, pedido.modelador_id) and usuario.papel != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Chat é só para participantes do pedido.")
    return list(db.scalars(select(Mensagem).where(Mensagem.pedido_id == pedido.id).order_by(Mensagem.id)))


@app.post("/pedidos/{pedido_id}/mensagens", response_model=MensagemOut, status_code=status.HTTP_201_CREATED, tags=["chat"])
def enviar_mensagem(
    pedido_id: int,
    dados: MensagemIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Mensagem:
    pedido = buscar_pedido(db, pedido_id)
    if usuario.id not in (pedido.cliente_id, pedido.maker_id, pedido.modelador_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Chat é só para participantes do pedido.")
    if pedido.status in ("aberto", "aguardando_aceite", "cancelado"):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Chat abre depois que o maker aceita o projeto.")
    mensagem = Mensagem(
        pedido_id=pedido.id,
        autor_id=usuario.id,
        texto=dados.texto.strip(),
        alerta_negociacao_fora=alerta_negociacao_fora(dados.texto),
    )
    db.add(mensagem)
    db.flush()
    auditar(db, usuario.id, "enviar_mensagem", "pedido", pedido.id)
    db.commit()
    db.refresh(mensagem)
    return mensagem


@app.post("/pedidos/{pedido_id}/evidencias", response_model=EvidenciaOut, status_code=status.HTTP_201_CREATED, tags=["evidencia"])
def enviar_evidencia(
    pedido_id: int,
    dados: EvidenciaIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Evidencia:
    pedido = buscar_pedido(db, pedido_id)
    if pedido.maker_id != usuario.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Só o maker do pedido envia evidência.")
    if pedido.status not in ("em_producao", "evidencia_rejeitada"):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Evidência só depois do aceite e da impressão.")
    evidencia = Evidencia(
        pedido_id=pedido.id,
        maker_id=usuario.id,
        foto_url=str(dados.foto_url),
        medida_critica_mm=dados.medida_critica_mm,
        material_real=dados.material_real,
        video_url=str(dados.video_url) if dados.video_url else None,
        embalagem_foto_url=str(dados.embalagem_foto_url) if dados.embalagem_foto_url else None,
    )
    pedido.status = "evidencia_enviada"
    db.add(evidencia)
    db.flush()
    auditar(db, usuario.id, "enviar_evidencia", "evidencia", evidencia.id)
    db.commit()
    db.refresh(evidencia)
    return evidencia


@app.get("/pedidos/{pedido_id}/evidencias", response_model=list[EvidenciaOut], tags=["evidencia"])
def listar_evidencias(
    pedido_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> list[Evidencia]:
    pedido = buscar_pedido(db, pedido_id)
    if usuario.id not in (pedido.cliente_id, pedido.maker_id) and usuario.papel != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Evidência é só para cliente e maker do pedido.")
    return list(db.scalars(select(Evidencia).where(Evidencia.pedido_id == pedido.id).order_by(Evidencia.id.desc())))


@app.post("/pedidos/{pedido_id}/evidencias/{evidencia_id}/aprovar", response_model=EvidenciaOut, tags=["evidencia"])
def aprovar_evidencia(
    pedido_id: int,
    evidencia_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Evidencia:
    pedido = buscar_pedido(db, pedido_id)
    if pedido.cliente_id != usuario.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Só o cliente aprova a evidência.")
    evidencia = db.get(Evidencia, evidencia_id)
    if evidencia is None or evidencia.pedido_id != pedido.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidência não encontrada neste pedido.")
    evidencia.status = "aprovada"
    pedido.status = "evidencia_aprovada"
    auditar(db, usuario.id, "aprovar_evidencia", "evidencia", evidencia.id)
    db.commit()
    db.refresh(evidencia)
    return evidencia


@app.post("/pedidos/{pedido_id}/evidencias/{evidencia_id}/rejeitar", response_model=EvidenciaOut, tags=["evidencia"])
def rejeitar_evidencia(
    pedido_id: int,
    evidencia_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Evidencia:
    pedido = buscar_pedido(db, pedido_id)
    if pedido.cliente_id != usuario.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Só o cliente avalia a evidência.")
    evidencia = db.get(Evidencia, evidencia_id)
    if evidencia is None or evidencia.pedido_id != pedido.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidência não encontrada neste pedido.")
    evidencia.status = "rejeitada"
    pedido.status = "evidencia_rejeitada"
    auditar(db, usuario.id, "rejeitar_evidencia", "evidencia", evidencia.id)
    db.commit()
    db.refresh(evidencia)
    return evidencia


@app.post("/pedidos/{pedido_id}/confirmar-recebimento", response_model=PedidoOut, tags=["pagamento"])
def confirmar_recebimento(
    pedido_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Pedido:
    pedido = buscar_pedido(db, pedido_id)
    if pedido.cliente_id != usuario.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Só o cliente confirma o recebimento.")
    aprovada = db.scalar(
        select(Evidencia).where(Evidencia.pedido_id == pedido.id, Evidencia.status == "aprovada")
    )
    if aprovada is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Sem evidência aprovada, o pagamento continua retido.")
    pedido.recebido = True
    pedido.status = "concluido"
    pedido.pagamento_status = "liberado"
    auditar(db, usuario.id, "confirmar_recebimento", "pedido", pedido.id)
    db.commit()
    db.refresh(pedido)
    return pedido


@app.post("/pedidos/{pedido_id}/liberar-pagamento", response_model=PedidoOut, tags=["pagamento"])
def liberar_pagamento(
    pedido_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Pedido:
    pedido = buscar_pedido(db, pedido_id)
    if pedido.cliente_id != usuario.id and usuario.papel != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Você não pode liberar este pagamento.")
    aprovada = db.scalar(
        select(Evidencia).where(Evidencia.pedido_id == pedido.id, Evidencia.status == "aprovada")
    )
    if aprovada is None or not pedido.recebido:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Pagamento só libera com evidência aprovada e recebimento confirmado.",
        )
    pedido.pagamento_status = "liberado"
    pedido.status = "concluido"
    auditar(db, usuario.id, "liberar_pagamento", "pedido", pedido.id)
    db.commit()
    db.refresh(pedido)
    return pedido


@app.get("/padroes", response_model=list[PadraoOut], tags=["biblioteca"])
def buscar_padroes(
    q: str = Query(default="", max_length=120),
    limite: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[PadraoOut]:
    consulta = select(Padrao)
    if q:
        termo = "%" + q.lower() + "%"
        consulta = consulta.where(
            or_(
                Padrao.aparelho.ilike(termo),
                Padrao.marca.ilike(termo),
                Padrao.modelo.ilike(termo),
                Padrao.peca.ilike(termo),
            )
        )
    padroes = list(db.scalars(consulta.order_by(Padrao.validado.desc(), Padrao.id.desc()).limit(limite)))
    return [padrao_out(padrao) for padrao in padroes]


@app.post("/padroes", response_model=PadraoOut, status_code=status.HTTP_201_CREATED, tags=["biblioteca"])
def criar_padrao(
    dados: PadraoIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> PadraoOut:
    padrao = Padrao(criado_por_id=usuario.id, validado=usuario.papel == "admin", **dados.model_dump())
    db.add(padrao)
    db.flush()
    auditar(db, usuario.id, "criar_padrao", "padrao", padrao.id)
    db.commit()
    db.refresh(padrao)
    return padrao_out(padrao)


@app.post("/padroes/{padrao_id}/validar", response_model=PadraoOut, tags=["biblioteca"])
def validar_padrao(
    padrao_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> PadraoOut:
    exigir_papel(usuario, "admin")
    padrao = db.get(Padrao, padrao_id)
    if padrao is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Padrão não encontrado.")
    padrao.validado = True
    auditar(db, usuario.id, "validar_padrao", "padrao", padrao.id)
    db.commit()
    db.refresh(padrao)
    return padrao_out(padrao)


@app.post("/padroes/{padrao_id}/relatos", response_model=RelatoOut, status_code=status.HTTP_201_CREATED, tags=["biblioteca"])
def relatar_padrao(
    padrao_id: int,
    dados: RelatoIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> RelatoPadrao:
    padrao = db.get(Padrao, padrao_id)
    if padrao is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Padrão não encontrado.")
    relato = RelatoPadrao(padrao_id=padrao.id, usuario_id=usuario.id, **dados.model_dump())
    db.add(relato)
    db.flush()
    auditar(db, usuario.id, "relatar_padrao", "padrao", padrao.id)
    db.commit()
    db.refresh(relato)
    return relato


@app.get("/admin/usuarios", response_model=list[UsuarioOut], tags=["admin"])
def admin_usuarios(
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> list[Usuario]:
    exigir_papel(usuario, "admin")
    return list(db.scalars(select(Usuario).order_by(Usuario.id.desc()).limit(100)))


@app.get("/admin/auditoria", response_model=list[AuditoriaOut], tags=["admin"])
def admin_auditoria(
    limite: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> list[Auditoria]:
    exigir_papel(usuario, "admin")
    return list(db.scalars(select(Auditoria).order_by(Auditoria.id.desc()).limit(limite)))


@app.delete("/pedidos/{pedido_id}/propostas/{proposta_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["propostas"])
def excluir_proposta(
    pedido_id: int,
    proposta_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Response:
    pedido = buscar_pedido(db, pedido_id)
    proposta = db.get(Proposta, proposta_id)
    if proposta is None or proposta.pedido_id != pedido.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Proposta não encontrada neste pedido.")
    if proposta.maker_id != usuario.id and usuario.papel != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Esta proposta não é sua.")
    if pedido.status != "aberto" or proposta.status != "enviada":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Proposta já escolhida não pode ser excluída.")
    auditar(db, usuario.id, "excluir_proposta", "proposta", proposta.id)
    db.delete(proposta)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/pedidos/{pedido_id}/assumir-modelagem", response_model=PedidoOut, tags=["modelador"])
def assumir_modelagem(
    pedido_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Pedido:
    exigir_papel(usuario, "modelador")
    pedido = buscar_pedido(db, pedido_id)
    if pedido.status != "aberto":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Este pedido não está aberto.")
    if pedido.entrada_tipo == "arquivo":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Este pedido já tem arquivo pronto.")
    if pedido.modelador_id is not None and pedido.modelador_id != usuario.id:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Outro modelador já assumiu este pedido.")
    pedido.modelador_id = usuario.id
    auditar(db, usuario.id, "assumir_modelagem", "pedido", pedido.id)
    db.commit()
    db.refresh(pedido)
    return pedido


@app.get("/pedidos/{pedido_id}/avaliacoes", response_model=list[AvaliacaoOut], tags=["avaliacoes"])
def listar_avaliacoes(
    pedido_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> list[Avaliacao]:
    pedido = buscar_pedido(db, pedido_id)
    exigir_ver_pedido(usuario, pedido)
    return list(db.scalars(select(Avaliacao).where(Avaliacao.pedido_id == pedido.id).order_by(Avaliacao.id)))


@app.post("/pedidos/{pedido_id}/avaliacoes", response_model=AvaliacaoOut, status_code=status.HTTP_201_CREATED, tags=["avaliacoes"])
def criar_avaliacao(
    pedido_id: int,
    dados: AvaliacaoIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Avaliacao:
    pedido = buscar_pedido(db, pedido_id)
    if usuario.id not in (pedido.cliente_id, pedido.maker_id, pedido.modelador_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Avaliação é só para participantes do pedido.")
    if pedido.status != "concluido":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Avaliação abre depois que o pedido conclui.")
    avaliado_id = pedido.maker_id if usuario.id == pedido.cliente_id else pedido.cliente_id
    if avaliado_id is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Este pedido não tem maker para avaliar.")
    existente = db.scalar(select(Avaliacao).where(Avaliacao.pedido_id == pedido.id, Avaliacao.avaliador_id == usuario.id, Avaliacao.categoria == dados.categoria))
    if existente is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Você já avaliou esta categoria neste pedido.")
    avaliacao = Avaliacao(pedido_id=pedido.id, avaliador_id=usuario.id, avaliado_id=avaliado_id, **dados.model_dump())
    db.add(avaliacao)
    db.flush()
    auditar(db, usuario.id, "criar_avaliacao", "pedido", pedido.id)
    db.commit()
    db.refresh(avaliacao)
    return avaliacao


@app.get("/pedidos/{pedido_id}/disputas", response_model=list[DisputaOut], tags=["disputas"])
def listar_disputas(
    pedido_id: int,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> list[Disputa]:
    pedido = buscar_pedido(db, pedido_id)
    if usuario.id not in (pedido.cliente_id, pedido.maker_id, pedido.modelador_id) and usuario.papel != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Disputa é só para participantes do pedido.")
    return list(db.scalars(select(Disputa).where(Disputa.pedido_id == pedido.id).order_by(Disputa.id.desc())))


@app.post("/pedidos/{pedido_id}/disputas", response_model=DisputaOut, status_code=status.HTTP_201_CREATED, tags=["disputas"])
def abrir_disputa(
    pedido_id: int,
    dados: DisputaIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
) -> Disputa:
    pedido = buscar_pedido(db, pedido_id)
    if usuario.id not in (pedido.cliente_id, pedido.maker_id, pedido.modelador_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Disputa é só para participantes do pedido.")
    if pedido.status in ("aberto", "cancelado"):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Disputa abre depois que o pedido tem maker escolhido.")
    disputa = Disputa(pedido_id=pedido.id, autor_id=usuario.id, motivo=dados.motivo.strip())
    db.add(disputa)
    db.flush()
    auditar(db, usuario.id, "abrir_disputa", "pedido", pedido.id)
    db.commit()
    db.refresh(disputa)
    return disputa


def perfil_out(db: Session, perfil: PerfilModelador) -> PerfilModeladorOut:
    dados = PerfilModeladorOut.model_validate(perfil)
    dono = db.get(Usuario, perfil.usuario_id)
    if dono is not None:
        dados.nome = dono.nome
        dados.cidade = dono.cidade
        dados.bairro = dono.bairro
    return dados


@app.get("/modeladores", response_model=list[PerfilModeladorOut], tags=["modelador"])
def listar_modeladores(db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)) -> list[PerfilModeladorOut]:
    return [perfil_out(db, perfil) for perfil in db.scalars(select(PerfilModelador).order_by(PerfilModelador.id.desc()))]


@app.get("/modelador/meu-perfil", response_model=PerfilModeladorOut, tags=["modelador"])
def meu_perfil_modelador(db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)) -> PerfilModeladorOut:
    exigir_papel(usuario, "modelador")
    perfil = db.scalar(select(PerfilModelador).where(PerfilModelador.usuario_id == usuario.id))
    if perfil is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Você ainda não cadastrou seu perfil de modelador.")
    return perfil_out(db, perfil)


@app.put("/modelador/meu-perfil", response_model=PerfilModeladorOut, tags=["modelador"])
def salvar_perfil_modelador(dados: PerfilModeladorIn, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)) -> PerfilModeladorOut:
    exigir_papel(usuario, "modelador")
    perfil = db.scalar(select(PerfilModelador).where(PerfilModelador.usuario_id == usuario.id))
    if perfil is None:
        perfil = PerfilModelador(usuario_id=usuario.id, **dados.model_dump())
        db.add(perfil)
    else:
        for campo, valor in dados.model_dump().items():
            setattr(perfil, campo, valor)
    db.flush()
    auditar(db, usuario.id, "salvar_perfil_modelador", "perfil_modelador", perfil.id)
    db.commit()
    db.refresh(perfil)
    return perfil_out(db, perfil)


@app.delete("/modelador/meu-perfil", status_code=status.HTTP_204_NO_CONTENT, tags=["modelador"])
def excluir_perfil_modelador(db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)) -> Response:
    exigir_papel(usuario, "modelador")
    perfil = db.scalar(select(PerfilModelador).where(PerfilModelador.usuario_id == usuario.id))
    if perfil is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Você ainda não cadastrou seu perfil de modelador.")
    auditar(db, usuario.id, "excluir_perfil_modelador", "perfil_modelador", perfil.id)
    db.delete(perfil)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.patch("/padroes/{padrao_id}", response_model=PadraoOut, tags=["biblioteca"])
def atualizar_padrao(padrao_id: int, dados: PadraoIn, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)) -> PadraoOut:
    padrao = db.get(Padrao, padrao_id)
    if padrao is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Padrão não encontrado.")
    if padrao.criado_por_id != usuario.id and usuario.papel != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Este padrão não é seu.")
    for campo, valor in dados.model_dump().items():
        setattr(padrao, campo, valor)
    auditar(db, usuario.id, "atualizar_padrao", "padrao", padrao.id)
    db.commit()
    db.refresh(padrao)
    return padrao_out(padrao)


@app.delete("/padroes/{padrao_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["biblioteca"])
def excluir_padrao(padrao_id: int, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)) -> Response:
    padrao = db.get(Padrao, padrao_id)
    if padrao is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Padrão não encontrado.")
    if padrao.criado_por_id != usuario.id and usuario.papel != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Este padrão não é seu.")
    auditar(db, usuario.id, "excluir_padrao", "padrao", padrao.id)
    db.delete(padrao)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/padroes/{padrao_id}/relatos", response_model=list[RelatoOut], tags=["biblioteca"])
def listar_relatos(padrao_id: int, db: Session = Depends(get_db)) -> list[RelatoPadrao]:
    padrao = db.get(Padrao, padrao_id)
    if padrao is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Padrão não encontrado.")
    return list(db.scalars(select(RelatoPadrao).where(RelatoPadrao.padrao_id == padrao.id).order_by(RelatoPadrao.id.desc())))


@app.delete("/padroes/{padrao_id}/relatos/{relato_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["biblioteca"])
def excluir_relato(padrao_id: int, relato_id: int, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)) -> Response:
    relato = db.get(RelatoPadrao, relato_id)
    if relato is None or relato.padrao_id != padrao_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Relato não encontrado neste padrão.")
    if relato.usuario_id != usuario.id and usuario.papel != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Este relato não é seu.")
    auditar(db, usuario.id, "excluir_relato", "padrao", padrao_id)
    db.delete(relato)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
