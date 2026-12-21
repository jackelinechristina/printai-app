import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { enviar, pedir } from "../api";
import type { Padrao, Relato, Usuario } from "../api";
import { Aviso, BotoesEditarExcluir, BotaoPrimario, BotaoSecundario, Campo, Carregando, ListaVazia, Selo, TituloTela, Voltar, classeEntrada } from "../componentes";

interface FormularioPadrao {
  aparelho: string;
  marca: string;
  modelo: string;
  peca: string;
  material: string;
  medidas: string;
  reforco: string;
  licenca: string;
}

const vazio: FormularioPadrao = { aparelho: "", marca: "", modelo: "", peca: "", material: "PETG", medidas: "", reforco: "", licenca: "Uso pessoal, com crédito à autora ou ao autor" };

function Relatos({ padrao, usuario }: { padrao: Padrao; usuario: Usuario | null }) {
  const clienteConsultas = useQueryClient();
  const relatos = useQuery({ queryKey: ["relatos", padrao.id], queryFn: () => pedir<Relato[]>("/padroes/" + padrao.id + "/relatos") });
  const [comentario, setComentario] = useState("");
  async function atualizar() {
    await clienteConsultas.invalidateQueries({ queryKey: ["relatos", padrao.id] });
    await clienteConsultas.invalidateQueries({ queryKey: ["padroes"] });
  }
  const relatar = useMutation({
    mutationFn: (funcionou: boolean) => enviar<Relato>("/padroes/" + padrao.id + "/relatos", { funcionou, comentario }),
    onSuccess: async () => {
      setComentario("");
      await atualizar();
    },
  });
  const excluir = useMutation({
    mutationFn: (id: number) => pedir<void>("/padroes/" + padrao.id + "/relatos/" + id, { method: "DELETE" }),
    onSuccess: atualizar,
  });
  return (
    <div className="mt-4 border-t border-purple-100 pt-4">
      <p className="font-semibold text-roxo">
        Relatos: {padrao.relatos_funcionou} funcionou · {padrao.relatos_quebrou} quebrou
      </p>
      <div className="mt-2 grid gap-2">
        {(relatos.data ?? []).map((relato) => (
          <div key={relato.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-purple-50 px-4 py-3">
            <span>
              <strong>{relato.funcionou ? "Funcionou" : "Quebrou"}</strong>
              {relato.comentario ? " · " + relato.comentario : ""}
            </span>
            {usuario && relato.usuario_id === usuario.id ? (
              <button
                type="button"
                disabled={excluir.isPending}
                onClick={() => {
                  if (window.confirm("Excluir seu relato?")) excluir.mutate(relato.id);
                }}
                className="rounded-xl border-2 border-red-300 bg-white px-3 py-1 font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                Excluir
              </button>
            ) : null}
          </div>
        ))}
      </div>
      {usuario ? (
        <div className="mt-3 grid gap-3">
          <Campo rotulo="Seu relato, se você já usou este padrão">
            <input maxLength={2000} value={comentario} onChange={(e) => setComentario(e.target.value)} className={classeEntrada} placeholder="Imprimi em PETG e encaixou de primeira" />
          </Campo>
          {relatar.isError ? <Aviso texto={(relatar.error as Error).message} /> : null}
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={relatar.isPending} onClick={() => relatar.mutate(true)} className="rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white hover:opacity-90 disabled:opacity-50">
              Funcionou para mim
            </button>
            <button type="button" disabled={relatar.isPending} onClick={() => relatar.mutate(false)} className="rounded-xl border-2 border-red-300 bg-white px-5 py-3 font-bold text-red-700 hover:bg-red-50 disabled:opacity-50">
              Quebrou para mim
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-slate-600">Entre na sua conta para deixar um relato.</p>
      )}
    </div>
  );
}

export function Biblioteca({ usuario }: { usuario: Usuario | null }) {
  const clienteConsultas = useQueryClient();
  const [busca, setBusca] = useState("");
  const [termo, setTermo] = useState("");
  const [formulario, setFormulario] = useState<FormularioPadrao>(vazio);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const padroes = useQuery({
    queryKey: ["padroes", termo],
    queryFn: () => pedir<Padrao[]>("/padroes" + (termo ? "?q=" + encodeURIComponent(termo) : "")),
  });
  async function atualizar() {
    await clienteConsultas.invalidateQueries({ queryKey: ["padroes"] });
  }
  const salvar = useMutation({
    mutationFn: () => (editandoId ? enviar<Padrao>("/padroes/" + editandoId, formulario, "PATCH") : enviar<Padrao>("/padroes", formulario)),
    onSuccess: async () => {
      await atualizar();
      setFormulario(vazio);
      setEditandoId(null);
      setMostrarFormulario(false);
    },
  });
  const excluir = useMutation({
    mutationFn: (id: number) => pedir<void>("/padroes/" + id, { method: "DELETE" }),
    onSuccess: atualizar,
  });
  function aoBuscar(evento: FormEvent) {
    evento.preventDefault();
    setTermo(busca.trim());
  }
  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    salvar.mutate();
  }
  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-10">
      <Voltar para={usuario ? "/app" : "/"} texto={usuario ? "Voltar para o início" : "Voltar para o começo"} />
      <TituloTela titulo="Biblioteca de padrões de reparo" subtitulo="Peça que já foi resolvida uma vez não precisa ser inventada de novo. Busque por aparelho, marca, modelo ou peça." />
      <form onSubmit={aoBuscar} className="mb-6 grid gap-3 sm:grid-cols-[1fr_auto]">
        <input value={busca} onChange={(e) => setBusca(e.target.value)} className={classeEntrada} placeholder="Exemplo: geladeira, trava, Consul" aria-label="Buscar padrão" />
        <button type="submit" className="rounded-xl bg-roxo px-6 py-3 font-bold text-white hover:opacity-90">
          Buscar
        </button>
      </form>
      {usuario ? (
        <div className="mb-6 max-w-sm">
          <BotaoSecundario
            onClick={() => {
              setEditandoId(null);
              setFormulario(vazio);
              setMostrarFormulario(true);
            }}
          >
            Cadastrar um padrão
          </BotaoSecundario>
        </div>
      ) : null}
      {mostrarFormulario && usuario ? (
        <form onSubmit={aoSalvar} className="mb-8 grid gap-4 rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-extrabold text-roxo">{editandoId ? "Editar padrão" : "Novo padrão de reparo"}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Aparelho">
              <input required minLength={2} maxLength={120} value={formulario.aparelho} onChange={(e) => setFormulario({ ...formulario, aparelho: e.target.value })} className={classeEntrada} placeholder="Geladeira" />
            </Campo>
            <Campo rotulo="Marca">
              <input required maxLength={80} value={formulario.marca} onChange={(e) => setFormulario({ ...formulario, marca: e.target.value })} className={classeEntrada} placeholder="Marca do aparelho" />
            </Campo>
            <Campo rotulo="Modelo">
              <input required maxLength={120} value={formulario.modelo} onChange={(e) => setFormulario({ ...formulario, modelo: e.target.value })} className={classeEntrada} placeholder="Modelo do aparelho" />
            </Campo>
            <Campo rotulo="Peça">
              <input required minLength={2} maxLength={160} value={formulario.peca} onChange={(e) => setFormulario({ ...formulario, peca: e.target.value })} className={classeEntrada} placeholder="Trava da porta" />
            </Campo>
            <Campo rotulo="Material recomendado">
              <select value={formulario.material} onChange={(e) => setFormulario({ ...formulario, material: e.target.value })} className={classeEntrada}>
                {["PLA", "PETG", "ABS", "TPU", "Resina", "Nylon"].map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Licença de reuso">
              <input required minLength={3} maxLength={120} value={formulario.licenca} onChange={(e) => setFormulario({ ...formulario, licenca: e.target.value })} className={classeEntrada} />
            </Campo>
          </div>
          <Campo rotulo="Medidas">
            <textarea required minLength={3} maxLength={2000} rows={3} value={formulario.medidas} onChange={(e) => setFormulario({ ...formulario, medidas: e.target.value })} className={classeEntrada} placeholder="42 mm de largura, furo de 4 mm a 8 mm da borda" />
          </Campo>
          <Campo rotulo="Reforço que funcionou">
            <textarea maxLength={2000} rows={2} value={formulario.reforco} onChange={(e) => setFormulario({ ...formulario, reforco: e.target.value })} className={classeEntrada} placeholder="Parede mais grossa no clique" />
          </Campo>
          {salvar.isError ? <Aviso texto={(salvar.error as Error).message} /> : null}
          <BotaoPrimario type="submit" disabled={salvar.isPending}>
            {salvar.isPending ? "Salvando…" : editandoId ? "Salvar alterações" : "Cadastrar padrão"}
          </BotaoPrimario>
          <BotaoSecundario
            onClick={() => {
              setMostrarFormulario(false);
              setEditandoId(null);
            }}
          >
            Cancelar
          </BotaoSecundario>
        </form>
      ) : null}
      {padroes.isPending ? <Carregando texto="Buscando padrões…" /> : null}
      {padroes.isError ? <Aviso texto={(padroes.error as Error).message} /> : null}
      {padroes.data && padroes.data.length === 0 ? <ListaVazia titulo="Nenhum padrão encontrado" descricao="Tente outra palavra ou cadastre o padrão quando sua peça ficar pronta. A próxima pessoa agradece." /> : null}
      <div className="grid gap-5">
        {(padroes.data ?? []).map((padrao) => (
          <article key={padrao.id} className="rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-extrabold text-roxo">{padrao.peca}</h2>
                <p className="text-slate-600">
                  {padrao.aparelho} · {padrao.marca} · {padrao.modelo}
                </p>
              </div>
              {padrao.validado ? <Selo>★ Padrão validado</Selo> : <Selo>Aguardando validação</Selo>}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Selo>Material {padrao.material}</Selo>
              <Selo>{padrao.relatos_funcionou} funcionou</Selo>
              <Selo>{padrao.relatos_quebrou} quebrou</Selo>
            </div>
            <div className="mt-3 grid gap-1 text-slate-700">
              <p>
                <strong className="text-roxo">Medidas: </strong>
                {padrao.medidas}
              </p>
              {padrao.reforco ? (
                <p>
                  <strong className="text-roxo">Reforço: </strong>
                  {padrao.reforco}
                </p>
              ) : null}
              <p>
                <strong className="text-roxo">Licença: </strong>
                {padrao.licenca}
              </p>
            </div>
            {usuario && (padrao.criado_por_id === usuario.id || usuario.papel === "admin") ? (
              <div className="mt-4">
                <BotoesEditarExcluir
                  onEditar={() => {
                    setEditandoId(padrao.id);
                    setFormulario({ aparelho: padrao.aparelho, marca: padrao.marca, modelo: padrao.modelo, peca: padrao.peca, material: padrao.material, medidas: padrao.medidas, reforco: padrao.reforco, licenca: padrao.licenca });
                    setMostrarFormulario(true);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onExcluir={() => {
                    if (window.confirm("Excluir este padrão da biblioteca?")) excluir.mutate(padrao.id);
                  }}
                  excluindo={excluir.isPending}
                />
              </div>
            ) : null}
            <Relatos padrao={padrao} usuario={usuario} />
          </article>
        ))}
      </div>
      {excluir.isError ? (
        <div className="mt-4">
          <Aviso texto={(excluir.error as Error).message} />
        </div>
      ) : null}
    </main>
  );
}
