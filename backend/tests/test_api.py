from tests.conftest import criar_admin, impressora_valida, novo_usuario, pedido_valido


def fluxo_ate_producao():
    cliente = novo_usuario("cliente@exemplo.com.br", "cliente")
    maker = novo_usuario("maker@exemplo.com.br", "maker")
    impressora = maker.post("/impressoras", json=impressora_valida()).json()
    pedido = cliente.post("/pedidos", json=pedido_valido()).json()
    proposta = maker.post(
        "/pedidos/" + str(pedido["id"]) + "/propostas",
        json={
            "impressora_id": impressora["id"],
            "material": "PETG preto",
            "prazo_dias": 2,
            "gramas": 40,
            "preco_grama_centavos": 20,
            "horas_maquina": 2,
            "preco_hora_centavos": 900,
            "acabamento_centavos": 500,
            "entrega_centavos": 0,
            "taxa_percentual": 10,
        },
    ).json()
    cliente.post("/pedidos/" + str(pedido["id"]) + "/propostas/" + str(proposta["id"]) + "/escolher")
    maker.patch("/pedidos/" + str(pedido["id"]) + "/status", json={"status": "em_producao"})
    return cliente, maker, pedido, proposta


def test_saude_e_raiz(cliente_http):
    assert cliente_http.get("/saude").json() == {"status": "ok"}
    assert cliente_http.get("/").json()["documentacao"] == "/docs"


def test_cadastro_login_eu_e_cookie_httponly(cliente_http):
    dados = {
        "nome": "Jack Teste",
        "email": "jack@exemplo.com.br",
        "senha": "senha-forte-123",
        "papel": "cliente",
        "cidade": "Belo Horizonte",
        "nivel_auxilio": "ajuda_completa",
    }
    assert cliente_http.post("/cadastro", json=dados).status_code == 201
    login = cliente_http.post("/login", json={"email": dados["email"], "senha": dados["senha"]})
    assert login.status_code == 200
    assert "httponly" in login.headers["set-cookie"].lower()
    assert cliente_http.get("/eu").json()["email"] == dados["email"]


def test_senha_errada_e_sem_login(cliente_http):
    novo_usuario("a@exemplo.com.br", "cliente")
    assert cliente_http.get("/eu").status_code == 401
    resposta = cliente_http.post("/login", json={"email": "a@exemplo.com.br", "senha": "errada-123456"})
    assert resposta.status_code == 401


def test_cadastro_nao_cria_admin(cliente_http):
    resposta = cliente_http.post(
        "/cadastro",
        json={
            "nome": "Esperto",
            "email": "esperto@exemplo.com.br",
            "senha": "senha-forte-123",
            "papel": "admin",
            "cidade": "Belo Horizonte",
        },
    )
    assert resposta.status_code == 422


def test_nivel_auxilio_so_para_cliente(cliente_http):
    resposta = cliente_http.post(
        "/cadastro",
        json={
            "nome": "Maker",
            "email": "maker2@exemplo.com.br",
            "senha": "senha-forte-123",
            "papel": "maker",
            "cidade": "Belo Horizonte",
            "nivel_auxilio": "ajuda_completa",
        },
    )
    assert resposta.status_code == 422


def test_cliente_nao_cadastra_impressora():
    cliente = novo_usuario("cliente@exemplo.com.br", "cliente")
    assert cliente.post("/impressoras", json=impressora_valida()).status_code == 403


def test_impressora_crud_e_dono():
    maker = novo_usuario("maker@exemplo.com.br", "maker")
    outro = novo_usuario("outro@exemplo.com.br", "maker")
    criada = maker.post("/impressoras", json=impressora_valida())
    assert criada.status_code == 201
    impressora = criada.json()
    assert maker.get("/impressoras/minhas").json()[0]["id"] == impressora["id"]
    alterada = impressora_valida()
    alterada["modelo"] = "Ender 3 V3"
    assert outro.patch("/impressoras/" + str(impressora["id"]), json=alterada).status_code == 403
    assert maker.patch("/impressoras/" + str(impressora["id"]), json=alterada).json()["modelo"] == "Ender 3 V3"
    assert outro.delete("/impressoras/" + str(impressora["id"])).status_code == 403
    assert maker.delete("/impressoras/" + str(impressora["id"])).status_code == 204


def test_pedido_perigoso_recusado():
    cliente = novo_usuario("cliente@exemplo.com.br", "cliente")
    dados = pedido_valido()
    dados["titulo"] = "Peça do freio do carro"
    dados["descricao"] = "Preciso imprimir peça do freio com urgência."
    assert cliente.post("/pedidos", json=dados).status_code == 422


