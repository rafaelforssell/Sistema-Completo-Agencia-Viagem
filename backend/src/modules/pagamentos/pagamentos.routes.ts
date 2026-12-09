import { Router } from "express";
import { z } from "zod";
import type { Cliente, Pagamento, Prisma, Viagem } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../middleware/async-handler";
import { toNumber } from "../../utils/decimal";
import { HttpError } from "../../lib/http-error";

const formaPagamentoEnum = z.enum([
  "cartao_credito",
  "cartao_debito",
  "pix",
  "boleto",
  "transferencia",
  "dinheiro",
]);
const recebimentoEnum = z.enum(["agencia", "operadora", "pendente"]);
type Recebimento = z.infer<typeof recebimentoEnum>;

const FORMA_LABEL: Record<z.infer<typeof formaPagamentoEnum>, string> = {
  cartao_credito: "Cartão de crédito",
  cartao_debito: "Cartão de débito",
  pix: "Pix",
  boleto: "Boleto",
  transferencia: "Transferência",
  dinheiro: "Dinheiro",
};

const RECEBIMENTO_LABEL: Record<Recebimento, string> = {
  agencia: "Recebido pela agência",
  operadora: "Pago direto à operadora",
  pendente: "A receber do cliente",
};

function fonteLabel(forma: z.infer<typeof formaPagamentoEnum>, recebimento: Recebimento): string {
  return `${FORMA_LABEL[forma]} · ${RECEBIMENTO_LABEL[recebimento]}`;
}

const ehCartao = (forma: string) => forma === "cartao_credito" || forma === "cartao_debito";

// Uma "forma" de pagamento (uma linha do formulário).
const formaSchema = z.object({
  formaPagamento: formaPagamentoEnum,
  recebimento: recebimentoEnum,
  cartaoUtilizado: z.string().optional().or(z.literal("")),
  valor: z.number().positive(),
  parcelas: z.number().int().min(1),
});

const pagamentoBaseSchema = formaSchema.extend({
  fornecedor: z.string().min(2),
  dataPagamento: z.string().min(1),
  observacoes: z.string().optional().or(z.literal("")),
});

export const pagamentoSchema = pagamentoBaseSchema;

// Um registro com várias formas (ex.: parte no Pix, parte no cartão):
// cada forma vira um Pagamento.
export const pagamentoLoteSchema = z.object({
  fornecedor: z.string().min(2),
  dataPagamento: z.string().min(1),
  observacoes: z.string().optional().or(z.literal("")),
  formas: z.array(formaSchema).min(1),
});

function toData(input: z.infer<typeof pagamentoSchema>) {
  return {
    fornecedor: input.fornecedor,
    formaPagamento: input.formaPagamento,
    recebimento: input.recebimento,
    cartaoUtilizado: ehCartao(input.formaPagamento) ? input.cartaoUtilizado?.trim() || null : null,
    valor: input.valor,
    parcelas: input.parcelas,
    dataPagamento: new Date(input.dataPagamento),
    observacoes: input.observacoes || null,
  };
}

export function serializePagamento(pagamento: Pagamento) {
  return {
    id: pagamento.id,
    viagemId: pagamento.viagemId,
    fornecedor: pagamento.fornecedor,
    formaPagamento: pagamento.formaPagamento,
    recebimento: pagamento.recebimento,
    cartaoUtilizado: pagamento.cartaoUtilizado ?? undefined,
    valor: toNumber(pagamento.valor),
    parcelas: pagamento.parcelas,
    dataPagamento: pagamento.dataPagamento.toISOString(),
    observacoes: pagamento.observacoes ?? undefined,
    criadoEm: pagamento.criadoEm.toISOString(),
    atualizadoEm: pagamento.atualizadoEm.toISOString(),
  };
}

