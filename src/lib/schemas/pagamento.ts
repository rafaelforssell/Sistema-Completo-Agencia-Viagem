import { z } from "zod";

export const formaPagamentoSchema = z.object({
  formaPagamento: z.enum([
    "cartao_credito",
    "cartao_debito",
    "pix",
    "boleto",
    "transferencia",
    "dinheiro",
  ]),
  recebimento: z.enum(["agencia", "operadora", "pendente"]),
  cartaoUtilizado: z.string().optional().or(z.literal("")),
  valor: z.coerce.number().positive("Informe um valor válido."),
  parcelas: z.coerce.number().int().min(1, "Mínimo de 1 parcela."),
});

// Um registro de pagamento pode ter várias formas (ex.: parte no Pix, parte
// no cartão). Na edição o formulário trabalha com uma forma só.
export const pagamentoSchema = z.object({
  fornecedor: z.string().min(2, "Informe o fornecedor."),
  dataPagamento: z.string().min(1, "Informe a data do pagamento."),
  observacoes: z.string().optional().or(z.literal("")),
  formas: z.array(formaPagamentoSchema).min(1, "Adicione ao menos uma forma de pagamento."),
});

export type PagamentoFormValues = z.infer<typeof pagamentoSchema>;
export type FormaPagamentoValues = z.infer<typeof formaPagamentoSchema>;
