import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { enviar, paraCentavos, reais, rotuloCategoria, rotuloEntrada, rotuloEntrega } from "../api";
import type { Pedido } from "../api";
import { Aviso, BotaoPrimario, BotaoSecundario, Campo, CartaoEscolha, TituloTela, Voltar, classeEntrada } from "../componentes";

const entradas = [
  { valor: "arquivo", titulo: "Arquivo pronto", descricao: "Você já tem o arquivo em STL, 3MF, OBJ ou STEP." },
  { valor: "foto", titulo: "Foto da peça", descricao: "Você tem foto e a gente ajuda a transformar em arquivo." },
  { valor: "ideia", titulo: "Desenho ou ideia", descricao: "Você desenhou ou só sabe explicar o que imagina." },
  { valor: "peca_quebrada", titulo: "Peça quebrada", descricao: "A peça quebrou e você quer outra igual ou reforçada." },
];

const categorias = [
  { valor: "reparo", titulo: "Reparo", descricao: "Consertar algo que quebrou ou perdeu uma parte." },
  { valor: "sob_medida", titulo: "Sob medida", descricao: "Peça feita para encaixar no seu caso." },
  { valor: "decoracao", titulo: "Decoração", descricao: "Peça para enfeitar, presentear ou colecionar." },
  { valor: "prototipo", titulo: "Protótipo", descricao: "Testar uma ideia antes de produzir para valer." },
];

const necessidades = [
  { campo: "aguenta_peso", titulo: "Vai aguentar peso?", descricao: "A peça segura algo ou recebe força no uso." },
  { campo: "enfrenta_calor", titulo: "Vai enfrentar calor?", descricao: "Fica perto de fonte de calor ou no sol forte." },
  { campo: "enfrenta_agua", titulo: "Vai enfrentar água?", descricao: "Molha, fica na chuva ou em lugar úmido." },
  { campo: "tem_movimento", titulo: "Tem movimento?", descricao: "Gira, desliza, abre e fecha ou flexiona." },
  { campo: "encaixe_preciso", titulo: "Precisa encaixar certinho?", descricao: "O encaixe tem medida exata e não pode folgar." },
] as const;

type CampoNecessidade = (typeof necessidades)[number]["campo"];

