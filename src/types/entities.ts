// Tipos de domínio do sistema. Espelham o formato de resposta assumido da API REST
// (ver API_ENDPOINTS.md na raiz do projeto para o contrato completo).

export type ID = string;

export interface Timestamps {
  criadoEm: string;
  atualizadoEm: string;
}

// ---------- Admin / Auth ----------

export interface Admin {
  id: ID;
  nome: string;
  email: string;
}

export interface LoginPayload {
  email: string;
  senha: string;
}

// ---------- Cliente ----------

export type TipoDocumento = "passaporte" | "rg" | "cpf" | "visto" | "outro";

export interface DocumentoAnexo extends Timestamps {
  id: ID;
  tipo: TipoDocumento;
  nomeArquivo: string;
  url: string;
  tamanhoBytes: number;
  mimeType: string;
  clienteId?: ID;
  viagemId?: ID;
  passageiroId?: ID;
}

export interface Cliente extends Timestamps {
  id: ID;
  nome: string;
  email?: string;
  telefone?: string;
  telefoneDdi?: string;
  dataNascimento?: string;
  numeroPassaporte?: string;
  validadePassaporte?: string;
  rg?: string;
  cpf?: string;
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  observacoes?: string;
  anexos?: DocumentoAnexo[];
  viagens?: ViagemResumo[];
}

export type ClienteInput = Omit<
  Cliente,
  "id" | "criadoEm" | "atualizadoEm" | "anexos" | "viagens"
>;

// ---------- Viagem / Passageiros ----------

export type StatusViagem =
  | "orcamento"
  | "confirmada"
  | "em_andamento"
  | "concluida"
  | "cancelada";

// O passageiro tem os mesmos dados do cadastro de Cliente (e vira um Cliente
// ao ser criado), mais o que é específico da viagem: parentesco e bilhete.
export interface Passageiro
  extends Timestamps,
    Omit<Cliente, "id" | "criadoEm" | "atualizadoEm" | "anexos" | "viagens"> {
  id: ID;
  viagemId: ID;
  parentesco?: string;
  numeroBilhete?: string;
}

export type PassageiroInput = Omit<
  Passageiro,
  "id" | "viagemId" | "criadoEm" | "atualizadoEm"
>;

export interface Viagem extends Timestamps {
  id: ID;
  clienteId: ID;
  cliente?: Cliente;
  destino: string;
  dataIda: string;
  dataVolta: string;
  companhiaAerea?: string;
  localizador?: string;
  tipoViagem?: TipoViagem;
  status: StatusViagem;
  observacoes?: string;
  trechos?: VooTrecho[];
  passageiros?: Passageiro[];
  pagamentos?: Pagamento[];
  reembolsos?: Reembolso[];
  comissao?: Comissao;
  vendas?: Venda[];
  anexos?: DocumentoAnexo[];
}

export type SentidoTrecho = "ida" | "volta";
export type TipoViagem = "ida" | "ida_volta" | "multidestino";

export interface VooTrecho {
  id?: ID;
  ordem?: number;
  sentido: SentidoTrecho;
  // 1 = ida, 2 = volta; no multidestino, Trecho 1..N.
  segmento?: number;
  numeroVoo?: string;
  companhia?: string;
  origemIata?: string;
  origemAeroporto?: string;
  destinoIata?: string;
  destinoAeroporto?: string;
  // Horário local do aeroporto, serializado como ISO em UTC (ver backend).
  partidaPrevista?: string;
  chegadaPrevista?: string;
  terminalPartida?: string;
  terminalChegada?: string;
  aeronave?: string;
  classe?: string;
  bagagem?: string;
  localizador?: string;
  bagMochila: number;
  bagMao: number;
  bagDespachada: number;
  bagExtra: number;
}

