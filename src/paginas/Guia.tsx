import { Link } from "react-router";
import { BotaoPrimario, TituloTela, Voltar } from "../componentes";

const tipos = [
  {
    nome: "Filamento, a mais comum",
    sigla: "FDM",
    foto: "/imagens/fdm.jpg",
    alt: "Impressora de filamento imprimindo uma peça camada por camada",
    uso: "Peça quebrada, suporte, caixa, brinquedo e reparo do dia a dia.",
    serve: "Peças firmes e baratas, em vários tamanhos e cores.",
    cuidado: "A superfície mostra as camadas e detalhe muito fino pode sumir.",
    preco: "Costuma ser a opção mais em conta.",
  },
  {
    nome: "Resina, para detalhe fino",
    sigla: "Resina",
    foto: "/imagens/resina.jpg",
    alt: "Impressora de resina com peça detalhada saindo do tanque",
    uso: "Miniatura, joia, molde e peça pequena com muito detalhe.",
    serve: "Acabamento liso e detalhe que o filamento não alcança.",
    cuidado: "Peça pode ficar mais frágil e a área de impressão é menor.",
    preco: "Costuma custar mais que o filamento.",
  },
  {
    nome: "Industrial, para peça exigente",
    sigla: "Industrial",
    foto: "/imagens/industrial.jpg",
    alt: "Impressora industrial de grande porte em oficina",
    uso: "Protótipo de trabalho, peça grande ou material especial.",
    serve: "Precisão alta, peça grande e material mais resistente.",
    cuidado: "Prazo e preço maiores, e nem toda cidade tem uma por perto.",
    preco: "É a opção mais cara das três.",
  },
];

export function Guia() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-10">
      <Voltar para="/" texto="Voltar para o começo" />
      <TituloTela titulo="Escolha pelo uso, não pela sigla" subtitulo="Olhe as fotos e pense no que sua peça precisa fazer. A sigla vem depois, sem pressa." />
      <div className="grid gap-5 md:grid-cols-3">
        {tipos.map((tipo) => (
          <article key={tipo.sigla} className="overflow-hidden rounded-3xl border border-purple-100 bg-white shadow-sm">
            <img src={tipo.foto} alt={tipo.alt} className="h-52 w-full object-cover" loading="lazy" />
            <div className="p-5">
              <p className="text-sm font-bold uppercase tracking-wide text-rosa">{tipo.sigla}</p>
              <h2 className="mt-1 text-2xl font-extrabold text-roxo">{tipo.nome}</h2>
              <p className="mt-2 text-slate-700">{tipo.uso}</p>
              <p className="mt-4">
                <strong className="text-emerald-700">Serve para: </strong>
                <span className="text-slate-700">{tipo.serve}</span>
              </p>
              <p className="mt-2">
                <strong className="text-amber-700">Cuidado com: </strong>
                <span className="text-slate-700">{tipo.cuidado}</span>
              </p>
              <p className="mt-2 text-slate-700">{tipo.preco}</p>
            </div>
          </article>
        ))}
      </div>
      <section className="mt-10 overflow-x-auto rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-2xl font-extrabold text-roxo">Comparando lado a lado</h2>
        <table className="w-full min-w-[560px] border-collapse text-left">
          <thead>
            <tr className="border-b border-purple-100">
              <th className="py-3 pr-4 text-roxo">Pergunta</th>
              <th className="py-3 pr-4 text-roxo">Filamento (FDM)</th>
              <th className="py-3 pr-4 text-roxo">Resina</th>
              <th className="py-3 text-roxo">Industrial</th>
            </tr>
          </thead>
          <tbody className="text-slate-700">
            <tr className="border-b border-purple-50">
              <td className="py-3 pr-4 font-semibold">Bom para</td>
              <td className="py-3 pr-4">Reparo e uso diário</td>
              <td className="py-3 pr-4">Detalhe fino e miniatura</td>
              <td className="py-3">Trabalho e peça grande</td>
            </tr>
            <tr className="border-b border-purple-50">
              <td className="py-3 pr-4 font-semibold">Acabamento</td>
              <td className="py-3 pr-4">Camadas visíveis</td>
              <td className="py-3 pr-4">Liso</td>
              <td className="py-3">Preciso</td>
            </tr>
            <tr className="border-b border-purple-50">
              <td className="py-3 pr-4 font-semibold">Força da peça</td>
              <td className="py-3 pr-4">Boa</td>
              <td className="py-3 pr-4">Menor</td>
              <td className="py-3">Alta</td>
            </tr>
            <tr>
              <td className="py-3 pr-4 font-semibold">Preço</td>
              <td className="py-3 pr-4">Mais em conta</td>
              <td className="py-3 pr-4">Intermediário</td>
              <td className="py-3">Mais caro</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section className="mt-10 grid items-center gap-6 rounded-3xl bg-white p-5 shadow-sm md:grid-cols-2">
        <img src="/imagens/evidencia.jpg" alt="Peça impressa sendo conferida com régua antes da entrega" className="h-64 w-full rounded-2xl object-cover" loading="lazy" />
        <div>
          <h2 className="text-2xl font-extrabold text-roxo">Você vê a prova antes de liberar o pagamento</h2>
          <p className="mt-2 text-lg text-slate-600">O maker envia foto com régua, medida crítica, material real e foto da embalagem. Só depois da sua aprovação e do recebimento o pagamento é liberado.</p>
          <Link to="/cadastro" className="mt-5 block max-w-sm">
            <BotaoPrimario>Começar meu pedido</BotaoPrimario>
          </Link>
        </div>
      </section>
      <section className="mt-6 rounded-3xl border border-red-200 bg-red-50 p-5">
        <h2 className="text-xl font-extrabold text-red-800">O que o Printai recusa</h2>
        <p className="mt-1 text-red-900">Peça de segurança ou risco não entra: freio, gás encanado, botijão, rede elétrica, alta rotação, calor alto, arma, airbag e cinto de segurança. Nesses casos, procure peça original e profissional da área.</p>
      </section>
    </main>
  );
}