export function PedidoNovo() {
  const navegar = useNavigate();
  const clienteConsultas = useQueryClient();
  const [passo, setPasso] = useState(0);
  const [entrada, setEntrada] = useState("");
  const [categoria, setCategoria] = useState("");
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [marcadas, setMarcadas] = useState<Record<CampoNecessidade, boolean>>({ aguenta_peso: false, enfrenta_calor: false, enfrenta_agua: false, tem_movimento: false, encaixe_preciso: false });
  const [teto, setTeto] = useState("");
  const [prazo, setPrazo] = useState("7");
  const [entrega, setEntrega] = useState("retirada");
  const criar = useMutation({
    mutationFn: () =>
      enviar<Pedido>("/pedidos", {
        titulo,
        categoria,
        descricao,
        entrada_tipo: entrada,
        teto_preco_centavos: paraCentavos(teto),
        entrega,
        prazo_dias: Number(prazo),
        ...marcadas,
      }),
    onSuccess: async (pedido) => {
      await clienteConsultas.invalidateQueries({ queryKey: ["pedidos"] });
      navegar("/pedidos/" + pedido.id);
    },
  });
  const totalPassos = 6;
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10">
      <Voltar para="/app" texto="Voltar para o início" />
      <p className="mb-2 font-semibold text-rosa">
        Passo {passo + 1} de {totalPassos}
      </p>
      <div className="mb-6 h-2 overflow-hidden rounded-full bg-purple-100">
        <div className="h-full rounded-full bg-gradient-to-r from-roxo-claro via-rosa to-azul" style={{ width: String(((passo + 1) / totalPassos) * 100) + "%" }} />
      </div>
      {passo === 0 ? (
        <section>
          <TituloTela titulo="O que você tem em mãos?" subtitulo="Escolha o ponto de partida. Qualquer um serve." />
          <div className="grid gap-4">
            {entradas.map((item) => (
              <CartaoEscolha
                key={item.valor}
                titulo={item.titulo}
                descricao={item.descricao}
                selecionado={entrada === item.valor}
                onClick={() => {
                  setEntrada(item.valor);
                  setPasso(1);
                }}
              />
            ))}
          </div>
        </section>
      ) : null}
      {passo === 1 ? (
        <section>
          <TituloTela titulo="Para que serve a peça?" subtitulo="Isso ajuda a achar maker com selo nessa categoria." />
          <div className="grid gap-4">
            {categorias.map((item) => (
              <CartaoEscolha
                key={item.valor}
                titulo={item.titulo}
                descricao={item.descricao}
                selecionado={categoria === item.valor}
                onClick={() => {
                  setCategoria(item.valor);
                  setPasso(2);
                }}
              />
            ))}
          </div>
          <div className="mt-5">
            <BotaoSecundario onClick={() => setPasso(0)}>Voltar um passo</BotaoSecundario>
          </div>
        </section>
      ) : null}
      {passo === 2 ? (
        <section>
          <TituloTela titulo="Conte da peça" subtitulo="Nome curto e o que você sabe: medida, cor, onde ela vai e o que quebrou." />
          <div className="grid gap-4">
            <Campo rotulo="Nome da peça">
              <input required minLength={3} maxLength={160} value={titulo} onChange={(e) => setTitulo(e.target.value)} className={classeEntrada} placeholder="Trava da porta da geladeira" />
            </Campo>
            <Campo rotulo="Descrição" ajuda="Pelo menos 10 caracteres. Se tiver medida com régua, escreva aqui.">
              <textarea required minLength={10} maxLength={3000} rows={5} value={descricao} onChange={(e) => setDescricao(e.target.value)} className={classeEntrada} placeholder="Quebrou no clique. Tenho foto e medida com régua: 4,2 cm de largura." />
            </Campo>
            <BotaoPrimario disabled={titulo.trim().length < 3 || descricao.trim().length < 10} onClick={() => setPasso(3)}>
              Continuar
            </BotaoPrimario>
            <BotaoSecundario onClick={() => setPasso(1)}>Voltar um passo</BotaoSecundario>
          </div>
        </section>
      ) : null}
      {passo === 3 ? (
        <section>
          <TituloTela titulo="O que a peça enfrenta?" subtitulo="Marque só o que for verdade. Isso muda o material certo." />
          <div className="grid gap-4">
            {necessidades.map((item) => (
              <CartaoEscolha key={item.campo} titulo={item.titulo} descricao={item.descricao + (marcadas[item.campo] ? " Marcado: sim." : " Marcado: não.")} selecionado={marcadas[item.campo]} onClick={() => setMarcadas((atual) => ({ ...atual, [item.campo]: !atual[item.campo] }))} />
            ))}
            <BotaoPrimario onClick={() => setPasso(4)}>Continuar</BotaoPrimario>
            <BotaoSecundario onClick={() => setPasso(2)}>Voltar um passo</BotaoSecundario>
          </div>
        </section>
      ) : null}
      {passo === 4 ? (
        <section>
          <TituloTela titulo="Preço, prazo e entrega" subtitulo="Você define o teto. Proposta acima dele não precisa ser aceita." />
          <div className="grid gap-4">
            <Campo rotulo="Teto de preço em reais" ajuda="Exemplo: 80,00">
              <input required inputMode="decimal" value={teto} onChange={(e) => setTeto(e.target.value)} className={classeEntrada} placeholder="80,00" />
            </Campo>
            <Campo rotulo="Prazo em dias">
              <input required type="number" min={1} max={180} value={prazo} onChange={(e) => setPrazo(e.target.value)} className={classeEntrada} />
            </Campo>
            <Campo rotulo="Como você quer receber?">
              <select value={entrega} onChange={(e) => setEntrega(e.target.value)} className={classeEntrada}>
                <option value="retirada">Retirada no bairro</option>
                <option value="correio">Correio</option>
                <option value="tanto_faz">Tanto faz</option>
              </select>
            </Campo>
            <BotaoPrimario disabled={paraCentavos(teto) <= 0 || Number(prazo) < 1} onClick={() => setPasso(5)}>
              Ver o resumo
            </BotaoPrimario>
            <BotaoSecundario onClick={() => setPasso(3)}>Voltar um passo</BotaoSecundario>
          </div>
        </section>
      ) : null}
      {passo === 5 ? (
        <section>
          <TituloTela titulo="Confira antes de publicar" subtitulo="Makers perto de você vão ver este pedido e mandar proposta com preço aberto." />
          <div className="grid gap-3 rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
            <p>
              <strong className="text-roxo">Peça: </strong>
              {titulo}
            </p>
            <p>
              <strong className="text-roxo">Ponto de partida: </strong>
              {rotuloEntrada[entrada]}
            </p>
            <p>
              <strong className="text-roxo">Categoria: </strong>
              {rotuloCategoria[categoria]}
            </p>
            <p>
              <strong className="text-roxo">Descrição: </strong>
              {descricao}
            </p>
            <p>
              <strong className="text-roxo">Enfrenta: </strong>
              {necessidades.filter((item) => marcadas[item.campo]).map((item) => item.titulo.replace("?", "").toLowerCase()).join(", ") || "nada especial marcado"}
            </p>
            <p>
              <strong className="text-roxo">Teto: </strong>
              {reais(paraCentavos(teto))} · <strong className="text-roxo">Prazo: </strong>
              {prazo} dias · <strong className="text-roxo">Entrega: </strong>
              {rotuloEntrega[entrega]}
            </p>
          </div>
          <div className="mt-5 rounded-3xl border border-red-200 bg-red-50 p-5">
            <p className="font-bold text-red-800">Verificação de segurança</p>
            <p className="mt-1 text-red-900">O Printai recusa peça de freio, gás encanado, botijão, rede elétrica, alta rotação, calor alto, arma, airbag e cinto de segurança. Se o seu pedido for um desses, ele não será publicado.</p>
          </div>
          {criar.isError ? (
            <div className="mt-5">
              <Aviso texto={(criar.error as Error).message} />
            </div>
          ) : null}
          <div className="mt-5 grid gap-3">
            <BotaoPrimario disabled={criar.isPending} onClick={() => criar.mutate()}>
              {criar.isPending ? "Publicando…" : "Publicar pedido"}
            </BotaoPrimario>
            <BotaoSecundario onClick={() => setPasso(4)}>Voltar um passo</BotaoSecundario>
          </div>
        </section>
      ) : null}
    </main>
  );
}