def test_maker_nao_cria_pedido_e_cliente_ve_o_seu():
    cliente = novo_usuario("cliente@exemplo.com.br", "cliente")
    maker = novo_usuario("maker@exemplo.com.br", "maker")
    assert maker.post("/pedidos", json=pedido_valido()).status_code == 403
    pedido = cliente.post("/pedidos", json=pedido_valido()).json()
    assert cliente.get("/pedidos").json()[0]["id"] == pedido["id"]
    assert maker.get("/pedidos/" + str(pedido["id"])).status_code == 200


def test_preco_aberto_formula():
    cliente = novo_usuario("cliente@exemplo.com.br", "cliente")
    maker = novo_usuario("maker@exemplo.com.br", "maker")
    pedido = cliente.post("/pedidos", json=pedido_valido()).json()
    proposta = maker.post(
        "/pedidos/" + str(pedido["id"]) + "/propostas",
        json={
            "material": "PETG",
            "prazo_dias": 2,
            "gramas": 40,
            "preco_grama_centavos": 20,
            "horas_maquina": 2,
            "preco_hora_centavos": 900,
            "modelagem_centavos": 1000,
            "acabamento_centavos": 500,
            "entrega_centavos": 0,
            "taxa_percentual": 10,
        },
    ).json()
    assert proposta["material_centavos"] == 800
    assert proposta["maquina_centavos"] == 1800
    assert proposta["taxa_centavos"] == 410
    assert proposta["total_centavos"] == 4510


def test_fluxo_completo_evidencia_libera_pagamento():
    cliente, maker, pedido, proposta = fluxo_ate_producao()
    atual = cliente.get("/pedidos/" + str(pedido["id"])).json()
    assert atual["status"] == "em_producao"
    assert atual["pagamento_status"] == "retido"
    mensagem = maker.post(
        "/pedidos/" + str(pedido["id"]) + "/mensagens",
        json={"texto": "Comecei sua peça, foto da primeira camada em seguida."},
    )
    assert mensagem.status_code == 201
    evidencia = maker.post(
        "/pedidos/" + str(pedido["id"]) + "/evidencias",
        json={
            "foto_url": "https://example.com/evidencia.jpg",
            "medida_critica_mm": 42,
            "material_real": "PETG preto",
            "embalagem_foto_url": "https://example.com/embalagem.jpg",
        },
    ).json()
    assert cliente.post("/pedidos/" + str(pedido["id"]) + "/liberar-pagamento").status_code == 409
    aprovada = cliente.post(
        "/pedidos/" + str(pedido["id"]) + "/evidencias/" + str(evidencia["id"]) + "/aprovar"
    )
    assert aprovada.json()["status"] == "aprovada"
    assert cliente.post("/pedidos/" + str(pedido["id"]) + "/liberar-pagamento").status_code == 409
    concluido = cliente.post("/pedidos/" + str(pedido["id"]) + "/confirmar-recebimento").json()
    assert concluido["status"] == "concluido"
    assert concluido["pagamento_status"] == "liberado"


def test_evidencia_bloqueia_recebimento_sem_aprovacao():
    cliente, maker, pedido, proposta = fluxo_ate_producao()
    assert cliente.post("/pedidos/" + str(pedido["id"]) + "/confirmar-recebimento").status_code == 409


def test_chat_fechado_antes_do_aceite():
    cliente = novo_usuario("cliente@exemplo.com.br", "cliente")
    maker = novo_usuario("maker@exemplo.com.br", "maker")
    pedido = cliente.post("/pedidos", json=pedido_valido()).json()
    proposta = maker.post(
        "/pedidos/" + str(pedido["id"]) + "/propostas",
        json={
            "material": "PETG",
            "prazo_dias": 2,
            "gramas": 10,
            "preco_grama_centavos": 20,
            "horas_maquina": 1,
            "preco_hora_centavos": 900,
        },
    ).json()
    cliente.post("/pedidos/" + str(pedido["id"]) + "/propostas/" + str(proposta["id"]) + "/escolher")
    resposta = maker.post("/pedidos/" + str(pedido["id"]) + "/mensagens", json={"texto": "Oi"})
    assert resposta.status_code == 409


def test_alerta_negociacao_fora():
    cliente, maker, pedido, proposta = fluxo_ate_producao()
    mensagem = maker.post(
        "/pedidos/" + str(pedido["id"]) + "/mensagens",
        json={"texto": "Me chama no WhatsApp e paga no Pix por fora."},
    ).json()
    assert mensagem["alerta_negociacao_fora"] is True