export interface ViagemResumoCompleto extends Omit<Viagem, "comissao" | "vendas"> {
  cliente: Cliente;
  trechos: VooTrecho[];
  passageiros: Passageiro[];
  pagamentos: Pagamento[];
  reembolsos: Reembolso[];
  comissoes: Comissao[];
  contas: ContaFinanceira[];
  vendas: (Omit<Venda, "itens"> & { itens: (VendaItem & { fornecedorNome?: string })[] })[];
  totais: {
    totalVendido: number;
    pagoFornecedores: number;
    recebido: number;
    aReceber: number;
    comissao: number;
  };
}

export interface ViagemResumo {
  id: ID;
  destino: string;
  dataIda: string;
  dataVolta: string;
  status: StatusViagem;
}

export type ViagemInput = Omit<
  Viagem,
  | "id"
  | "criadoEm"
  | "atualizadoEm"
  | "cliente"
  | "passageiros"
  | "pagamentos"
  | "reembolsos"
  | "anexos"
  | "comissao"
  | "vendas"
> & {
  comissao?: { valor: number; fornecedor?: string } | null;
  // Só na criação — na edição passageiros e venda têm abas próprias.
  passageiros?: PassageiroInput[];
  venda?: Pick<VendaInput, "dataVenda" | "observacoes" | "numeroPedidoExtras" | "itens">;
};

// ---------- Pagamentos ----------

export type RecebimentoPagamento = "agencia" | "operadora" | "pendente";
export type FormaPagamento =
  | "cartao_credito"
  | "cartao_debito"
  | "pix"
  | "boleto"
  | "transferencia"
  | "dinheiro";

export interface Pagamento extends Timestamps {
  id: ID;
  viagemId: ID;
  fornecedor: string;
  formaPagamento: FormaPagamento;
  recebimento: RecebimentoPagamento;
  cartaoUtilizado?: string;
  valor: number;
  parcelas: number;
  dataPagamento: string;
  observacoes?: string;
}

export type PagamentoInput = Omit<
  Pagamento,
  "id" | "viagemId" | "criadoEm" | "atualizadoEm"
>;

export interface PagamentoLoteInput {
  fornecedor: string;
  dataPagamento: string;
  observacoes?: string;
  formas: Pick<PagamentoInput, "formaPagamento" | "recebimento" | "cartaoUtilizado" | "valor" | "parcelas">[];
}

// ---------- Reembolsos ----------

export type StatusReembolso = "solicitado" | "em_analise" | "aprovado" | "pago" | "negado";
export type DestinoReembolso = "cliente" | "carteira_fornecedor";

export interface Reembolso extends Timestamps {
  id: ID;
  viagemId: ID;
  pagamentoId?: ID;
  fornecedorId?: ID;
  destino: DestinoReembolso;
  motivo: string;
  valorSolicitado: number;
  valorAprovado?: number;
  status: StatusReembolso;
  dataSolicitacao: string;
  dataConclusao?: string;
  observacoes?: string;
}

export type ReembolsoInput = Omit<
  Reembolso,
  "id" | "viagemId" | "criadoEm" | "atualizadoEm"
>;

// ---------- Contas / Financeiro ----------

export type NaturezaConta = "a_pagar" | "a_receber";
export type StatusConta = "pendente" | "pago" | "atrasado" | "cancelado";

export interface ContaFinanceira extends Timestamps {
  id: ID;
  natureza: NaturezaConta;
  descricao: string;
  origem: "cliente" | "fornecedor";
  origemNome: string;
  viagemId?: ID;
  clienteId?: ID;
  cliente?: Cliente;
  valor: number;
  vencimento: string;
  status: StatusConta;
  fonte?: string; // ex.: nome do cartão / conta bancária
  // false para entradas apenas informativas (pagamento já quitado direto
  // pelo cliente) — não entram nos somatórios de a pagar/a receber.
  contabilizavel?: boolean;
  observacoes?: string;
}

