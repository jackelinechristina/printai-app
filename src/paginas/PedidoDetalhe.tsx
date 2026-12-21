import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { deCentavos, enviar, paraCentavos, pedir, reais, rotuloCategoria, rotuloEntrada, rotuloEntrega, rotuloPagamento, rotuloStatus } from "../api";
import type { Avaliacao, Disputa, Evidencia, Impressora, Mensagem, Pedido, Proposta, Usuario } from "../api";
import { Aviso, BotoesEditarExcluir, BotaoPrimario, BotaoSecundario, Campo, Carregando, ListaVazia, Selo, TituloTela, Voltar, classeEntrada } from "../componentes";
import { useInvalidarPedido } from "./Pedidos";

function LinhaPreco({ rotulo, centavos }: { rotulo: string; centavos: number }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <span className="text-slate-600">{rotulo}</span>
      <strong className="text-roxo">{reais(centavos)}</strong>
    </div>
  );
}

function CartaoProposta({ proposta, pedido, usuario, aoMudar }: { proposta: Proposta; pedido: Pedido; usuario: Usuario; aoMudar: () => Promise<void> }) {
  const escolher = useMutation({
    mutationFn: () => enviar<Pedido>("/pedidos/" + pedido.id + "/propostas/" + proposta.id + "/escolher", {}),
    onSuccess: aoMudar,
  });
  const excluir = useMutation({
    mutationFn: () => pedir<void>("/pedidos/" + pedido.id + "/propostas/" + proposta.id, { method: "DELETE" }),
    onSuccess: aoMudar,
  });
  const acimaDoTeto = proposta.total_centavos > pedido.teto_preco_centavos;
  return (
    <article className={"rounded-3xl border-2 bg-white p-5 shadow-sm " + (proposta.status === "escolhida" ? "border-emerald-400" : "border-purple-100")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-2xl font-extrabold text-roxo">{proposta.maker_nome || "Maker do bairro"}</h3>
          <p className="text-slate-600">
            {proposta.maker_bairro ? proposta.maker_bairro + " · " : ""}
            {proposta.maker_cidade}
            {proposta.impressora_resumo ? " · " + proposta.impressora_resumo : ""}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold text-slate-500">Total aberto</p>
          <p className="text-3xl font-extrabold text-roxo">{reais(proposta.total_centavos)}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Selo>Material {proposta.material}</Selo>
        <Selo>{proposta.prazo_dias} dias de prazo</Selo>
        <Selo>{proposta.evidencias_anteriores} evidências aprovadas antes</Selo>
        {proposta.fila_economica ? <Selo>Fila econômica com sobra de filamento</Selo> : null}
        {proposta.selos.map((selo) => (
          <Selo key={selo}>★ {selo}</Selo>
        ))}
        {proposta.status === "escolhida" ? <Selo>Proposta escolhida</Selo> : null}
      </div>
      {acimaDoTeto ? (
        <div className="mt-3">
          <Aviso tipo="info" texto={"Esta proposta passa do seu teto de " + reais(pedido.teto_preco_centavos) + ". Você não precisa aceitar."} />
        </div>
      ) : null}
      <div className="mt-4 rounded-2xl bg-purple-50 p-4">
        <LinhaPreco rotulo={"Material (" + proposta.gramas + " g)"} centavos={proposta.material_centavos} />
        <LinhaPreco rotulo="Tempo de máquina" centavos={proposta.maquina_centavos} />
        <LinhaPreco rotulo="Modelagem" centavos={proposta.modelagem_centavos} />
        <LinhaPreco rotulo="Acabamento" centavos={proposta.acabamento_centavos} />
        <LinhaPreco rotulo="Entrega" centavos={proposta.entrega_centavos} />
        <LinhaPreco rotulo="Taxa do Printai" centavos={proposta.taxa_centavos} />
        <div className="mt-2 border-t border-purple-200 pt-2">
          <LinhaPreco rotulo="Total" centavos={proposta.total_centavos} />
        </div>
      </div>
      {escolher.isError ? (
        <div className="mt-3">
          <Aviso texto={(escolher.error as Error).message} />
        </div>
      ) : null}
      {excluir.isError ? (
        <div className="mt-3">
          <Aviso texto={(excluir.error as Error).message} />
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-3">
        {usuario.id === pedido.cliente_id && pedido.status === "aberto" ? (
          <button type="button" disabled={escolher.isPending} onClick={() => escolher.mutate()} className="rounded-xl bg-roxo px-5 py-3 font-bold text-white hover:opacity-90 disabled:opacity-50">
            {escolher.isPending ? "Escolhendo…" : "Escolher este maker"}
          </button>
        ) : null}
        {usuario.id === proposta.maker_id && pedido.status === "aberto" && proposta.status === "enviada" ? (
          <button
            type="button"
            disabled={excluir.isPending}
            onClick={() => {
              if (window.confirm("Excluir sua proposta?")) excluir.mutate();
            }}
            className="rounded-xl border-2 border-red-300 bg-white px-5 py-3 font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            Excluir minha proposta
          </button>
        ) : null}
      </div>
    </article>
  );
}

function FormularioProposta({ pedido, aoMudar }: { pedido: Pedido; aoMudar: () => Promise<void> }) {
  const impressoras = useQuery({ queryKey: ["minhas-impressoras"], queryFn: () => pedir<Impressora[]>("/impressoras/minhas") });
  const [impressoraId, setImpressoraId] = useState("");
  const [material, setMaterial] = useState("PETG");
  const [prazo, setPrazo] = useState("3");
  const [gramas, setGramas] = useState("50");
  const [precoGrama, setPrecoGrama] = useState("0,20");
  const [horas, setHoras] = useState("2");
  const [precoHora, setPrecoHora] = useState("9,00");
  const [modelagem, setModelagem] = useState("0,00");
  const [acabamento, setAcabamento] = useState("0,00");
  const [entrega, setEntrega] = useState("0,00");
  const [fila, setFila] = useState(false);
  const enviarProposta = useMutation({
    mutationFn: () =>
      enviar<Proposta>("/pedidos/" + pedido.id + "/propostas", {
        impressora_id: impressoraId ? Number(impressoraId) : null,
        material,
        prazo_dias: Number(prazo),
        gramas: Number(gramas.replace(",", ".")),
        preco_grama_centavos: paraCentavos(precoGrama),
        horas_maquina: Number(horas.replace(",", ".")),
        preco_hora_centavos: paraCentavos(precoHora),
        modelagem_centavos: paraCentavos(modelagem),
        acabamento_centavos: paraCentavos(acabamento),
        entrega_centavos: paraCentavos(entrega),
        taxa_percentual: 10,
        fila_economica: fila,
      }),
    onSuccess: aoMudar,
  });
  const materialCentavos = Math.round(Number(gramas.replace(",", ".")) * paraCentavos(precoGrama));
  const maquinaCentavos = Math.round(Number(horas.replace(",", ".")) * paraCentavos(precoHora));
  const subtotal = materialCentavos + maquinaCentavos + paraCentavos(modelagem) + paraCentavos(acabamento) + paraCentavos(entrega);
  const total = subtotal + Math.round(subtotal * 0.1);
  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    enviarProposta.mutate();
  }
  return (
    <form onSubmit={aoEnviar} className="grid gap-4 rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
      <h3 className="text-2xl font-extrabold text-roxo">Sua proposta com preço aberto</h3>
      <p className="text-slate-600">O cliente vê cada parte do preço. Sem orçamento misterioso.</p>
      <Campo rotulo="Impressora que vai usar">
        <select value={impressoraId} onChange={(e) => setImpressoraId(e.target.value)} className={classeEntrada}>
          <option value="">Escolher depois</option>
          {(impressoras.data ?? []).map((impressora) => (
            <option key={impressora.id} value={impressora.id}>
              {impressora.marca} {impressora.modelo} ({impressora.tipo.toUpperCase()})
            </option>
          ))}
        </select>
      </Campo>
      {impressoras.data && impressoras.data.length === 0 ? (
        <Aviso tipo="info" texto="Você ainda não cadastrou impressora. Cadastre na área do maker para o cliente ver sua máquina, bairro e materiais." />
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Material">
          <select value={material} onChange={(e) => setMaterial(e.target.value)} className={classeEntrada}>
            {["PLA", "PETG", "ABS", "TPU", "Resina", "Nylon"].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Prazo em dias">
          <input type="number" min={1} max={180} required value={prazo} onChange={(e) => setPrazo(e.target.value)} className={classeEntrada} />
        </Campo>
        <Campo rotulo="Gramas de material">
          <input inputMode="decimal" required value={gramas} onChange={(e) => setGramas(e.target.value)} className={classeEntrada} />
        </Campo>
        <Campo rotulo="Preço por grama em reais">
          <input inputMode="decimal" required value={precoGrama} onChange={(e) => setPrecoGrama(e.target.value)} className={classeEntrada} />
        </Campo>
        <Campo rotulo="Horas de máquina">
          <input inputMode="decimal" required value={horas} onChange={(e) => setHoras(e.target.value)} className={classeEntrada} />
        </Campo>
        <Campo rotulo="Preço da hora em reais">
          <input inputMode="decimal" required value={precoHora} onChange={(e) => setPrecoHora(e.target.value)} className={classeEntrada} />
        </Campo>
        <Campo rotulo="Modelagem em reais">
          <input inputMode="decimal" value={modelagem} onChange={(e) => setModelagem(e.target.value)} className={classeEntrada} />
        </Campo>
        <Campo rotulo="Acabamento em reais">
          <input inputMode="decimal" value={acabamento} onChange={(e) => setAcabamento(e.target.value)} className={classeEntrada} />
        </Campo>
        <Campo rotulo="Entrega em reais">
          <input inputMode="decimal" value={entrega} onChange={(e) => setEntrega(e.target.value)} className={classeEntrada} />
        </Campo>
      </div>
      <label className="flex items-start gap-3 rounded-2xl bg-purple-50 p-4">
        <input type="checkbox" checked={fila} onChange={(e) => setFila(e.target.checked)} className="mt-1 h-5 w-5 accent-purple-700" />
        <span>
          <strong className="text-roxo">Fila econômica</strong>
          <span className="block text-slate-600">Você usa sobra de filamento e encaixa na fila sem pressa, por preço menor.</span>
        </span>
      </label>
      <div className="rounded-2xl bg-purple-50 p-4">
        <LinhaPreco rotulo="Material" centavos={materialCentavos} />
        <LinhaPreco rotulo="Máquina" centavos={maquinaCentavos} />
        <LinhaPreco rotulo="Modelagem" centavos={paraCentavos(modelagem)} />
        <LinhaPreco rotulo="Acabamento" centavos={paraCentavos(acabamento)} />
        <LinhaPreco rotulo="Entrega" centavos={paraCentavos(entrega)} />
        <LinhaPreco rotulo="Taxa do Printai (10%)" centavos={Math.round(subtotal * 0.1)} />
        <div className="mt-2 border-t border-purple-200 pt-2">
          <LinhaPreco rotulo="Total que o cliente vê" centavos={total} />
        </div>
      </div>
      {enviarProposta.isError ? <Aviso texto={(enviarProposta.error as Error).message} /> : null}
      {enviarProposta.isSuccess ? <Aviso tipo="ok" texto="Proposta enviada. Ela já aparece na comparação do cliente." /> : null}
      <BotaoPrimario type="submit" disabled={enviarProposta.isPending}>
        {enviarProposta.isPending ? "Enviando…" : "Enviar proposta"}
      </BotaoPrimario>
    </form>
  );
}

function Chat({ pedido, usuario, aoMudar }: { pedido: Pedido; usuario: Usuario; aoMudar: () => Promise<void> }) {
  const participante = [pedido.cliente_id, pedido.maker_id, pedido.modelador_id].includes(usuario.id);
  const aberto = participante && !["aberto", "aguardando_aceite", "cancelado"].includes(pedido.status);
  const mensagens = useQuery({
    queryKey: ["mensagens", String(pedido.id)],
    queryFn: () => pedir<Mensagem[]>("/pedidos/" + pedido.id + "/mensagens"),
    enabled: participante && pedido.status !== "aberto",
    refetchInterval: aberto ? 15000 : false,
  });
  const [texto, setTexto] = useState("");
  const enviarMensagem = useMutation({
    mutationFn: () => enviar<Mensagem>("/pedidos/" + pedido.id + "/mensagens", { texto }),
    onSuccess: async () => {
      setTexto("");
      await aoMudar();
    },
  });
  if (!participante) return null;
  return (
    <section className="rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
      <h2 className="text-2xl font-extrabold text-roxo">Chat do pedido</h2>
      {!aberto ? <p className="mt-2 text-slate-600">O chat abre depois que o maker aceita o projeto. Assim a conversa fica registrada como prova do combinado.</p> : null}
      <div className="mt-4 grid gap-3">
        {(mensagens.data ?? []).map((mensagem) => (
          <div key={mensagem.id} className={"max-w-[85%] rounded-2xl px-4 py-3 " + (mensagem.autor_id === usuario.id ? "justify-self-end bg-purple-100" : "justify-self-start bg-slate-100")}>
            <p>{mensagem.texto}</p>
            <p className="mt-1 text-xs text-slate-500">{new Date(mensagem.criado_em).toLocaleString("pt-BR")}</p>
            {mensagem.alerta_negociacao_fora ? <p className="mt-2 rounded-xl bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-900">Atenção: negociar por fora tira sua proteção de evidência e pagamento retido.</p> : null}
          </div>
        ))}
        {aberto && mensagens.data && mensagens.data.length === 0 ? <p className="text-slate-600">Nenhuma mensagem ainda. Combine medida, cor e retirada por aqui.</p> : null}
      </div>
      {aberto ? (
        <form
          className="mt-4 grid gap-3"
          onSubmit={(evento) => {
            evento.preventDefault();
            if (texto.trim()) enviarMensagem.mutate();
          }}
        >
          <Campo rotulo="Sua mensagem">
            <textarea required maxLength={3000} rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} className={classeEntrada} placeholder="Escreva aqui o combinado…" />
          </Campo>
          {enviarMensagem.isError ? <Aviso texto={(enviarMensagem.error as Error).message} /> : null}
          <BotaoPrimario type="submit" disabled={enviarMensagem.isPending || !texto.trim()}>
            {enviarMensagem.isPending ? "Enviando…" : "Enviar mensagem"}
          </BotaoPrimario>
        </form>
      ) : null}
    </section>
  );
}

function Evidencias({ pedido, usuario, aoMudar }: { pedido: Pedido; usuario: Usuario; aoMudar: () => Promise<void> }) {
  const participante = [pedido.cliente_id, pedido.maker_id].includes(usuario.id);
  const evidencias = useQuery({
    queryKey: ["evidencias", String(pedido.id)],
    queryFn: () => pedir<Evidencia[]>("/pedidos/" + pedido.id + "/evidencias"),
    enabled: participante && pedido.maker_id !== null,
  });
  const [foto, setFoto] = useState("");
  const [medida, setMedida] = useState("");
  const [material, setMaterial] = useState("PETG");
  const [video, setVideo] = useState("");
  const [embalagem, setEmbalagem] = useState("");
  const enviarEvidencia = useMutation({
    mutationFn: () =>
      enviar<Evidencia>("/pedidos/" + pedido.id + "/evidencias", {
        foto_url: foto,
        medida_critica_mm: Number(medida.replace(",", ".")),
        material_real: material,
        video_url: video || null,
        embalagem_foto_url: embalagem || null,
      }),
    onSuccess: aoMudar,
  });
  const aprovar = useMutation({
    mutationFn: (id: number) => enviar<Evidencia>("/pedidos/" + pedido.id + "/evidencias/" + id + "/aprovar", {}),
    onSuccess: aoMudar,
  });
  const rejeitar = useMutation({
    mutationFn: (id: number) => enviar<Evidencia>("/pedidos/" + pedido.id + "/evidencias/" + id + "/rejeitar", {}),
    onSuccess: aoMudar,
  });
  if (!participante || pedido.maker_id === null) return null;
  const podeEnviar = usuario.id === pedido.maker_id && ["em_producao", "evidencia_rejeitada"].includes(pedido.status);
  return (
    <section className="rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
      <h2 className="text-2xl font-extrabold text-roxo">Cartão de evidência</h2>
      <p className="mt-1 text-slate-600">Foto com régua ou paquímetro, medida crítica, material real e embalagem. Sem evidência aprovada, o pagamento continua retido.</p>
      <img src="/imagens/evidencia.jpg" alt="Exemplo de peça conferida com régua" className="mt-4 h-48 w-full rounded-2xl object-cover" loading="lazy" />
      <div className="mt-4 grid gap-4">
        {(evidencias.data ?? []).map((evidencia) => (
          <article key={evidencia.id} className="rounded-2xl border border-purple-100 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-roxo">Evidência #{evidencia.id}</strong>
              <Selo>{evidencia.status === "aprovada" ? "Aprovada" : evidencia.status === "rejeitada" ? "Ajuste pedido" : "Aguardando aprovação"}</Selo>
            </div>
            <img src={evidencia.foto_url} alt="Foto da peça pronta enviada pelo maker" className="mt-3 max-h-80 w-full rounded-2xl object-cover" loading="lazy" />
            <p className="mt-3 text-slate-700">
              Medida crítica: <strong>{evidencia.medida_critica_mm} mm</strong> · Material real: <strong>{evidencia.material_real}</strong>
            </p>
            {evidencia.video_url ? (
              <p className="mt-1">
                <a href={evidencia.video_url} target="_blank" rel="noreferrer" className="font-semibold text-roxo-claro underline">
                  Ver vídeo de encaixe
                </a>
              </p>
            ) : null}
            {evidencia.embalagem_foto_url ? <img src={evidencia.embalagem_foto_url} alt="Foto da embalagem da peça" className="mt-3 max-h-64 w-full rounded-2xl object-cover" loading="lazy" /> : null}
            {usuario.id === pedido.cliente_id && evidencia.status === "pendente" ? (
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" disabled={aprovar.isPending} onClick={() => aprovar.mutate(evidencia.id)} className="rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white hover:opacity-90 disabled:opacity-50">
                  Aprovar evidência
                </button>
                <button type="button" disabled={rejeitar.isPending} onClick={() => rejeitar.mutate(evidencia.id)} className="rounded-xl border-2 border-amber-400 bg-white px-5 py-3 font-bold text-amber-800 hover:bg-amber-50 disabled:opacity-50">
                  Pedir ajuste
                </button>
              </div>
            ) : null}
          </article>
        ))}
        {evidencias.data && evidencias.data.length === 0 ? <p className="text-slate-600">Nenhuma evidência enviada ainda.</p> : null}
      </div>
      {aprovar.isError ? <div className="mt-3"><Aviso texto={(aprovar.error as Error).message} /></div> : null}
      {rejeitar.isError ? <div className="mt-3"><Aviso texto={(rejeitar.error as Error).message} /></div> : null}
      {podeEnviar ? (
        <form
          className="mt-5 grid gap-4"
          onSubmit={(evento) => {
            evento.preventDefault();
            enviarEvidencia.mutate();
          }}
        >
          <h3 className="text-xl font-extrabold text-roxo">Enviar evidência da peça pronta</h3>
          <Campo rotulo="Link da foto com régua" ajuda="Nesta versão a foto entra por link. Upload privado entra na próxima etapa.">
            <input type="url" required value={foto} onChange={(e) => setFoto(e.target.value)} className={classeEntrada} placeholder="https://exemplo.com/foto-da-peca.jpg" />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Medida crítica em milímetros">
              <input inputMode="decimal" required value={medida} onChange={(e) => setMedida(e.target.value)} className={classeEntrada} placeholder="42,0" />
            </Campo>
            <Campo rotulo="Material real usado">
              <select value={material} onChange={(e) => setMaterial(e.target.value)} className={classeEntrada}>
                {["PLA", "PETG", "ABS", "TPU", "Resina", "Nylon"].map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </Campo>
          </div>
          <Campo rotulo="Link do vídeo de encaixe, se tiver">
            <input type="url" value={video} onChange={(e) => setVideo(e.target.value)} className={classeEntrada} placeholder="https://exemplo.com/video.mp4" />
          </Campo>
          <Campo rotulo="Link da foto da embalagem, se tiver">
            <input type="url" value={embalagem} onChange={(e) => setEmbalagem(e.target.value)} className={classeEntrada} placeholder="https://exemplo.com/embalagem.jpg" />
          </Campo>
          {enviarEvidencia.isError ? <Aviso texto={(enviarEvidencia.error as Error).message} /> : null}
          <BotaoPrimario type="submit" disabled={enviarEvidencia.isPending}>
            {enviarEvidencia.isPending ? "Enviando…" : "Enviar cartão de evidência"}
          </BotaoPrimario>
        </form>
      ) : null}
    </section>
  );
}

const categoriasAvaliacao = [
  { valor: "qualidade", rotulo: "Qualidade da peça" },
  { valor: "encaixe", rotulo: "Encaixe" },
  { valor: "prazo", rotulo: "Prazo" },
  { valor: "embalagem", rotulo: "Embalagem" },
  { valor: "comunicacao", rotulo: "Comunicação" },
];

function AvaliacoesEDisputa({ pedido, usuario, aoMudar }: { pedido: Pedido; usuario: Usuario; aoMudar: () => Promise<void> }) {
  const participante = [pedido.cliente_id, pedido.maker_id, pedido.modelador_id].includes(usuario.id);
  const avaliacoes = useQuery({
    queryKey: ["avaliacoes", String(pedido.id)],
    queryFn: () => pedir<Avaliacao[]>("/pedidos/" + pedido.id + "/avaliacoes"),
    enabled: participante,
  });
  const disputas = useQuery({
    queryKey: ["disputas", String(pedido.id)],
    queryFn: () => pedir<Disputa[]>("/pedidos/" + pedido.id + "/disputas"),
    enabled: participante && !["aberto", "cancelado"].includes(pedido.status),
  });
  const [notas, setNotas] = useState<Record<string, number>>({});
  const [comentario, setComentario] = useState("");
  const [motivo, setMotivo] = useState("");
  const [mostrarDisputa, setMostrarDisputa] = useState(false);
  const avaliar = useMutation({
    mutationFn: async () => {
      for (const categoria of categoriasAvaliacao) {
        const nota = notas[categoria.valor];
        if (nota) await enviar<Avaliacao>("/pedidos/" + pedido.id + "/avaliacoes", { categoria: categoria.valor, nota, comentario });
      }
    },
    onSuccess: aoMudar,
  });
  const disputar = useMutation({
    mutationFn: () => enviar<Disputa>("/pedidos/" + pedido.id + "/disputas", { motivo }),
    onSuccess: async () => {
      setMotivo("");
      setMostrarDisputa(false);
      await aoMudar();
    },
  });
  if (!participante) return null;
  const jaAvaliou = new Set((avaliacoes.data ?? []).filter((item) => item.avaliador_id === usuario.id).map((item) => item.categoria));
  return (
    <section className="rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
      <h2 className="text-2xl font-extrabold text-roxo">Avaliação e mediação</h2>
      {(avaliacoes.data ?? []).length > 0 ? (
        <div className="mt-3 grid gap-2">
          {(avaliacoes.data ?? []).map((avaliacao) => (
            <p key={avaliacao.id} className="rounded-2xl bg-purple-50 px-4 py-3">
              <strong className="text-roxo">{categoriasAvaliacao.find((item) => item.valor === avaliacao.categoria)?.rotulo ?? avaliacao.categoria}: </strong>
              {"★".repeat(avaliacao.nota)}
              {"☆".repeat(5 - avaliacao.nota)}
              {avaliacao.comentario ? " · " + avaliacao.comentario : ""}
            </p>
          ))}
        </div>
      ) : null}
      {pedido.status === "concluido" && jaAvaliou.size < categoriasAvaliacao.length ? (
        <form
          className="mt-4 grid gap-4"
          onSubmit={(evento) => {
            evento.preventDefault();
            avaliar.mutate();
          }}
        >
          <p className="text-slate-600">Avalie por categoria. Nota alta e repetida vira selo no cartão do maker.</p>
          {categoriasAvaliacao
            .filter((categoria) => !jaAvaliou.has(categoria.valor))
            .map((categoria) => (
              <div key={categoria.valor} className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-semibold text-roxo">{categoria.rotulo}</span>
                <span className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((nota) => (
                    <button
                      key={nota}
                      type="button"
                      aria-label={categoria.rotulo + ": " + nota + " de 5"}
                      onClick={() => setNotas((atual) => ({ ...atual, [categoria.valor]: nota }))}
                      className={"h-11 w-11 rounded-full text-2xl " + ((notas[categoria.valor] ?? 0) >= nota ? "bg-amber-100 text-amber-500" : "bg-slate-100 text-slate-400")}
                    >
                      ★
                    </button>
                  ))}
                </span>
              </div>
            ))}
          <Campo rotulo="Comentário, se quiser">
            <textarea rows={2} maxLength={2000} value={comentario} onChange={(e) => setComentario(e.target.value)} className={classeEntrada} placeholder="Como foi para você?" />
          </Campo>
          {avaliar.isError ? <Aviso texto={(avaliar.error as Error).message} /> : null}
          {avaliar.isSuccess ? <Aviso tipo="ok" texto="Avaliação salva. Obrigada por contar como foi." /> : null}
          <BotaoPrimario type="submit" disabled={avaliar.isPending || Object.keys(notas).length === 0}>
            {avaliar.isPending ? "Salvando…" : "Salvar avaliação"}
          </BotaoPrimario>
        </form>
      ) : null}
      {pedido.status !== "concluido" ? <p className="mt-2 text-slate-600">A avaliação por categoria abre quando o pedido conclui.</p> : null}
      {(disputas.data ?? []).map((disputa) => (
        <p key={disputa.id} className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900">
          <strong>Disputa {disputa.status}: </strong>
          {disputa.motivo}
        </p>
      ))}
      {!["aberto", "cancelado"].includes(pedido.status) ? (
        mostrarDisputa ? (
          <form
            className="mt-4 grid gap-3"
            onSubmit={(evento) => {
              evento.preventDefault();
              disputar.mutate();
            }}
          >
            <Campo rotulo="Conte o problema" ajuda="A mediação lê o chat e a evidência deste pedido. O pagamento segue retido enquanto a disputa estiver aberta e ainda não tiver sido liberado.">
              <textarea required minLength={10} maxLength={3000} rows={4} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={classeEntrada} placeholder="O que aconteceu e o que você espera?" />
            </Campo>
            {disputar.isError ? <Aviso texto={(disputar.error as Error).message} /> : null}
            <BotaoPrimario type="submit" disabled={disputar.isPending}>
              {disputar.isPending ? "Abrindo…" : "Abrir disputa"}
            </BotaoPrimario>
            <BotaoSecundario onClick={() => setMostrarDisputa(false)}>Voltar</BotaoSecundario>
          </form>
        ) : (
          <button type="button" onClick={() => setMostrarDisputa(true)} className="mt-4 rounded-xl border-2 border-amber-400 bg-white px-5 py-3 font-bold text-amber-800 hover:bg-amber-50">
            Abrir disputa e pedir mediação
          </button>
        )
      ) : null}
    </section>
  );
}

function EditarPedido({ pedido, aoMudar, fechar }: { pedido: Pedido; aoMudar: () => Promise<void>; fechar: () => void }) {
  const [titulo, setTitulo] = useState(pedido.titulo);
  const [descricao, setDescricao] = useState(pedido.descricao);
  const [categoria, setCategoria] = useState(pedido.categoria);
  const [entrada, setEntrada] = useState(pedido.entrada_tipo);
  const [teto, setTeto] = useState(deCentavos(pedido.teto_preco_centavos));
  const [prazo, setPrazo] = useState(String(pedido.prazo_dias));
  const [entrega, setEntrega] = useState(pedido.entrega);
  const salvar = useMutation({
    mutationFn: () =>
      enviar<Pedido>(
        "/pedidos/" + pedido.id,
        {
          titulo,
          descricao,
          categoria,
          entrada_tipo: entrada,
          teto_preco_centavos: paraCentavos(teto),
          prazo_dias: Number(prazo),
          entrega,
          aguenta_peso: pedido.aguenta_peso,
          enfrenta_calor: pedido.enfrenta_calor,
          enfrenta_agua: pedido.enfrenta_agua,
          tem_movimento: pedido.tem_movimento,
          encaixe_preciso: pedido.encaixe_preciso,
        },
        "PATCH",
      ),
    onSuccess: async () => {
      await aoMudar();
      fechar();
    },
  });
  return (
    <form
      className="grid gap-4 rounded-3xl border border-purple-100 bg-white p-5 shadow-sm"
      onSubmit={(evento) => {
        evento.preventDefault();
        salvar.mutate();
      }}
    >
      <h2 className="text-2xl font-extrabold text-roxo">Editar pedido</h2>
      <Campo rotulo="Nome da peça">
        <input required minLength={3} maxLength={160} value={titulo} onChange={(e) => setTitulo(e.target.value)} className={classeEntrada} />
      </Campo>
      <Campo rotulo="Descrição">
        <textarea required minLength={10} maxLength={3000} rows={4} value={descricao} onChange={(e) => setDescricao(e.target.value)} className={classeEntrada} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Categoria">
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className={classeEntrada}>
            {Object.entries(rotuloCategoria).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Ponto de partida">
          <select value={entrada} onChange={(e) => setEntrada(e.target.value)} className={classeEntrada}>
            {Object.entries(rotuloEntrada).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Teto de preço em reais">
          <input inputMode="decimal" required value={teto} onChange={(e) => setTeto(e.target.value)} className={classeEntrada} />
        </Campo>
        <Campo rotulo="Prazo em dias">
          <input type="number" min={1} max={180} required value={prazo} onChange={(e) => setPrazo(e.target.value)} className={classeEntrada} />
        </Campo>
        <Campo rotulo="Entrega">
          <select value={entrega} onChange={(e) => setEntrega(e.target.value)} className={classeEntrada}>
            {Object.entries(rotuloEntrega).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      {salvar.isError ? <Aviso texto={(salvar.error as Error).message} /> : null}
      <BotaoPrimario type="submit" disabled={salvar.isPending}>
        {salvar.isPending ? "Salvando…" : "Salvar alterações"}
      </BotaoPrimario>
      <BotaoSecundario onClick={fechar}>Cancelar edição</BotaoSecundario>
    </form>
  );
}

export function PedidoDetalhe({ usuario }: { usuario: Usuario }) {
  const { id = "" } = useParams();
  const [busca] = useSearchParams();
  const navegar = useNavigate();
  const invalidar = useInvalidarPedido(id);
  const [editando, setEditando] = useState(busca.get("editar") === "1");
  const pedidoConsulta = useQuery({ queryKey: ["pedido", id], queryFn: () => pedir<Pedido>("/pedidos/" + id) });
  const pedido = pedidoConsulta.data;
  const podePropostas = pedido !== undefined && (pedido.cliente_id === usuario.id || usuario.papel === "maker" || usuario.papel === "admin");
  const propostas = useQuery({
    queryKey: ["propostas", id],
    queryFn: () => pedir<Proposta[]>("/pedidos/" + id + "/propostas"),
    enabled: podePropostas,
  });
  const aceitar = useMutation({
    mutationFn: () => enviar<Pedido>("/pedidos/" + id + "/status", { status: "em_producao" }, "PATCH"),
    onSuccess: invalidar,
  });
  const cancelar = useMutation({
    mutationFn: () => enviar<Pedido>("/pedidos/" + id + "/status", { status: "cancelado" }, "PATCH"),
    onSuccess: invalidar,
  });
  const excluir = useMutation({
    mutationFn: () => pedir<void>("/pedidos/" + id, { method: "DELETE" }),
    onSuccess: async () => {
      await invalidar();
      navegar("/pedidos");
    },
  });
  const confirmar = useMutation({
    mutationFn: () => enviar<Pedido>("/pedidos/" + id + "/confirmar-recebimento", {}),
    onSuccess: invalidar,
  });
  const assumir = useMutation({
    mutationFn: () => enviar<Pedido>("/pedidos/" + id + "/assumir-modelagem", {}),
    onSuccess: invalidar,
  });
  if (pedidoConsulta.isPending) return <main className="mx-auto w-full max-w-4xl px-5 py-10"><Carregando texto="Abrindo o pedido…" /></main>;
  if (pedidoConsulta.isError || !pedido)
    return (
      <main className="mx-auto w-full max-w-4xl px-5 py-10">
        <Voltar para="/pedidos" texto="Voltar para os pedidos" />
        <Aviso texto={pedidoConsulta.error ? (pedidoConsulta.error as Error).message : "Pedido não encontrado."} />
      </main>
    );
  const necessidades = [
    pedido.aguenta_peso ? "Aguenta peso" : null,
    pedido.enfrenta_calor ? "Enfrenta calor" : null,
    pedido.enfrenta_agua ? "Enfrenta água" : null,
    pedido.tem_movimento ? "Tem movimento" : null,
    pedido.encaixe_preciso ? "Encaixe preciso" : null,
  ].filter(Boolean) as string[];
  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-10">
      <Voltar para="/pedidos" texto="Voltar para os pedidos" />
      <TituloTela titulo={pedido.titulo} subtitulo={pedido.descricao} />
      <div className="grid gap-5">
        <section className="rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap gap-2">
            <Selo>{rotuloStatus[pedido.status] ?? pedido.status}</Selo>
            <Selo>{rotuloCategoria[pedido.categoria] ?? pedido.categoria}</Selo>
            <Selo>{rotuloEntrada[pedido.entrada_tipo] ?? pedido.entrada_tipo}</Selo>
            <Selo>Teto {reais(pedido.teto_preco_centavos)}</Selo>
            <Selo>{pedido.prazo_dias} dias</Selo>
            <Selo>{rotuloEntrega[pedido.entrega] ?? pedido.entrega}</Selo>
            {necessidades.map((item) => (
              <Selo key={item}>{item}</Selo>
            ))}
            {pedido.modelador_id ? <Selo>Modelador no pedido</Selo> : null}
          </div>
          <p className="mt-4 text-lg font-semibold text-roxo">{rotuloPagamento[pedido.pagamento_status] ?? pedido.pagamento_status}</p>
          {pedido.recebido ? <p className="mt-1 font-medium text-emerald-700">Recebimento confirmado por você.</p> : null}
          <div className="mt-4 flex flex-wrap gap-3">
            {usuario.id === pedido.maker_id && pedido.status === "aguardando_aceite" ? (
              <button type="button" disabled={aceitar.isPending} onClick={() => aceitar.mutate()} className="rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white hover:opacity-90 disabled:opacity-50">
                {aceitar.isPending ? "Aceitando…" : "Aceitar o projeto e abrir o chat"}
              </button>
            ) : null}
            {usuario.papel === "modelador" && pedido.status === "aberto" && pedido.entrada_tipo !== "arquivo" && pedido.modelador_id === null ? (
              <button type="button" disabled={assumir.isPending} onClick={() => assumir.mutate()} className="rounded-xl bg-roxo px-5 py-3 font-bold text-white hover:opacity-90 disabled:opacity-50">
                {assumir.isPending ? "Assumindo…" : "Assumir a modelagem"}
              </button>
            ) : null}
            {usuario.id === pedido.cliente_id && pedido.status === "evidencia_aprovada" && !pedido.recebido ? (
              <button type="button" disabled={confirmar.isPending} onClick={() => confirmar.mutate()} className="rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white hover:opacity-90 disabled:opacity-50">
                {confirmar.isPending ? "Confirmando…" : "Recebi a peça, liberar pagamento"}
              </button>
            ) : null}
            {usuario.id === pedido.cliente_id && ["aberto", "aguardando_aceite"].includes(pedido.status) ? (
              <button
                type="button"
                disabled={cancelar.isPending}
                onClick={() => {
                  if (window.confirm("Cancelar este pedido?")) cancelar.mutate();
                }}
                className="rounded-xl border-2 border-red-300 bg-white px-5 py-3 font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                Cancelar pedido
              </button>
            ) : null}
            {usuario.id === pedido.cliente_id && ["aberto", "cancelado"].includes(pedido.status) ? (
              <BotoesEditarExcluir
                onEditar={() => setEditando(true)}
                onExcluir={() => {
                  if (window.confirm("Excluir este pedido de vez?")) excluir.mutate();
                }}
                excluindo={excluir.isPending}
              />
            ) : null}
          </div>
          {[aceitar, cancelar, excluir, confirmar, assumir].map((acao, indice) =>
            acao.isError ? (
              <div key={indice} className="mt-3">
                <Aviso texto={(acao.error as Error).message} />
              </div>
            ) : null,
          )}
          {confirmar.isSuccess ? (
            <div className="mt-3">
              <Aviso tipo="ok" texto="Recebimento confirmado e pagamento liberado. Agora você pode avaliar por categoria." />
            </div>
          ) : null}
        </section>
        {editando && usuario.id === pedido.cliente_id && pedido.status === "aberto" ? <EditarPedido pedido={pedido} aoMudar={invalidar} fechar={() => setEditando(false)} /> : null}
        {podePropostas ? (
          <section>
            <h2 className="mb-4 text-3xl font-extrabold text-roxo">{usuario.id === pedido.cliente_id ? "Compare os makers lado a lado" : "Propostas deste pedido"}</h2>
            {propostas.isPending ? <Carregando texto="Buscando propostas…" /> : null}
            {propostas.isError ? <Aviso texto={(propostas.error as Error).message} /> : null}
            {propostas.data && propostas.data.length === 0 ? <ListaVazia titulo="Nenhuma proposta ainda" descricao="Quando um maker mandar proposta, o preço aparece aberto aqui: material, máquina, acabamento, entrega, taxa e total." /> : null}
            <div className="grid gap-5 lg:grid-cols-2">
              {(propostas.data ?? []).map((proposta) => (
                <CartaoProposta key={proposta.id} proposta={proposta} pedido={pedido} usuario={usuario} aoMudar={invalidar} />
              ))}
            </div>
          </section>
        ) : null}
        {usuario.papel === "maker" && pedido.status === "aberto" ? <FormularioProposta pedido={pedido} aoMudar={invalidar} /> : null}
        <Chat pedido={pedido} usuario={usuario} aoMudar={invalidar} />
        <Evidencias pedido={pedido} usuario={usuario} aoMudar={invalidar} />
        <AvaliacoesEDisputa pedido={pedido} usuario={usuario} aoMudar={invalidar} />
        <p className="text-center text-slate-600">
          Precisa rever os tipos de impressão?{" "}
          <Link to="/guia" className="font-bold text-roxo-claro underline-offset-4 hover:underline">
            Abrir o guia visual
          </Link>
        </p>
      </div>
    </main>
  );
}
