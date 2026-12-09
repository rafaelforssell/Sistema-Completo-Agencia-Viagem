import { formatCurrency, formatDate } from "@/lib/format";
import type { VendaItem } from "@/types/entities";

// Linha de detalhe de um item vendido: nome, período, regime e comissão.
// Ex.: "Hotel Avenida Palace · 10/01/2027 → 15/01/2027 · Café da manhã".
export function detalheItemVenda(item: Partial<VendaItem>, { comComissao = false } = {}) {
  const periodo =
    item.dataInicio && item.dataFim
      ? `${formatDate(item.dataInicio)} → ${formatDate(item.dataFim)}`
      : item.dataInicio
        ? formatDate(item.dataInicio)
        : undefined;
  return [
    item.nome,
    periodo,
    item.regimeAlimentacao,
    comComissao && item.comissao ? `comissão ${formatCurrency(item.comissao)}` : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
}
