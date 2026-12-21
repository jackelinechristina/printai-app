import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { pedir, reais, rotuloCategoria, rotuloEntrada, rotuloPagamento, rotuloStatus } from "../api";
import type { Pedido, Usuario } from "../api";
import { Aviso, BotoesEditarExcluir, BotaoPrimario, Carregando, ListaVazia, Selo, TituloTela, Voltar } from "../componentes";

export function CartaoPedido({ pedido, usuario }: { pedido: Pedido; usuario: Usuario }) {
  const clienteConsultas = useQueryClient();
  const excluir = useMutation({
    mutationFn: () => pedir<void>("/pedidos/" + pedido.id, { method: "DELETE" }),
    onSuccess: () => clienteConsultas.invalidateQueries({ queryKey: ["pedidos"] }),
  });
  const meuPedidoAberto = usuario.id === pedido.cliente_id && (pedido.status === "aberto" || pedido.status === "cancelado");
  return (
    <article className="rounded-3xl border border-purple-100 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-roxo">{pedido.titulo}</h2>
          <p className="mt-1 text-slate-600">{pedido.descricao}</p>
        </div>
        <Selo>{rotuloStatus[pedido.status] ?? pedido.status}</Selo>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Selo>{rotuloCategoria[pedido.categoria] ?? pedido.categoria}</Selo>
        <Selo>{rotuloEntrada[pedido.entrada_tipo] ?? pedido.entrada_tipo}</Selo>
        <Selo>Teto {reais(pedido.teto_preco_centavos)}</Selo>
        <Selo>{pedido.prazo_dias} dias</Selo>
      </div>
      <p className="mt-3 font-medium text-slate-700">{rotuloPagamento[pedido.pagamento_status] ?? pedido.pagamento_status}</p>
      {excluir.isError ? (
        <div className="mt-3">
          <Aviso texto={(excluir.error as Error).message} />
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Link to={"/pedidos/" + pedido.id} className="rounded-xl bg-roxo px-5 py-2 font-bold text-white hover:opacity-90">
          Abrir pedido
        </Link>
        {meuPedidoAberto ? (
          <BotoesEditarExcluir
            onEditar={() => {
              window.location.href = "/pedidos/" + pedido.id + "?editar=1";
            }}
            onExcluir={() => {
              if (window.confirm("Excluir este pedido de vez?")) excluir.mutate();
            }}
            excluindo={excluir.isPending}
          />
        ) : null}
      </div>
    </article>
  );
}

export function Pedidos({ usuario }: { usuario: Usuario }) {
  const pedidos = useQuery({ queryKey: ["pedidos"], queryFn: () => pedir<Pedido[]>("/pedidos") });
  const titulo = usuario.papel === "cliente" ? "Seus pedidos" : usuario.papel === "maker" ? "Pedidos para você imprimir" : usuario.papel === "modelador" ? "Pedidos que precisam de modelagem" : "Todos os pedidos";
  const subtitulo =
    usuario.papel === "cliente"
      ? "Cada pedido mostra status, propostas com preço aberto e a evidência antes do pagamento."
      : usuario.papel === "maker"
        ? "Pedidos abertos e os que você já assumiu. Mande proposta com preço aberto."
        : "Pedidos abertos e os que você assumiu para modelar.";
  const lista = (pedidos.data ?? []).filter((pedido) => usuario.papel !== "modelador" || pedido.entrada_tipo !== "arquivo" || pedido.modelador_id === usuario.id);
  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-10">
      <Voltar para="/app" texto="Voltar para o início" />
      <TituloTela titulo={titulo} subtitulo={subtitulo} />
      {usuario.papel === "cliente" ? (
        <Link to="/pedidos/novo" className="mb-6 block max-w-sm">
          <BotaoPrimario>Criar novo pedido</BotaoPrimario>
        </Link>
      ) : null}
      {pedidos.isPending ? <Carregando texto="Buscando pedidos…" /> : null}
      {pedidos.isError ? <Aviso texto={(pedidos.error as Error).message} /> : null}
      {pedidos.data && lista.length === 0 ? <ListaVazia titulo="Nenhum pedido por aqui ainda" descricao={usuario.papel === "cliente" ? "Crie o primeiro pedido e makers perto de você vão mandar proposta com preço aberto." : "Quando um pedido novo abrir, ele aparece aqui na hora."} /> : null}
      <div className="grid gap-5">
        {lista.map((pedido) => (
          <CartaoPedido key={pedido.id} pedido={pedido} usuario={usuario} />
        ))}
      </div>
    </main>
  );
}

export function useInvalidarPedido(id: string) {
  const clienteConsultas = useQueryClient();
  return async () => {
    await clienteConsultas.invalidateQueries({ queryKey: ["pedido", id] });
    await clienteConsultas.invalidateQueries({ queryKey: ["pedidos"] });
    await clienteConsultas.invalidateQueries({ queryKey: ["propostas", id] });
    await clienteConsultas.invalidateQueries({ queryKey: ["mensagens", id] });
    await clienteConsultas.invalidateQueries({ queryKey: ["evidencias", id] });
    await clienteConsultas.invalidateQueries({ queryKey: ["avaliacoes", id] });
    await clienteConsultas.invalidateQueries({ queryKey: ["disputas", id] });
  };
}

