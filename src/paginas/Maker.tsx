import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { deCentavos, enviar, paraCentavos, pedir, reais, rotuloCategoria } from "../api";
import type { Impressora, Usuario } from "../api";
import { Aviso, BotoesEditarExcluir, BotaoPrimario, BotaoSecundario, Campo, Carregando, ListaVazia, Selo, TituloTela, Voltar, classeEntrada } from "../componentes";

const materiaisPossiveis = ["PLA", "PETG", "ABS", "TPU", "Resina", "Nylon"];
const categoriasPossiveis = ["reparo", "sob_medida", "decoracao", "prototipo"];

interface FormularioImpressora {
  marca: string;
  modelo: string;
  tipo: string;
  largura: string;
  profundidade: string;
  altura: string;
  materiais: string[];
  cores: string;
  categorias: string[];
  precoHora: string;
  precoAcabamento: string;
  retirada: boolean;
  correio: boolean;
  bairro: string;
  raio: string;
  sobras: string;
  calibracao: string;
  manutencao: string;
  agenda: string;
  limitacoes: string;
}

const formularioVazio: FormularioImpressora = {
  marca: "",
  modelo: "",
  tipo: "fdm",
  largura: "22",
  profundidade: "22",
  altura: "25",
  materiais: ["PLA", "PETG"],
  cores: "preto, branco",
  categorias: ["reparo"],
  precoHora: "9,00",
  precoAcabamento: "5,00",
  retirada: true,
  correio: false,
  bairro: "",
  raio: "5",
  sobras: "",
  calibracao: "",
  manutencao: "",
  agenda: "",
  limitacoes: "",
};

function deImpressora(impressora: Impressora): FormularioImpressora {
  return {
    marca: impressora.marca,
    modelo: impressora.modelo,
    tipo: impressora.tipo,
    largura: String(impressora.largura_cm),
    profundidade: String(impressora.profundidade_cm),
    altura: String(impressora.altura_cm),
    materiais: impressora.materiais,
    cores: impressora.cores.join(", "),
    categorias: impressora.categorias,
    precoHora: deCentavos(impressora.preco_hora_centavos),
    precoAcabamento: deCentavos(impressora.preco_acabamento_centavos),
    retirada: impressora.retirada_local,
    correio: impressora.aceita_correio,
    bairro: impressora.bairro,
    raio: String(impressora.raio_km),
    sobras: impressora.sobras,
    calibracao: impressora.calibracao,
    manutencao: impressora.manutencao,
    agenda: impressora.agenda,
    limitacoes: impressora.limitacoes,
  };
}

function paraApi(formulario: FormularioImpressora) {
  return {
    marca: formulario.marca,
    modelo: formulario.modelo,
    tipo: formulario.tipo,
    largura_cm: Number(formulario.largura.replace(",", ".")),
    profundidade_cm: Number(formulario.profundidade.replace(",", ".")),
    altura_cm: Number(formulario.altura.replace(",", ".")),
    materiais: formulario.materiais,
    cores: formulario.cores.split(",").map((cor) => cor.trim()).filter(Boolean),
    categorias: formulario.categorias,
    preco_hora_centavos: paraCentavos(formulario.precoHora),
    preco_acabamento_centavos: paraCentavos(formulario.precoAcabamento),
    retirada_local: formulario.retirada,
    aceita_correio: formulario.correio,
    bairro: formulario.bairro,
    raio_km: Number(formulario.raio.replace(",", ".")),
    sobras: formulario.sobras,
    calibracao: formulario.calibracao,
    manutencao: formulario.manutencao,
    agenda: formulario.agenda,
    limitacoes: formulario.limitacoes,
  };
}

function Alternar({ rotulo, ativo, onClick }: { rotulo: string; ativo: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={ativo} onClick={onClick} className={"rounded-full border-2 px-4 py-2 font-bold " + (ativo ? "border-rosa bg-pink-50 text-roxo" : "border-purple-200 bg-white text-slate-600")}>
      {ativo ? "✓ " : ""}
      {rotulo}
    </button>
  );
}