export interface ResumoFinanceiro {
  totalAPagar: number;
  totalAReceber: number;
  totalAtrasado: number;
  saldoPorFonte: { fonte: string; saldo: number }[];
  recebiveisHoje: { total: number; quantidade: number };
  recebiveisAmanha: { total: number; quantidade: number };
}

// ---------- Comissionamento ----------

export type StatusComissao = "pendente" | "recebida" | "cancelada";

export interface Comissao extends Timestamps {
  id: ID;
  viagemId: ID;
  fornecedor?: string;
  valor: number;
  status: StatusComissao;
  dataPrevista?: string;
  dataRecebimento?: string;
  // Origem — só na listagem (GET /comissoes).
  viagem?: { id: ID; destino: string; clienteNome: string };
}

export type ComissaoInput = Omit<Comissao, "id" | "criadoEm" | "atualizadoEm" | "viagem">;

// ---------- Fornecedores ----------

export type TipoFornecedor =
  | "companhia_aerea"
  | "hotel"
  | "operadora"
  | "seguradora"
  | "transfer"
  | "aluguel_carro"
  | "passeios"
  | "cruzeiro"
  | "ingressos"
  | "outro";

export interface FornecedorContato {
  id: ID;
  nome: string;
  funcao?: string;
}

export interface Fornecedor extends Timestamps {
  id: ID;
  nome: string;
  tipo: TipoFornecedor;
  email?: string;
  email2?: string;
  telefone?: string;
  telefone2?: string;
  telefone3?: string;
  site?: string;
  cidade?: string;
  pais?: string;
  descricaoServicos?: string;
  observacoes?: string;
  contatos: FornecedorContato[];
}

export type FornecedorInput = Omit<Fornecedor, "id" | "criadoEm" | "atualizadoEm" | "contatos"> & {
  contatos?: Omit<FornecedorContato, "id">[];
};

// ---------- Carteira digital ----------

export type TipoCarteiraMovimento = "credito" | "debito";

export interface CarteiraMovimento {
  id: ID;
  fornecedorId: ID;
  tipo: TipoCarteiraMovimento;
  valor: number;
  descricao?: string;
  data: string;
  origem: "manual" | "reembolso";
  reembolsoId?: ID;
  criadoEm: string;
}

export interface CarteiraResumo {
  saldo: number;
  movimentos: CarteiraMovimento[];
}

export type CarteiraMovimentoInput = {
  tipo: TipoCarteiraMovimento;
  valor: number;
  descricao?: string;
  data: string;
};

// ---------- Vendas ----------

export type TipoVenda =
  | "viagem"
  | "aereo"
  | "hotel"
  | "transfer"
  | "seguro"
  | "cruzeiro"
  | "passeio"
  | "aluguel_carro"
  | "ingressos"
  | "outro";
export type StatusVenda = "orcamento" | "confirmada" | "cancelada";

export interface NumeroPedidoExtra {
  id: ID;
  numero: string;
  descricao?: string;
}

export interface VendaItem {
  id: ID;
  tipo: TipoVenda;
  fornecedorId?: ID;
  descricao?: string;
  valor: number;
  dataAluguel?: string;
  seguroCompleto?: boolean;
  // Já incluso em outro item (ex.: no pacote) — não soma no valor total.
  foraDoTotal?: boolean;
  comissao?: number;
  // Hotel: nome, check-in/check-out e regime. Passeio/transfer/seguro usam
  // nome e período também.
  nome?: string;
  dataInicio?: string;
  dataFim?: string;
  regimeAlimentacao?: string;
}

export interface Venda extends Timestamps {
  id: ID;
  clienteId: ID;
  viagemId?: ID;
  status: StatusVenda;
  dataVenda: string;
  numeroPedido: string;
  observacoes?: string;
  itens: VendaItem[];
  valorTotal: number;
  numeroPedidoExtras: NumeroPedidoExtra[];
}

// GET /vendas/:id — a venda com cliente, viagem e nome dos fornecedores.
export interface VendaDetalhe extends Omit<Venda, "itens"> {
  itens: (VendaItem & { fornecedorNome?: string })[];
  cliente: Cliente;
  viagem?: Viagem;
}

