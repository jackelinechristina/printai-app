import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { enviar, rotuloAuxilio } from "../api";
import type { NivelAuxilio, Usuario } from "../api";
import { Aviso, BotaoPrimario, BotaoSecundario, Campo, CartaoEscolha, Logo, TituloTela, Voltar, classeEntrada } from "../componentes";

interface Rascunho {
  papel: "cliente" | "maker" | "modelador";
  nivel_auxilio: NivelAuxilio | null;
}

function lerRascunho(): Rascunho | null {
  try {
    const bruto = sessionStorage.getItem("printai-cadastro");
    return bruto ? (JSON.parse(bruto) as Rascunho) : null;
  } catch {
    return null;
  }
}

function gravarRascunho(rascunho: Rascunho) {
  sessionStorage.setItem("printai-cadastro", JSON.stringify(rascunho));
}

export function Entrada() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-center justify-center px-5 py-10 text-center">
      <Logo tamanho="h-36 w-36 sm:h-44 sm:w-44" />
      <h1 className="mt-6 text-5xl font-extrabold tracking-tight text-roxo">Printai</h1>
      <p className="mt-3 max-w-md text-xl text-slate-600">Impressão 3D perto de você, com preço aberto e prova da peça antes de liberar o pagamento.</p>
      <div className="mt-8 grid w-full gap-3">
        <Link to="/cadastro" className="block">
          <BotaoPrimario>Criar minha conta</BotaoPrimario>
        </Link>
        <Link to="/entrar" className="block">
          <BotaoSecundario>Já tenho conta</BotaoSecundario>
        </Link>
        <Link to="/guia" className="mt-2 font-semibold text-roxo-claro underline-offset-4 hover:underline">
          Ver o guia visual antes de decidir
        </Link>
        <Link to="/biblioteca" className="font-semibold text-roxo-claro underline-offset-4 hover:underline">
          Procurar um padrão de reparo
        </Link>
      </div>
      <p className="mt-10 text-sm text-slate-500">Você não precisa ter impressora nem arquivo pronto para começar.</p>
    </main>
  );
}

export function Entrar() {
  const navegar = useNavigate();
  const clienteConsultas = useQueryClient();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const entrar = useMutation({
    mutationFn: () => enviar<Usuario>("/login", { email, senha }),
    onSuccess: async () => {
      await clienteConsultas.invalidateQueries({ queryKey: ["eu"] });
      navegar("/app");
    },
  });
  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    entrar.mutate();
  }
  return (
    <main className="mx-auto w-full max-w-xl px-5 py-10">
      <Voltar para="/" />
      <div className="mb-6 flex items-center gap-4">
        <Logo />
        <TituloTela titulo="Que bom ver você" subtitulo="Entre com seu email e sua senha." />
      </div>
      <form onSubmit={aoEnviar} className="grid gap-4">
        <Campo rotulo="Email">
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={classeEntrada} placeholder="voce@exemplo.com" />
        </Campo>
        <Campo rotulo="Senha">
          <input type="password" required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} className={classeEntrada} placeholder="Sua senha" />
        </Campo>
        {entrar.isError ? <Aviso texto={(entrar.error as Error).message} /> : null}
        <BotaoPrimario type="submit" disabled={entrar.isPending}>
          {entrar.isPending ? "Entrando…" : "Entrar"}
        </BotaoPrimario>
      </form>
      <p className="mt-6 text-center text-slate-600">
        Ainda não tem conta?{" "}
        <Link to="/cadastro" className="font-bold text-roxo-claro underline-offset-4 hover:underline">
          Criar conta
        </Link>
      </p>
    </main>
  );
}

export function CadastroPapel() {
  const navegar = useNavigate();
  function escolher(papel: Rascunho["papel"]) {
    gravarRascunho({ papel, nivel_auxilio: null });
    navegar(papel === "cliente" ? "/cadastro/auxilio" : "/cadastro/dados");
  }
  return (
    <main className="mx-auto w-full max-w-xl px-5 py-10">
      <Voltar para="/" />
      <TituloTela titulo="O que você quer fazer hoje?" subtitulo="Escolha uma opção. Você pode mudar de ideia depois falando com a gente." />
      <div className="grid gap-4">
        <CartaoEscolha titulo="Quero imprimir uma peça" descricao="Você tem uma ideia, uma foto, um arquivo ou uma peça quebrada." onClick={() => escolher("cliente")} />
        <CartaoEscolha titulo="Tenho impressora" descricao="Sua impressora pode trabalhar para pessoas do seu bairro." onClick={() => escolher("maker")} />
        <CartaoEscolha titulo="Sei modelar" descricao="Você transforma foto, medida ou ideia em arquivo imprimível." onClick={() => escolher("modelador")} />
      </div>
    </main>
  );
}