export function Maker({ usuario }: { usuario: Usuario }) {
  const clienteConsultas = useQueryClient();
  const impressoras = useQuery({ queryKey: ["minhas-impressoras"], queryFn: () => pedir<Impressora[]>("/impressoras/minhas") });
  const [formulario, setFormulario] = useState<FormularioImpressora>({ ...formularioVazio, bairro: usuario.bairro });
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  async function atualizar() {
    await clienteConsultas.invalidateQueries({ queryKey: ["minhas-impressoras"] });
  }
  const salvar = useMutation({
    mutationFn: () => (editandoId ? enviar<Impressora>("/impressoras/" + editandoId, paraApi(formulario), "PATCH") : enviar<Impressora>("/impressoras", paraApi(formulario))),
    onSuccess: async () => {
      await atualizar();
      setFormulario({ ...formularioVazio, bairro: usuario.bairro });
      setEditandoId(null);
      setMostrarFormulario(false);
    },
  });
  const excluir = useMutation({
    mutationFn: (id: number) => pedir<void>("/impressoras/" + id, { method: "DELETE" }),
    onSuccess: atualizar,
  });
  function alternarLista(campo: "materiais" | "categorias", valor: string) {
    setFormulario((atual) => ({ ...atual, [campo]: atual[campo].includes(valor) ? atual[campo].filter((item) => item !== valor) : [...atual[campo], valor] }));
  }
  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    salvar.mutate();
  }
  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-10">
      <Voltar para="/app" texto="Voltar para o início" />
      <TituloTela titulo="Suas impressoras" subtitulo="O cliente vê máquina, materiais, bairro e preço da hora antes de escolher você." />
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <Link to="/pedidos" className="block">
          <BotaoPrimario>Ver pedidos e propostas</BotaoPrimario>
        </Link>
        <BotaoSecundario
          onClick={() => {
            setEditandoId(null);
            setFormulario({ ...formularioVazio, bairro: usuario.bairro });
            setMostrarFormulario(true);
          }}
        >
          Cadastrar impressora
        </BotaoSecundario>
      </div>
      {impressoras.isPending ? <Carregando texto="Buscando suas impressoras…" /> : null}
      {impressoras.isError ? <Aviso texto={(impressoras.error as Error).message} /> : null}
      {impressoras.data && impressoras.data.length === 0 && !mostrarFormulario ? <ListaVazia titulo="Nenhuma impressora cadastrada" descricao="Cadastre a primeira para mandar proposta mostrando sua máquina de verdade." /> : null}
      <div className="grid gap-5">
        {(impressoras.data ?? []).map((impressora) => (
          <article key={impressora.id} className="rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-extrabold text-roxo">
                  {impressora.marca} {impressora.modelo}
                </h2>
                <p className="text-slate-600">
                  {impressora.tipo.toUpperCase()} · até {impressora.largura_cm} × {impressora.profundidade_cm} × {impressora.altura_cm} cm
                </p>
              </div>
              <Selo>{reais(impressora.preco_hora_centavos)} por hora</Selo>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {impressora.materiais.map((material) => (
                <Selo key={material}>{material}</Selo>
              ))}
              {impressora.cores.map((cor) => (
                <Selo key={cor}>Cor {cor}</Selo>
              ))}
              {impressora.categorias.map((categoria) => (
                <Selo key={categoria}>{rotuloCategoria[categoria] ?? categoria}</Selo>
              ))}
              {impressora.retirada_local ? <Selo>Retirada {impressora.bairro || "no bairro"}</Selo> : null}
              {impressora.aceita_correio ? <Selo>Aceita correio</Selo> : null}
            </div>
            <div className="mt-3 grid gap-1 text-slate-700">
              {impressora.sobras ? <p><strong className="text-roxo">Sobras: </strong>{impressora.sobras}</p> : null}
              {impressora.calibracao ? <p><strong className="text-roxo">Calibração: </strong>{impressora.calibracao}</p> : null}
              {impressora.manutencao ? <p><strong className="text-roxo">Manutenção: </strong>{impressora.manutencao}</p> : null}
              {impressora.agenda ? <p><strong className="text-roxo">Agenda: </strong>{impressora.agenda}</p> : null}
              {impressora.limitacoes ? <p><strong className="text-roxo">Limitações honestas: </strong>{impressora.limitacoes}</p> : null}
              <p><strong className="text-roxo">Acabamento: </strong>{reais(impressora.preco_acabamento_centavos)}</p>
            </div>
            <div className="mt-4">
              <BotoesEditarExcluir
                onEditar={() => {
                  setEditandoId(impressora.id);
                  setFormulario(deImpressora(impressora));
                  setMostrarFormulario(true);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onExcluir={() => {
                  if (window.confirm("Excluir esta impressora do seu cadastro?")) excluir.mutate(impressora.id);
                }}
                excluindo={excluir.isPending}
              />
            </div>
          </article>
        ))}
      </div>
      {excluir.isError ? (
        <div className="mt-4">
          <Aviso texto={(excluir.error as Error).message} />
        </div>
      ) : null}
      {mostrarFormulario ? (
        <form onSubmit={aoEnviar} className="mt-8 grid gap-4 rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-extrabold text-roxo">{editandoId ? "Editar impressora" : "Cadastrar impressora"}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Marca">
              <input required maxLength={80} value={formulario.marca} onChange={(e) => setFormulario({ ...formulario, marca: e.target.value })} className={classeEntrada} placeholder="Creality" />
            </Campo>
            <Campo rotulo="Modelo exato">
              <input required maxLength={120} value={formulario.modelo} onChange={(e) => setFormulario({ ...formulario, modelo: e.target.value })} className={classeEntrada} placeholder="Ender 3" />
            </Campo>
            <Campo rotulo="Tipo">
              <select value={formulario.tipo} onChange={(e) => setFormulario({ ...formulario, tipo: e.target.value })} className={classeEntrada}>
                <option value="fdm">Filamento (FDM)</option>
                <option value="resina">Resina</option>
                <option value="industrial">Industrial</option>
              </select>
            </Campo>
            <Campo rotulo="Bairro da retirada">
              <input maxLength={120} value={formulario.bairro} onChange={(e) => setFormulario({ ...formulario, bairro: e.target.value })} className={classeEntrada} placeholder="Centro" />
            </Campo>
            <Campo rotulo="Largura máxima em cm">
              <input inputMode="decimal" required value={formulario.largura} onChange={(e) => setFormulario({ ...formulario, largura: e.target.value })} className={classeEntrada} />
            </Campo>
            <Campo rotulo="Profundidade máxima em cm">
              <input inputMode="decimal" required value={formulario.profundidade} onChange={(e) => setFormulario({ ...formulario, profundidade: e.target.value })} className={classeEntrada} />
            </Campo>
            <Campo rotulo="Altura máxima em cm">
              <input inputMode="decimal" required value={formulario.altura} onChange={(e) => setFormulario({ ...formulario, altura: e.target.value })} className={classeEntrada} />
            </Campo>
            <Campo rotulo="Raio de entrega em km">
              <input inputMode="decimal" value={formulario.raio} onChange={(e) => setFormulario({ ...formulario, raio: e.target.value })} className={classeEntrada} />
            </Campo>
            <Campo rotulo="Preço da hora em reais">
              <input inputMode="decimal" required value={formulario.precoHora} onChange={(e) => setFormulario({ ...formulario, precoHora: e.target.value })} className={classeEntrada} />
            </Campo>
            <Campo rotulo="Preço do acabamento em reais">
              <input inputMode="decimal" value={formulario.precoAcabamento} onChange={(e) => setFormulario({ ...formulario, precoAcabamento: e.target.value })} className={classeEntrada} />
            </Campo>
          </div>
          <div>
            <p className="mb-2 font-semibold text-roxo">Materiais que você imprime de verdade</p>
            <div className="flex flex-wrap gap-2">
              {materiaisPossiveis.map((material) => (
                <Alternar key={material} rotulo={material} ativo={formulario.materiais.includes(material)} onClick={() => alternarLista("materiais", material)} />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 font-semibold text-roxo">Categorias que você aceita</p>
            <div className="flex flex-wrap gap-2">
              {categoriasPossiveis.map((categoria) => (
                <Alternar key={categoria} rotulo={rotuloCategoria[categoria]} ativo={formulario.categorias.includes(categoria)} onClick={() => alternarLista("categorias", categoria)} />
              ))}
            </div>
          </div>
          <Campo rotulo="Cores disponíveis, separadas por vírgula">
            <input value={formulario.cores} onChange={(e) => setFormulario({ ...formulario, cores: e.target.value })} className={classeEntrada} placeholder="preto, branco, azul" />
          </Campo>
          <Campo rotulo="Sobras de filamento" ajuda="Material, cor e peso aproximado. Sobra vira fila econômica para quem pode esperar.">
            <textarea rows={2} maxLength={1000} value={formulario.sobras} onChange={(e) => setFormulario({ ...formulario, sobras: e.target.value })} className={classeEntrada} placeholder="PETG preto, uns 300 g" />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Última calibração">
              <input maxLength={200} value={formulario.calibracao} onChange={(e) => setFormulario({ ...formulario, calibracao: e.target.value })} className={classeEntrada} placeholder="Calibrada nesta semana" />
            </Campo>
            <Campo rotulo="Última manutenção">
              <input maxLength={200} value={formulario.manutencao} onChange={(e) => setFormulario({ ...formulario, manutencao: e.target.value })} className={classeEntrada} placeholder="Bico trocado no mês passado" />
            </Campo>
          </div>
          <Campo rotulo="Agenda">
            <input maxLength={300} value={formulario.agenda} onChange={(e) => setFormulario({ ...formulario, agenda: e.target.value })} className={classeEntrada} placeholder="Noites de semana e sábado de manhã" />
          </Campo>
          <div className="flex flex-wrap gap-2">
            <Alternar rotulo="Retirada local" ativo={formulario.retirada} onClick={() => setFormulario({ ...formulario, retirada: !formulario.retirada })} />
            <Alternar rotulo="Aceita correio" ativo={formulario.correio} onClick={() => setFormulario({ ...formulario, correio: !formulario.correio })} />
          </div>
          <Campo rotulo="Limitações honestas" ajuda="O que sua máquina não faz bem. Honestidade aqui vira confiança.">
            <textarea rows={2} maxLength={1000} value={formulario.limitacoes} onChange={(e) => setFormulario({ ...formulario, limitacoes: e.target.value })} className={classeEntrada} placeholder="Não imprime flexível nem peça maior que a mesa." />
          </Campo>
          {salvar.isError ? <Aviso texto={(salvar.error as Error).message} /> : null}
          {formulario.materiais.length === 0 ? <Aviso tipo="info" texto="Marque pelo menos um material para salvar." /> : null}
          <BotaoPrimario type="submit" disabled={salvar.isPending || formulario.materiais.length === 0}>
            {salvar.isPending ? "Salvando…" : editandoId ? "Salvar alterações" : "Cadastrar impressora"}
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
    </main>
  );
}
