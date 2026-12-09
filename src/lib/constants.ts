import type {
  DestinoReembolso,
  EtapaLead,
  FormaPagamento,
  NaturezaConta,
  SeveridadeAlerta,
  StatusComissao,
  StatusConta,
  StatusReembolso,
  StatusVenda,
  StatusViagem,
  TipoAlerta,
  RecebimentoPagamento,
  TipoDocumento,
  TipoFornecedor,
  TipoInteracaoCrm,
  TipoVenda,
} from "@/types/entities";

export const STATUS_VIAGEM_LABEL: Record<StatusViagem, string> = {
  orcamento: "Orçamento",
  confirmada: "Confirmada",
  em_andamento: "Em andamento",
  concluida: "Concluída",
  cancelada: "Cancelada",
};

export const STATUS_VIAGEM_OPTIONS = Object.entries(STATUS_VIAGEM_LABEL).map(
  ([value, label]) => ({ value: value as StatusViagem, label })
);

// "Como recebi": decide o status da conta gerada no backend.
export const RECEBIMENTO_LABEL: Record<RecebimentoPagamento, string> = {
  agencia: "Recebido pela agência",
  operadora: "Pago direto à operadora",
  pendente: "A receber do cliente",
};

export const RECEBIMENTO_OPTIONS = Object.entries(RECEBIMENTO_LABEL).map(
  ([value, label]) => ({ value: value as RecebimentoPagamento, label })
);

export const RECEBIMENTO_TONE: Record<RecebimentoPagamento, "success" | "info" | "warning"> = {
  agencia: "success",
  operadora: "info",
  pendente: "warning",
};

export const FORMA_PAGAMENTO_LABEL: Record<FormaPagamento, string> = {
  cartao_credito: "Cartão de crédito",
  cartao_debito: "Cartão de débito",
  pix: "Pix",
  boleto: "Boleto",
  transferencia: "Transferência",
  dinheiro: "Dinheiro",
};

export const FORMA_PAGAMENTO_OPTIONS = Object.entries(FORMA_PAGAMENTO_LABEL).map(
  ([value, label]) => ({ value: value as FormaPagamento, label })
);

export const ehCartao = (forma: FormaPagamento) =>
  forma === "cartao_credito" || forma === "cartao_debito";

export const STATUS_REEMBOLSO_LABEL: Record<StatusReembolso, string> = {
  solicitado: "Solicitado",
  em_analise: "Em análise",
  aprovado: "Aprovado",
  pago: "Pago",
  negado: "Negado",
};

export const STATUS_REEMBOLSO_OPTIONS = Object.entries(STATUS_REEMBOLSO_LABEL).map(
  ([value, label]) => ({ value: value as StatusReembolso, label })
);

export const DESTINO_REEMBOLSO_LABEL: Record<DestinoReembolso, string> = {
  cliente: "Devolver ao cliente",
  carteira_fornecedor: "Virar crédito no fornecedor (carteira digital)",
};

export const DESTINO_REEMBOLSO_OPTIONS = Object.entries(DESTINO_REEMBOLSO_LABEL).map(
  ([value, label]) => ({ value: value as DestinoReembolso, label })
);

export const NATUREZA_CONTA_LABEL: Record<NaturezaConta, string> = {
  a_pagar: "A pagar",
  a_receber: "A receber",
};

export const STATUS_CONTA_LABEL: Record<StatusConta, string> = {
  pendente: "Pendente",
  pago: "Pago",
  atrasado: "Atrasado",
  cancelado: "Cancelado",
};

export const STATUS_CONTA_OPTIONS = Object.entries(STATUS_CONTA_LABEL).map(
  ([value, label]) => ({ value: value as StatusConta, label })
);

export const STATUS_COMISSAO_LABEL: Record<StatusComissao, string> = {
  pendente: "Pendente",
  recebida: "Recebida",
  cancelada: "Cancelada",
};

export const STATUS_COMISSAO_OPTIONS = Object.entries(STATUS_COMISSAO_LABEL).map(
  ([value, label]) => ({ value: value as StatusComissao, label })
);

export const TIPO_DOCUMENTO_LABEL: Record<TipoDocumento, string> = {
  passaporte: "Passaporte",
  rg: "RG",
  cpf: "CPF",
  visto: "Visto",
  outro: "Outro",
};

