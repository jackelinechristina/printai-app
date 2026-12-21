export const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export type Papel = "cliente" | "maker" | "modelador" | "admin";
export type NivelAuxilio = "ajuda_completa" | "orientacao_rapida" | "ja_sei";

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  papel: Papel;
  cidade: string;
  bairro: string;
  nivel_auxilio: NivelAuxilio | null;
  criado_em: string;
}

export interface Impressora {
  id: number;
  maker_id: number;
  marca: string;
  modelo: string;
  tipo: "fdm" | "resina" | "industrial";
  largura_cm: number;
  profundidade_cm: number;
  altura_cm: number;
  materiais: string[];
  cores: string[];
  categorias: string[];
  preco_hora_centavos: number;
  retirada_local: boolean;
  bairro: string;
  raio_km: number;
  limitacoes: string;
  sobras: string;
  calibracao: string;
  manutencao: string;
  agenda: string;
  preco_acabamento_centavos: number;
  aceita_correio: boolean;
  ativa: boolean;
  criado_em: string;
}

export interface Pedido {
  id: number;
  cliente_id: number;
  maker_id: number | null;
  modelador_id: number | null;
  proposta_escolhida_id: number | null;
  titulo: string;
  categoria: string;
  descricao: string;
  entrada_tipo: string;
  teto_preco_centavos: number;
  entrega: string;
  prazo_dias: number;
  aguenta_peso: boolean;
  enfrenta_calor: boolean;
  enfrenta_agua: boolean;
  tem_movimento: boolean;
  encaixe_preciso: boolean;
  status: string;
  pagamento_status: string;
  recebido: boolean;
  criado_em: string;
  atualizado_em: string;
}

export interface Proposta {
  id: number;
  pedido_id: number;
  maker_id: number;
  impressora_id: number | null;
  material: string;
  prazo_dias: number;
  gramas: number;
  material_centavos: number;
  maquina_centavos: number;
  modelagem_centavos: number;
  acabamento_centavos: number;
  entrega_centavos: number;
  taxa_centavos: number;
  total_centavos: number;
  status: string;
  fila_economica: boolean;
  maker_nome: string;
  maker_bairro: string;
  maker_cidade: string;
  impressora_resumo: string;
  evidencias_anteriores: number;
  selos: string[];
  criado_em: string;
}

export interface Mensagem {
  id: number;
  pedido_id: number;
  autor_id: number;
  texto: string;
  alerta_negociacao_fora: boolean;
  criado_em: string;
}

export interface Evidencia {
  id: number;
  pedido_id: number;
  maker_id: number;
  foto_url: string;
  medida_critica_mm: number;
  material_real: string;
  video_url: string | null;
  embalagem_foto_url: string | null;
  status: string;
  criado_em: string;
}

export interface Padrao {
  id: number;
  criado_por_id: number;
  aparelho: string;
  marca: string;
  modelo: string;
  peca: string;
  material: string;
  medidas: string;
  reforco: string;
  licenca: string;
  validado: boolean;
  relatos_funcionou: number;
  relatos_quebrou: number;
  criado_em: string;
}

export interface Relato {
  id: number;
  padrao_id: number;
  usuario_id: number;
  funcionou: boolean;
  comentario: string;
  criado_em: string;
}

export interface Avaliacao {
  id: number;
  pedido_id: number;
  avaliador_id: number;
  avaliado_id: number;
  categoria: string;
  nota: number;
  comentario: string;
  criado_em: string;
}

export interface Disputa {
  id: number;
  pedido_id: number;
  autor_id: number;
  motivo: string;
  status: string;
  criado_em: string;
}

export interface PerfilModelador {
  id: number;
  usuario_id: number;
  nome: string;
  cidade: string;
  bairro: string;
  especialidades: string[];
  programas: string[];
  formatos: string[];
  modela_por: string[];
  descricao: string;
  preco_base_centavos: number;
  prazo_dias: number;
  licenca_biblioteca: boolean;
  criado_em: string;
}

export class ErroApi extends Error {
  status: number;
  constructor(status: number, mensagem: string) {
    super(mensagem);
    this.status = status;
  }
}

async function tratar<T>(resposta: Response): Promise<T> {
  if (resposta.status === 204) return undefined as T;
  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const detalhe = dados && typeof dados.detail === "string" ? dados.detail : "Algo não deu certo. Confira os dados e tente de novo.";
    throw new ErroApi(resposta.status, detalhe);
  }
  return dados as T;
}

export async function pedir<T>(caminho: string, opcoes: RequestInit = {}): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(API_URL + caminho, {
      ...opcoes,
      credentials: "include",
      headers: { "Content-Type": "application/json", ...(opcoes.headers ?? {}) },
    });
  } catch {
    throw new ErroApi(0, "Não consegui falar com o servidor do Printai. Confira se o backend está rodando em " + API_URL + " e tente de novo.");
  }
  return tratar<T>(resposta);
}

export function enviar<T>(caminho: string, corpo: unknown, metodo = "POST"): Promise<T> {
  return pedir<T>(caminho, { method: metodo, body: JSON.stringify(corpo) });
}

export function reais(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function paraCentavos(valor: string): number {
  const numero = Number(valor.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(numero) ? Math.round(numero * 100) : 0;
}

export function deCentavos(centavos: number): string {
  return (centavos / 100).toFixed(2).replace(".", ",");
}

export const rotuloStatus: Record<string, string> = {
  aberto: "Aberto, recebendo propostas",
  aguardando_aceite: "Maker escolhido, aguardando aceite",
  em_producao: "Em produção",
  evidencia_enviada: "Evidência enviada, aguardando você",
  evidencia_aprovada: "Evidência aprovada",
  evidencia_rejeitada: "Ajuste pedido na evidência",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

export const rotuloPagamento: Record<string, string> = {
  sem_pagamento: "Sem pagamento ainda",
  retido: "Pagamento retido até a evidência ser aprovada",
  liberado: "Pagamento liberado para o maker",
  reembolsado: "Pagamento reembolsado",
};

export const rotuloCategoria: Record<string, string> = {
  reparo: "Reparo",
  sob_medida: "Sob medida",
  decoracao: "Decoração",
  prototipo: "Protótipo",
};

export const rotuloEntrada: Record<string, string> = {
  arquivo: "Arquivo pronto",
  foto: "Foto da peça",
  ideia: "Desenho ou ideia",
  peca_quebrada: "Peça quebrada",
};

export const rotuloEntrega: Record<string, string> = {
  retirada: "Retirada no bairro",
  correio: "Correio",
  tanto_faz: "Tanto faz",
};

export const rotuloAuxilio: Record<string, string> = {
  ajuda_completa: "Ajuda completa para escolher",
  orientacao_rapida: "Orientação rápida",
  ja_sei: "Já sei o que preciso",
};
