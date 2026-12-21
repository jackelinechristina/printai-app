import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { deCentavos, enviar, paraCentavos, pedir, reais } from "../api";
import type { PerfilModelador, Usuario } from "../api";
import { Aviso, BotoesEditarExcluir, BotaoPrimario, BotaoSecundario, Campo, Carregando, ListaVazia, Selo, TituloTela, Voltar, classeEntrada } from "../componentes";

function lista(texto: string): string[] {
  return texto.split(",").map((item) => item.trim()).filter(Boolean);
}

export function Modelador({ usuario }: { usuario: Usuario }) {
  const clienteConsultas = useQueryClient();
  const perfil = useQuery({
    queryKey: ["meu-perfil-modelador"],
    queryFn: async () => {
      try {
        return await pedir<PerfilModelador>("/modelador/meu-perfil");
      } catch (erro) {
        if ((erro as { status?: number }).status === 404) return null;
        throw erro;
      }
    },
  });
  const modeladores = useQuery({ queryKey: ["modeladores"], queryFn: () => pedir<PerfilModelador[]>("/modeladores") });
  const [editando, setEditando] = useState(false);
  const [especialidades, setEspecialidades] = useState("");
  const [programas, setProgramas] = useState("");
  const [formatos, setFormatos] = useState("STL, 3MF");
  const [modelaPor, setModelaPor] = useState("foto, medida, peça quebrada");
  const [descricao, setDescricao] = useState("");
  const [precoBase, setPrecoBase] = useState("40,00");
  const [prazo, setPrazo] = useState("3");
  const [licenca, setLicenca] = useState(false);
  async function atualizar() {
    await clienteConsultas.invalidateQueries({ queryKey: ["meu-perfil-modelador"] });
    await clienteConsultas.invalidateQueries({ queryKey: ["modeladores"] });
  }
  const salvar = useMutation({
    mutationFn: () =>
      enviar<PerfilModelador>(
        "/modelador/meu-perfil",
        {
          especialidades: lista(especialidades),
          programas: lista(programas),
          formatos: lista(formatos),
          modela_por: lista(modelaPor),
          descricao,
          preco_base_centavos: paraCentavos(precoBase),
          prazo_dias: Number(prazo),
          licenca_biblioteca: licenca,
        },
        "PUT",
      ),
    onSuccess: async () => {
      await atualizar();
      setEditando(false);
    },
  });
  const excluir = useMutation({
    mutationFn: () => pedir<void>("/modelador/meu-perfil", { method: "DELETE" }),
    onSuccess: atualizar,
  });
  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    salvar.mutate();
  }
  const mostrarFormulario = editando || (perfil.data === null && !perfil.isPending);
  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-10">
      <Voltar para="/app" texto="Voltar para o início" />
      <TituloTela titulo="Área do modelador" subtitulo="Você transforma foto, medida ou peça quebrada em arquivo que a impressora entende." />
      <Link to="/pedidos" className="mb-6 block max-w-sm">
        <BotaoPrimario>Ver pedidos que precisam de modelagem</BotaoPrimario>
      </Link>
      {perfil.isPending ? <Carregando texto="Buscando seu perfil…" /> : null}
      {perfil.data && !editando ? (
        <article className="rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-extrabold text-roxo">{perfil.data.nome}</h2>
          <p className="text-slate-600">
            {perfil.data.bairro ? perfil.data.bairro + " · " : ""}
            {perfil.data.cidade} · a partir de {reais(perfil.data.preco_base_centavos)} · {perfil.data.prazo_dias} dias
          </p>
          {perfil.data.descricao ? <p className="mt-3 text-slate-700">{perfil.data.descricao}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            {perfil.data.especialidades.map((item) => (
              <Selo key={item}>{item}</Selo>
            ))}
            {perfil.data.programas.map((item) => (
              <Selo key={item}>{item}</Selo>
            ))}
            {perfil.data.formatos.map((item) => (
              <Selo key={item}>Entrega {item}</Selo>
            ))}
            {perfil.data.modela_por.map((item) => (
              <Selo key={item}>Modela por {item}</Selo>
            ))}
            {perfil.data.licenca_biblioteca ? <Selo>Aceita padrão na biblioteca com permissão</Selo> : null}
          </div>
          <div className="mt-4">
            <BotoesEditarExcluir
              onEditar={() => {
                if (perfil.data) {
                  setEspecialidades(perfil.data.especialidades.join(", "));
                  setProgramas(perfil.data.programas.join(", "));
                  setFormatos(perfil.data.formatos.join(", "));
                  setModelaPor(perfil.data.modela_por.join(", "));
                  setDescricao(perfil.data.descricao);
                  setPrecoBase(deCentavos(perfil.data.preco_base_centavos));
                  setPrazo(String(perfil.data.prazo_dias));
                  setLicenca(perfil.data.licenca_biblioteca);
                }
                setEditando(true);
              }}
              onExcluir={() => {
                if (window.confirm("Excluir seu perfil de modelador?")) excluir.mutate();
              }}
              excluindo={excluir.isPending}
            />
          </div>
        </article>
      ) : null}
      {excluir.isError ? (
        <div className="mt-4">
          <Aviso texto={(excluir.error as Error).message} />
        </div>
      ) : null}
      {mostrarFormulario ? (
        <form onSubmit={aoEnviar} className="mt-6 grid gap-4 rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-extrabold text-roxo">{perfil.data ? "Editar seu perfil" : "Monte seu perfil de modelador"}</h2>
          <Campo rotulo="Especialidades, separadas por vírgula">
            <input value={especialidades} onChange={(e) => setEspecialidades(e.target.value)} className={classeEntrada} placeholder="reparo, encaixe preciso, miniatura" />
          </Campo>
          <Campo rotulo="Programas que você usa, separados por vírgula">
            <input value={programas} onChange={(e) => setProgramas(e.target.value)} className={classeEntrada} placeholder="FreeCAD, Blender, Fusion 360" />
          </Campo>
          <Campo rotulo="Formatos que você entrega, separados por vírgula">
            <input value={formatos} onChange={(e) => setFormatos(e.target.value)} className={classeEntrada} placeholder="STL, 3MF, STEP" />
          </Campo>
          <Campo rotulo="Você modela a partir de quê? Separe por vírgula">
            <input value={modelaPor} onChange={(e) => setModelaPor(e.target.value)} className={classeEntrada} placeholder="foto, medida, peça na mão, arquivo técnico" />
          </Campo>
          <Campo rotulo="Conte como você trabalha">
            <textarea rows={3} maxLength={3000} value={descricao} onChange={(e) => setDescricao(e.target.value)} className={classeEntrada} placeholder="Peço foto com régua, confirmo as medidas e entrego arquivo testado." />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Preço base em reais">
              <input inputMode="decimal" value={precoBase} onChange={(e) => setPrecoBase(e.target.value)} className={classeEntrada} />
            </Campo>
            <Campo rotulo="Prazo médio em dias">
              <input type="number" min={1} max={180} value={prazo} onChange={(e) => setPrazo(e.target.value)} className={classeEntrada} />
            </Campo>
          </div>
          <label className="flex items-start gap-3 rounded-2xl bg-purple-50 p-4">
            <input type="checkbox" checked={licenca} onChange={(e) => setLicenca(e.target.checked)} className="mt-1 h-5 w-5 accent-purple-700" />
            <span>
              <strong className="text-roxo">Biblioteca de padrões</strong>
              <span className="block text-slate-600">Aceito que um padrão meu entre na biblioteca quando o cliente permitir, com licença clara.</span>
            </span>
          </label>
          {salvar.isError ? <Aviso texto={(salvar.error as Error).message} /> : null}
          <BotaoPrimario type="submit" disabled={salvar.isPending}>
            {salvar.isPending ? "Salvando…" : "Salvar perfil"}
          </BotaoPrimario>
          {perfil.data ? <BotaoSecundario onClick={() => setEditando(false)}>Cancelar edição</BotaoSecundario> : null}
        </form>
      ) : null}
      <section className="mt-10">
        <h2 className="mb-4 text-3xl font-extrabold text-roxo">Modeladores da rede</h2>
        {modeladores.isPending ? <Carregando texto="Buscando modeladores…" /> : null}
        {modeladores.data && modeladores.data.length === 0 ? <ListaVazia titulo="Nenhum perfil ainda" descricao="O seu pode ser o primeiro a aparecer aqui." /> : null}
        <div className="grid gap-5 md:grid-cols-2">
          {(modeladores.data ?? []).map((item) => (
            <article key={item.id} className="rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
              <h3 className="text-xl font-extrabold text-roxo">{item.nome}</h3>
              <p className="text-slate-600">
                {item.bairro ? item.bairro + " · " : ""}
                {item.cidade} · a partir de {reais(item.preco_base_centavos)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {item.especialidades.map((especialidade) => (
                  <Selo key={especialidade}>{especialidade}</Selo>
                ))}
                {item.usuario_id === usuario.id ? <Selo>Você</Selo> : null}
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