export const TIPO_DOCUMENTO_OPTIONS = Object.entries(TIPO_DOCUMENTO_LABEL).map(
  ([value, label]) => ({ value: value as TipoDocumento, label })
);

export const TIPO_FORNECEDOR_LABEL: Record<TipoFornecedor, string> = {
  companhia_aerea: "Aéreo",
  hotel: "Hotel",
  operadora: "Operadora",
  seguradora: "Seguro viagem",
  transfer: "Transfer",
  aluguel_carro: "Aluguel de carro",
  passeios: "Passeio",
  cruzeiro: "Cruzeiro",
  ingressos: "Ingressos",
  outro: "Outro",
};

export const TIPO_FORNECEDOR_OPTIONS = Object.entries(TIPO_FORNECEDOR_LABEL).map(
  ([value, label]) => ({ value: value as TipoFornecedor, label })
);

export const TIPO_VENDA_LABEL: Record<TipoVenda, string> = {
  viagem: "Viagem",
  aereo: "Aéreo",
  hotel: "Hotel",
  transfer: "Transfer",
  seguro: "Seguro viagem",
  cruzeiro: "Cruzeiro",
  passeio: "Passeio",
  aluguel_carro: "Aluguel de carro",
  ingressos: "Ingressos",
  outro: "Outro",
};

export const TIPO_VENDA_OPTIONS = Object.entries(TIPO_VENDA_LABEL).map(
  ([value, label]) => ({ value: value as TipoVenda, label })
);

export const STATUS_VENDA_LABEL: Record<StatusVenda, string> = {
  orcamento: "Orçamento",
  confirmada: "Confirmada",
  cancelada: "Cancelada",
};

export const STATUS_VENDA_OPTIONS = Object.entries(STATUS_VENDA_LABEL).map(
  ([value, label]) => ({ value: value as StatusVenda, label })
);

export const ETAPA_LEAD_LABEL: Record<EtapaLead, string> = {
  orcar: "Orçar",
  enviado: "Enviado",
  aguardando_cliente: "Aguardando cliente",
  reuniao: "Reunião",
  fechado: "Fechado",
  perdido: "Perdido",
};

export const ETAPA_LEAD_OPTIONS = Object.entries(ETAPA_LEAD_LABEL).map(
  ([value, label]) => ({ value: value as EtapaLead, label })
);

export const REGIME_ALIMENTACAO_OPTIONS = [
  "Sem refeição",
  "Café da manhã",
  "Meia pensão",
  "Pensão completa",
  "All inclusive",
] as const;

// Bagagens de um trecho: cada tipo guarda a quantidade (0 = não incluída).
export const BAGAGEM_TIPOS = [
  { campo: "bagMochila", label: "Mochila ou bolsa" },
  { campo: "bagMao", label: "Mala de bordo" },
  { campo: "bagDespachada", label: "Bagagem despachada" },
  { campo: "bagExtra", label: "Bagagem extra" },
] as const;

export type CampoBagagem = (typeof BAGAGEM_TIPOS)[number]["campo"];

export function resumoBagagens(trecho: Partial<Record<CampoBagagem, number>>) {
  return BAGAGEM_TIPOS.filter((b) => (trecho[b.campo] ?? 0) > 0)
    .map((b) => `${trecho[b.campo]}× ${b.label.toLowerCase()}`)
    .join(", ");
}

export const TIPO_INTERACAO_CRM_LABEL: Record<TipoInteracaoCrm, string> = {
  ligacao: "Ligação",
  email: "E-mail",
  whatsapp: "WhatsApp",
  reuniao: "Reunião",
  nota: "Nota",
};

export const TIPO_INTERACAO_CRM_OPTIONS = Object.entries(TIPO_INTERACAO_CRM_LABEL).map(
  ([value, label]) => ({ value: value as TipoInteracaoCrm, label })
);

export const TIPO_ALERTA_LABEL: Record<TipoAlerta, string> = {
  checkin: "Check-in aéreo",
  aniversario: "Aniversário",
  passaporte: "Passaporte vencendo",
  termino: "Término de viagem",
  recebimento: "Recebimento",
};

export const SEVERIDADE_ALERTA_LABEL: Record<SeveridadeAlerta, string> = {
  info: "Informativo",
  atencao: "Atenção",
  urgente: "Urgente",
};