export type VendaInput = Omit<
  Venda,
  "id" | "criadoEm" | "atualizadoEm" | "numeroPedido" | "numeroPedidoExtras" | "itens" | "valorTotal"
> & {
  numeroPedidoExtras?: Omit<NumeroPedidoExtra, "id">[];
  itens: Omit<VendaItem, "id">[];
};

// ---------- CRM ----------

export type EtapaLead = "orcar" | "enviado" | "aguardando_cliente" | "reuniao" | "fechado" | "perdido";

export interface Lead extends Timestamps {
  id: ID;
  nome: string;
  email?: string;
  telefone?: string;
  origem?: string;
  cidadeOrigem?: string;
  destino?: string;
  dataViagem?: string;
  etapa: EtapaLead;
  clienteId?: ID;
  valorEstimado?: number;
  observacoes?: string;
}

export type LeadInput = Omit<Lead, "id" | "criadoEm" | "atualizadoEm">;

export type TipoInteracaoCrm = "ligacao" | "email" | "whatsapp" | "reuniao" | "nota";

export interface InteracaoCrm extends Timestamps {
  id: ID;
  leadId?: ID;
  clienteId?: ID;
  // Nome do lead ou cliente (só na listagem).
  nome?: string;
  tipo: TipoInteracaoCrm;
  descricao: string;
  data: string;
}

export type InteracaoCrmInput = Omit<InteracaoCrm, "id" | "criadoEm" | "atualizadoEm">;

export interface TarefaCrm extends Timestamps {
  id: ID;
  leadId?: ID;
  clienteId?: ID;
  titulo: string;
  descricao?: string;
  dataVencimento: string;
  concluida: boolean;
}

export type TarefaCrmInput = Omit<TarefaCrm, "id" | "criadoEm" | "atualizadoEm">;

// ---------- Dashboard / Resumo / Alertas ----------

export interface DashboardMetricas {
  totalClientes: number;
  viagensAtivas: number;
  viagensPorStatus: {
    emCotacao: number;
    emAndamento: number;
    finalizadas: number;
  };
  proximosCheckIns: number;
  aniversariantesSemana: number;
  passaportesVencendoEm30Dias: number;
  contasAPagar: number;
  contasAReceber: number;
}

export type TipoAtividade =
  | "viagem_proxima"
  | "pagamento_pendente"
  | "reembolso_aberto"
  | "cliente_novo"
  | "viagem_concluida";

export interface AtividadeFeed {
  id: ID;
  tipo: TipoAtividade;
  titulo: string;
  descricao: string;
  data: string;
  referenciaId?: ID;
  referenciaTipo?: "cliente" | "viagem" | "pagamento" | "reembolso";
}

export type TipoAlerta = "checkin" | "aniversario" | "passaporte" | "termino" | "recebimento";
export type SeveridadeAlerta = "info" | "atencao" | "urgente";

export interface Alerta {
  id: ID;
  tipo: TipoAlerta;
  severidade: SeveridadeAlerta;
  titulo: string;
  descricao: string;
  data: string;
  clienteId?: ID;
  viagemId?: ID;
  lido: boolean;
}

// ---------- Voucher ----------

export interface VoucherResponse {
  url: string;
  geradoEm: string;
}

// ---------- Listagem paginada (padrão da API) ----------

export interface PaginatedResponse<T> {
  dados: T[];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
}

export interface PaginationParams {
  pagina?: number;
  porPagina?: number;
  busca?: string;
  ordenarPor?: string;
  ordem?: "asc" | "desc";
}

// ---------- Agência ----------

export interface Agencia {
  nome?: string;
  cnpj?: string;
  telefone?: string;
  email?: string;
  site?: string;
  endereco?: string;
  logoUrl?: string;
}

export type AgenciaInput = Omit<Agencia, "logoUrl">;
