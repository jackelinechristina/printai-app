import type { ReactNode } from "react";
import { Link } from "react-router";

export function Logo({ tamanho = "h-14 w-14" }: { tamanho?: string }) {
  return <img src="/imagens/logo-printai.webp" alt="Logo do Printai, um P em camadas roxas, rosas e azuis" className={tamanho + " rounded-2xl object-cover shadow-sm"} />;
}

export function BotaoPrimario({ children, onClick, type = "button", disabled = false }: { children: ReactNode; onClick?: () => void; type?: "button" | "submit"; disabled?: boolean }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className="w-full rounded-2xl bg-gradient-to-r from-roxo-claro via-rosa to-azul px-6 py-4 text-lg font-bold text-white shadow-md transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
      {children}
    </button>
  );
}

export function BotaoSecundario({ children, onClick, type = "button", disabled = false }: { children: ReactNode; onClick?: () => void; type?: "button" | "submit"; disabled?: boolean }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className="w-full rounded-2xl border-2 border-roxo-claro bg-white px-6 py-4 text-lg font-bold text-roxo transition hover:bg-purple-50 disabled:cursor-not-allowed disabled:opacity-50">
      {children}
    </button>
  );
}

export function CartaoEscolha({ titulo, descricao, selecionado, onClick }: { titulo: string; descricao: string; selecionado?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selecionado} className={"w-full rounded-3xl border-2 bg-white p-5 text-left shadow-sm transition hover:shadow-md " + (selecionado ? "border-rosa ring-2 ring-pink-200" : "border-purple-100")}>
      <span className="block text-xl font-bold text-roxo">{titulo}</span>
      <span className="mt-1 block text-base text-slate-600">{descricao}</span>
    </button>
  );
}

export function Campo({ rotulo, children, ajuda }: { rotulo: string; children: ReactNode; ajuda?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block font-semibold text-roxo">{rotulo}</span>
      {children}
      {ajuda ? <span className="mt-1 block text-sm text-slate-500">{ajuda}</span> : null}
    </label>
  );
}

export const classeEntrada = "w-full rounded-xl border border-purple-200 bg-white px-4 py-3 text-tinta outline-none focus:border-rosa focus:ring-2 focus:ring-pink-200";

export function Aviso({ texto, tipo = "erro" }: { texto: string; tipo?: "erro" | "ok" | "info" }) {
  const cores = tipo === "erro" ? "border-red-300 bg-red-50 text-red-800" : tipo === "ok" ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-blue-300 bg-blue-50 text-blue-900";
  return (
    <p role={tipo === "erro" ? "alert" : "status"} className={"rounded-2xl border px-4 py-3 font-medium " + cores}>
      {texto}
    </p>
  );
}

export function Selo({ children }: { children: ReactNode }) {
  return <span className="inline-block rounded-full bg-purple-100 px-3 py-1 text-sm font-semibold text-roxo">{children}</span>;
}

export function TituloTela({ titulo, subtitulo }: { titulo: string; subtitulo?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-extrabold tracking-tight text-roxo sm:text-4xl">{titulo}</h1>
      {subtitulo ? <p className="mt-2 text-lg text-slate-600">{subtitulo}</p> : null}
    </div>
  );
}

export function Voltar({ para, texto = "Voltar" }: { para: string; texto?: string }) {
  return (
    <Link to={para} className="mb-4 inline-block font-semibold text-roxo-claro underline-offset-4 hover:underline">
      ← {texto}
    </Link>
  );
}

export function Carregando({ texto = "Carregando…" }: { texto?: string }) {
  return <p className="py-10 text-center text-lg text-slate-600">{texto}</p>;
}

export function ListaVazia({ titulo, descricao }: { titulo: string; descricao: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-purple-300 bg-white p-8 text-center">
      <p className="text-xl font-bold text-roxo">{titulo}</p>
      <p className="mt-2 text-slate-600">{descricao}</p>
    </div>
  );
}

export function BotoesEditarExcluir({ onEditar, onExcluir, excluindo = false }: { onEditar: () => void; onExcluir: () => void; excluindo?: boolean }) {
  return (
    <div className="flex gap-2">
      <button type="button" onClick={onEditar} className="rounded-xl border-2 border-roxo-claro bg-white px-4 py-2 font-bold text-roxo hover:bg-purple-50">
        Editar
      </button>
      <button type="button" onClick={onExcluir} disabled={excluindo} className="rounded-xl border-2 border-red-300 bg-white px-4 py-2 font-bold text-red-700 hover:bg-red-50 disabled:opacity-50">
        {excluindo ? "Excluindo…" : "Excluir"}
      </button>
    </div>
  );
}
