import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link, Navigate, NavLink, Route, Routes, useNavigate } from "react-router";
import { pedir, rotuloAuxilio } from "./api";
import type { Usuario } from "./api";
import { Aviso, Carregando, CartaoEscolha, Logo, TituloTela } from "./componentes";
import { Biblioteca } from "./paginas/Biblioteca";
import { CadastroAuxilio, CadastroDados, CadastroPapel, Entrada, Entrar } from "./paginas/Conta";
import { Guia } from "./paginas/Guia";
import { Maker } from "./paginas/Maker";
import { Modelador } from "./paginas/Modelador";
import { PedidoDetalhe } from "./paginas/PedidoDetalhe";
import { PedidoNovo } from "./paginas/PedidoNovo";
import { Pedidos } from "./paginas/Pedidos";

function useEu() {
  return useQuery({
    queryKey: ["eu"],
    queryFn: async () => {
      try {
        return await pedir<Usuario>("/eu");
      } catch (erro) {
        if ((erro as { status?: number }).status === 401) return null;
        throw erro;
      }
    },
    retry: false,
  });
}

function Cabecalho({ usuario }: { usuario: Usuario }) {
  const navegar = useNavigate();
  const clienteConsultas = useQueryClient();
  const sair = useMutation({
    mutationFn: () => pedir<void>("/logout", { method: "POST" }),
    onSuccess: async () => {
      clienteConsultas.clear();
      navegar("/");
    },
  });
  const links = [
    { para: "/app", rotulo: "Início" },
    { para: "/pedidos", rotulo: "Pedidos" },
    ...(usuario.papel === "maker" ? [{ para: "/maker", rotulo: "Impressoras" }] : []),
    ...(usuario.papel === "modelador" ? [{ para: "/modelador", rotulo: "Modelagem" }] : []),
    { para: "/guia", rotulo: "Guia visual" },
    { para: "/biblioteca", rotulo: "Biblioteca" },
  ];
  return (
    <header className="sticky top-0 z-10 border-b border-purple-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-3 px-5 py-3">
        <Link to="/app" className="flex items-center gap-2">
          <Logo tamanho="h-10 w-10" />
          <span className="text-2xl font-extrabold text-roxo">Printai</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1" aria-label="Áreas do Printai">
          {links.map((link) => (
            <NavLink key={link.para} to={link.para} className={({ isActive }) => "rounded-full px-3 py-2 font-semibold " + (isActive ? "bg-purple-100 text-roxo" : "text-slate-600 hover:bg-purple-50")}>
              {link.rotulo}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-sm font-medium text-slate-600 sm:block">
            {usuario.nome} · {usuario.bairro ? usuario.bairro + ", " : ""}
            {usuario.cidade}
          </span>
          <button type="button" disabled={sair.isPending} onClick={() => sair.mutate()} className="rounded-full border-2 border-purple-200 px-4 py-2 font-bold text-roxo hover:bg-purple-50 disabled:opacity-50">
            Sair
          </button>
        </div>
      </div>
    </header>
  );
}

function Protegido({ children }: { children: (usuario: Usuario) => ReactNode }) {
  const eu = useEu();
  if (eu.isPending) return <Carregando texto="Abrindo sua conta…" />;
  if (eu.isError)
    return (
      <main className="mx-auto w-full max-w-xl px-5 py-10">
        <Aviso texto={(eu.error as Error).message} />
      </main>
    );
  if (!eu.data) return <Navigate to="/entrar" replace />;
  return (
    <>
      <Cabecalho usuario={eu.data} />
      {children(eu.data)}
    </>
  );
}

function Inicio({ usuario }: { usuario: Usuario }) {
  const navegar = useNavigate();
  const primeiroNome = usuario.nome.split(" ")[0];
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10">
      <div className="mb-8 flex items-center gap-5">
        <Logo tamanho="h-24 w-24" />
        <div>
          <TituloTela titulo={"Olá, " + primeiroNome} subtitulo={usuario.papel === "cliente" && usuario.nivel_auxilio ? rotuloAuxilio[usuario.nivel_auxilio] + ". A gente guia você nesse ritmo." : "O que você quer fazer agora?"} />
        </div>
      </div>
      <div className="grid gap-4">
        {usuario.papel === "cliente" ? (
          <>
            <CartaoEscolha titulo="Criar um pedido" descricao="Arquivo, foto, desenho, ideia ou peça quebrada. Um passo de cada vez." onClick={() => navegar("/pedidos/novo")} />
            <CartaoEscolha titulo="Meus pedidos" descricao="Propostas com preço aberto, chat, evidência e pagamento retido." onClick={() => navegar("/pedidos")} />
            <CartaoEscolha titulo="Guia visual" descricao="Filamento, resina e industrial explicados por uso, com fotos." onClick={() => navegar("/guia")} />
            <CartaoEscolha titulo="Biblioteca de padrões" descricao="Procure se sua peça já tem solução conhecida e validada." onClick={() => navegar("/biblioteca")} />
          </>
        ) : null}
        {usuario.papel === "maker" ? (
          <>
            <CartaoEscolha titulo="Pedidos abertos" descricao="Veja o que o bairro precisa e mande proposta com preço aberto." onClick={() => navegar("/pedidos")} />
            <CartaoEscolha titulo="Suas impressoras" descricao="Máquina, materiais, sobras, agenda e limitações honestas." onClick={() => navegar("/maker")} />
            <CartaoEscolha titulo="Biblioteca de padrões" descricao="Padrões de reparo para imprimir sem reinventar a peça." onClick={() => navegar("/biblioteca")} />
          </>
        ) : null}
        {usuario.papel === "modelador" ? (
          <>
            <CartaoEscolha titulo="Pedidos que precisam de modelagem" descricao="Foto, ideia e peça quebrada esperando virar arquivo." onClick={() => navegar("/pedidos")} />
            <CartaoEscolha titulo="Seu perfil de modelador" descricao="Especialidades, programas, formatos e preço base." onClick={() => navegar("/modelador")} />
            <CartaoEscolha titulo="Biblioteca de padrões" descricao="Cadastre padrões e veja relatos de funcionou ou quebrou." onClick={() => navegar("/biblioteca")} />
          </>
        ) : null}
        {usuario.papel === "admin" ? (
          <>
            <CartaoEscolha titulo="Todos os pedidos" descricao="Acompanhar status, evidências e disputas da rede." onClick={() => navegar("/pedidos")} />
            <CartaoEscolha titulo="Biblioteca de padrões" descricao="Validar padrões e cuidar da biblioteca." onClick={() => navegar("/biblioteca")} />
          </>
        ) : null}
      </div>
      <section className="mt-10 grid items-center gap-6 rounded-3xl bg-white p-5 shadow-sm sm:grid-cols-2">
        <img src="/imagens/filamentos.jpg" alt="Rolos de filamento coloridos prontos para imprimir" className="h-52 w-full rounded-2xl object-cover" loading="lazy" />
        <div>
          <h2 className="text-2xl font-extrabold text-roxo">Preço aberto, sempre</h2>
          <p className="mt-2 text-slate-600">Material, máquina, modelagem, acabamento, entrega e taxa aparecem separados. Você sabe exatamente pelo que está pagando.</p>
        </div>
      </section>
    </main>
  );
}

function BibliotecaComConta() {
  const eu = useEu();
  if (eu.isPending) return <Carregando texto="Abrindo a biblioteca…" />;
  if (!eu.data) return <Biblioteca usuario={null} />;
  return (
    <>
      <Cabecalho usuario={eu.data} />
      <Biblioteca usuario={eu.data} />
    </>
  );
}

function GuiaComConta() {
  const eu = useEu();
  if (eu.isPending) return <Carregando texto="Abrindo o guia…" />;
  if (!eu.data) return <Guia />;
  return (
    <>
      <Cabecalho usuario={eu.data} />
      <Guia />
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Entrada />} />
      <Route path="/entrar" element={<Entrar />} />
      <Route path="/cadastro" element={<CadastroPapel />} />
      <Route path="/cadastro/auxilio" element={<CadastroAuxilio />} />
      <Route path="/cadastro/dados" element={<CadastroDados />} />
      <Route path="/guia" element={<GuiaComConta />} />
      <Route path="/biblioteca" element={<BibliotecaComConta />} />
      <Route path="/app" element={<Protegido>{(usuario) => <Inicio usuario={usuario} />}</Protegido>} />
      <Route path="/pedidos" element={<Protegido>{(usuario) => <Pedidos usuario={usuario} />}</Protegido>} />
      <Route path="/pedidos/novo" element={<Protegido>{() => <PedidoNovo />}</Protegido>} />
      <Route path="/pedidos/:id" element={<Protegido>{(usuario) => <PedidoDetalhe usuario={usuario} />}</Protegido>} />
      <Route path="/maker" element={<Protegido>{(usuario) => (usuario.papel === "maker" || usuario.papel === "admin" ? <Maker usuario={usuario} /> : <Navigate to="/app" replace />)}</Protegido>} />
      <Route path="/modelador" element={<Protegido>{(usuario) => (usuario.papel === "modelador" || usuario.papel === "admin" ? <Modelador usuario={usuario} /> : <Navigate to="/app" replace />)}</Protegido>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