def test_biblioteca_busca_e_relato():
    cliente = novo_usuario("cliente@exemplo.com.br", "cliente")
    padrao = cliente.post(
        "/padroes",
        json={
            "aparelho": "geladeira",
            "marca": "Electrolux",
            "modelo": "DF42",
            "peca": "trava da porta",
            "material": "PETG",
            "medidas": "42 mm por 18 mm",
            "reforco": "Parede mais grossa no clique.",
            "licenca": "Reuso permitido com crédito.",
        },
    ).json()
    assert padrao["validado"] is False
    relato = cliente.post(
        "/padroes/" + str(padrao["id"]) + "/relatos",
        json={"funcionou": True, "comentario": "Encaixou de primeira."},
    )
    assert relato.status_code == 201
    busca = cliente.get("/padroes", params={"q": "electrolux"}).json()
    assert busca[0]["relatos_funcionou"] == 1


def test_admin_auditoria_e_permissao():
    cliente, maker, pedido, proposta = fluxo_ate_producao()
    assert cliente.get("/admin/auditoria").status_code == 403
    admin = criar_admin()
    acoes = [item["acao"] for item in admin.get("/admin/auditoria").json()]
    assert "criar_pedido" in acoes
    assert "escolher_proposta" in acoes


def test_modelador_nao_ve_propostas():
    cliente = novo_usuario("cliente@exemplo.com.br", "cliente")
    modelador = novo_usuario("modelador@exemplo.com.br", "modelador")
    pedido = cliente.post("/pedidos", json=pedido_valido()).json()
    assert modelador.get("/pedidos/" + str(pedido["id"]) + "/propostas").status_code == 403


def test_avaliacao_disputa_e_perfil_modelador(cliente_http):
    from tests.conftest import novo_usuario, pedido_valido

    cliente = novo_usuario("avalia-cliente@exemplo.com.br", "cliente")
    maker = novo_usuario("avalia-maker@exemplo.com.br", "maker")
    modelador = novo_usuario("avalia-modelador@exemplo.com.br", "modelador")
    perfil = modelador.put("/modelador/meu-perfil", json={"especialidades": ["reparo"], "programas": ["FreeCAD"], "formatos": ["STL"], "modela_por": ["foto"], "descricao": "Modelo peça quebrada por foto e medida.", "preco_base_centavos": 4000, "prazo_dias": 3, "licenca_biblioteca": True})
    assert perfil.status_code == 200, perfil.text
    assert cliente.get("/modeladores").json()[0]["nome"]
    pedido = cliente.post("/pedidos", json=pedido_valido()).json()
    assumido = modelador.post(f"/pedidos/{pedido['id']}/assumir-modelagem")
    assert assumido.status_code == 200, assumido.text
    proposta = maker.post(f"/pedidos/{pedido['id']}/propostas", json={"material": "PETG", "prazo_dias": 3, "gramas": 50, "preco_grama_centavos": 20, "horas_maquina": 2, "preco_hora_centavos": 900, "fila_economica": True}).json()
    assert proposta["fila_economica"] is True
    assert proposta["maker_nome"]
    cliente.post(f"/pedidos/{pedido['id']}/propostas/{proposta['id']}/escolher")
    disputa = cliente.post(f"/pedidos/{pedido['id']}/disputas", json={"motivo": "Quero mediação sobre o prazo combinado do pedido."})
    assert disputa.status_code == 201, disputa.text
    maker.patch(f"/pedidos/{pedido['id']}/status", json={"status": "em_producao"})
    evidencia = maker.post(f"/pedidos/{pedido['id']}/evidencias", json={"foto_url": "https://exemplo.invalid/foto.jpg", "medida_critica_mm": 42, "material_real": "PETG"}).json()
    cliente.post(f"/pedidos/{pedido['id']}/evidencias/{evidencia['id']}/aprovar")
    cliente.post(f"/pedidos/{pedido['id']}/confirmar-recebimento")
    avaliacao = cliente.post(f"/pedidos/{pedido['id']}/avaliacoes", json={"categoria": "qualidade", "nota": 5, "comentario": "Ficou firme."})
    assert avaliacao.status_code == 201, avaliacao.text
    repetida = cliente.post(f"/pedidos/{pedido['id']}/avaliacoes", json={"categoria": "qualidade", "nota": 4})
    assert repetida.status_code == 409