// Todo pagamento gera uma conta "a receber" vinculada (agenda em Contas e
// no Painel). O status vem de "como recebi":
// - agencia: dinheiro já entrou na agência (Pix, dinheiro, cartão...) —
//   "pago" e entra nos totais.
// - operadora: cliente pagou direto à operadora — "pago", mas fora dos
//   totais (não passou pelo caixa da agência).
// - pendente: ainda falta o cliente pagar — "pendente", entra nos totais.
// O vínculo por pagamentoId (unique + onDelete: Cascade) remove a conta junto
// com o pagamento.
async function sincronizarContaDoPagamento(
  pagamento: Pagamento,
  viagem: Viagem & { cliente: Cliente },
  recebimentoAnterior?: Recebimento
) {
  const parcelasTexto = pagamento.parcelas > 1 ? ` — ${pagamento.parcelas}x` : "";
  const descricao = `Pagamento a ${pagamento.fornecedor} (${viagem.destino})${parcelasTexto}`;
  const pendente = pagamento.recebimento === "pendente";

  const dadosComuns = {
    descricao,
    origemNome: viagem.cliente.nome,
    clienteId: viagem.clienteId,
    valor: pagamento.valor,
    vencimento: pagamento.dataPagamento,
    fonte: fonteLabel(pagamento.formaPagamento, pagamento.recebimento),
    contabilizavel: pagamento.recebimento !== "operadora",
  };

  // "pendente" só reseta o status quando o admin acabou de mudar para
  // pendente — se ele já deu baixa manual na conta, não desfazemos.
  const update: Prisma.ContaFinanceiraUpdateInput = !pendente
    ? { ...dadosComuns, status: "pago" }
    : recebimentoAnterior && recebimentoAnterior !== "pendente"
      ? { ...dadosComuns, status: "pendente" }
      : dadosComuns;

  await prisma.contaFinanceira.upsert({
    where: { pagamentoId: pagamento.id },
    create: {
      natureza: "a_receber",
      origem: "cliente",
      viagemId: viagem.id,
      pagamentoId: pagamento.id,
      status: pendente ? "pendente" : "pago",
      ...dadosComuns,
    },
    update,
  });
}

export const pagamentosRouter = Router();

pagamentosRouter.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const input = pagamentoBaseSchema.partial().parse(req.body);
    const anterior = await prisma.pagamento.findUnique({ where: { id: req.params.id } });
    if (!anterior) throw HttpError.notFound("Pagamento não encontrado.");

    const data: Prisma.PagamentoUpdateInput = {};
    if (input.fornecedor !== undefined) data.fornecedor = input.fornecedor;
    if (input.formaPagamento !== undefined) data.formaPagamento = input.formaPagamento;
    if (input.recebimento !== undefined) data.recebimento = input.recebimento;
    if (input.cartaoUtilizado !== undefined || input.formaPagamento !== undefined) {
      const forma = input.formaPagamento ?? anterior.formaPagamento;
      const cartao = input.cartaoUtilizado !== undefined ? input.cartaoUtilizado : anterior.cartaoUtilizado;
      data.cartaoUtilizado = ehCartao(forma) ? cartao?.trim() || null : null;
    }
    if (input.valor !== undefined) data.valor = input.valor;
    if (input.parcelas !== undefined) data.parcelas = input.parcelas;
    if (input.dataPagamento !== undefined) data.dataPagamento = new Date(input.dataPagamento);
    if (input.observacoes !== undefined) data.observacoes = input.observacoes || null;

    const pagamento = await prisma.pagamento.update({
      where: { id: req.params.id },
      data,
      include: { viagem: { include: { cliente: true } } },
    });
    await sincronizarContaDoPagamento(pagamento, pagamento.viagem, anterior.recebimento);
    res.json(serializePagamento(pagamento));
  })
);

pagamentosRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.pagamento.delete({ where: { id: req.params.id } });
    res.status(204).send();
  })
);

export { toData as pagamentoToData, sincronizarContaDoPagamento };