export function CadastroAuxilio() {
  const navegar = useNavigate();
  const rascunho = lerRascunho();
  if (!rascunho || rascunho.papel !== "cliente") {
    return (
      <main className="mx-auto w-full max-w-xl px-5 py-10">
        <TituloTela titulo="Vamos começar pelo começo" subtitulo="Primeiro escolha o que você quer fazer." />
        <Link to="/cadastro" className="block">
          <BotaoPrimario>Escolher agora</BotaoPrimario>
        </Link>
      </main>
    );
  }
  function escolher(nivel: NivelAuxilio) {
    gravarRascunho({ papel: "cliente", nivel_auxilio: nivel });
    navegar("/cadastro/dados");
  }
  return (
    <main className="mx-auto w-full max-w-xl px-5 py-10">
      <Voltar para="/cadastro" />
      <TituloTela titulo="Qual nível de auxílio você precisa?" subtitulo="Isso muda só o jeito que a gente te guia. Não existe resposta errada." />
      <div className="grid gap-4">
        <CartaoEscolha titulo="Ajuda completa para escolher" descricao="A gente mostra fotos, explica cada opção e monta o pedido com você, passo a passo." onClick={() => escolher("ajuda_completa")} />
        <CartaoEscolha titulo="Orientação rápida" descricao="Você já tem uma noção e quer só confirmar material, preço e prazo." onClick={() => escolher("orientacao_rapida")} />
        <CartaoEscolha titulo="Já sei o que preciso" descricao="Você já tem arquivo ou medidas e quer ir direto para as propostas." onClick={() => escolher("ja_sei")} />
      </div>
    </main>
  );
}

export function CadastroDados() {
  const navegar = useNavigate();
  const clienteConsultas = useQueryClient();
  const rascunho = lerRascunho();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [cidade, setCidade] = useState("");
  const [bairro, setBairro] = useState("");
  const cadastrar = useMutation({
    mutationFn: async () => {
      if (!rascunho) throw new Error("Escolha primeiro o que você quer fazer.");
      await enviar<Usuario>("/cadastro", {
        nome,
        email,
        senha,
        papel: rascunho.papel,
        cidade,
        bairro,
        nivel_auxilio: rascunho.papel === "cliente" ? rascunho.nivel_auxilio : null,
      });
      return enviar<Usuario>("/login", { email, senha });
    },
    onSuccess: async () => {
      sessionStorage.removeItem("printai-cadastro");
      await clienteConsultas.invalidateQueries({ queryKey: ["eu"] });
      navegar("/app");
    },
  });
  if (!rascunho || (rascunho.papel === "cliente" && !rascunho.nivel_auxilio)) {
    return (
      <main className="mx-auto w-full max-w-xl px-5 py-10">
        <TituloTela titulo="Falta uma escolha" subtitulo="Volte uma tela para a gente saber como te guiar." />
        <Link to="/cadastro" className="block">
          <BotaoPrimario>Voltar para a escolha</BotaoPrimario>
        </Link>
      </main>
    );
  }
  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    cadastrar.mutate();
  }
  const resumo = rascunho.papel === "cliente" ? "Você quer imprimir · " + rotuloAuxilio[rascunho.nivel_auxilio ?? ""] : rascunho.papel === "maker" ? "Você tem impressora" : "Você sabe modelar";
  return (
    <main className="mx-auto w-full max-w-xl px-5 py-10">
      <Voltar para={rascunho.papel === "cliente" ? "/cadastro/auxilio" : "/cadastro"} />
      <TituloTela titulo="Seus dados" subtitulo={resumo + ". Só o necessário: endereço completo nunca aparece para outras pessoas."} />
      <form onSubmit={aoEnviar} className="grid gap-4">
        <Campo rotulo="Seu nome">
          <input required minLength={2} autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} className={classeEntrada} placeholder="Como você quer ser chamada ou chamado" />
        </Campo>
        <Campo rotulo="Email">
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={classeEntrada} placeholder="voce@exemplo.com" />
        </Campo>
        <Campo rotulo="Senha" ajuda="Pelo menos 10 caracteres. Ela fica guardada com hash forte, nunca em texto puro.">
          <input type="password" required minLength={10} autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} className={classeEntrada} placeholder="Uma senha bem longa" />
        </Campo>
        <Campo rotulo="Cidade">
          <input required minLength={2} autoComplete="address-level2" value={cidade} onChange={(e) => setCidade(e.target.value)} className={classeEntrada} placeholder="Belo Horizonte" />
        </Campo>
        <Campo rotulo="Bairro" ajuda="Só o bairro aparece para outras pessoas, para achar maker perto de você.">
          <input autoComplete="address-level3" value={bairro} onChange={(e) => setBairro(e.target.value)} className={classeEntrada} placeholder="Centro" />
        </Campo>
        {cadastrar.isError ? <Aviso texto={(cadastrar.error as Error).message} /> : null}
        <BotaoPrimario type="submit" disabled={cadastrar.isPending}>
          {cadastrar.isPending ? "Criando sua conta…" : "Criar conta e entrar"}
        </BotaoPrimario>
      </form>
    </main>
  );
}
