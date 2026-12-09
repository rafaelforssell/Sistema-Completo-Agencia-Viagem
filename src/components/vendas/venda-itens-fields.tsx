"use client";

import { useMemo } from "react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CurrencyInput } from "@/components/ui/currency-input";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { FornecedorCombobox } from "@/components/fornecedores/fornecedor-combobox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { REGIME_ALIMENTACAO_OPTIONS, TIPO_VENDA_OPTIONS } from "@/lib/constants";
import type { TipoVenda } from "@/types/entities";
import { formatCurrency } from "@/lib/format";
import type { VendaItemFormValues } from "@/lib/schemas/venda";

// Parte do formulário que descreve o que foi vendido: itens (com fornecedor
// próprio cada) e números de referência extras. Usada tanto no formulário
// de Venda quanto no de Viagem (que já cria a venda junto). Quem usa passa
// o próprio `form` convertido para este formato — os dois formulários têm
// `itens` e `numeroPedidoExtras` na raiz.
export interface VendaItensShape {
  itens: VendaItemFormValues[];
  numeroPedidoExtras?: { numero: string; descricao?: string }[];
}

// Soma só os itens que entram no total — os marcados "fora do total" (ex.:
// hotel já incluso no pacote) ficam de fora.
export function somarItens(itens: Pick<VendaItemFormValues, "valor" | "foraDoTotal">[] | undefined) {
  return (itens ?? []).reduce((soma, item) => (item?.foraDoTotal ? soma : soma + (Number(item?.valor) || 0)), 0);
}

export function somarComissoes(itens: Pick<VendaItemFormValues, "comissao">[] | undefined) {
  return (itens ?? []).reduce((soma, item) => soma + (Number(item?.comissao) || 0), 0);
}

// Tipos que têm nome próprio e período (check-in/out, vigência, data do passeio).
const COM_PERIODO: Partial<Record<TipoVenda, { nome: string; inicio: string; fim: string; placeholder: string }>> = {
  hotel: { nome: "Nome do hotel", inicio: "Check-in", fim: "Check-out", placeholder: "Ex.: Hotel Avenida Palace" },
  passeio: { nome: "Passeio", inicio: "Data", fim: "Até (opcional)", placeholder: "Ex.: City tour Lisboa" },
  transfer: { nome: "Transfer", inicio: "Data", fim: "Volta (opcional)", placeholder: "Ex.: Aeroporto → hotel" },
  seguro: { nome: "Seguro / plano", inicio: "Início da vigência", fim: "Fim da vigência", placeholder: "Ex.: Assist Card 60" },
};

export function VendaItensFields({
  form,
  titulo = "O que o cliente fechou?",
}: {
  form: UseFormReturn<VendaItensShape>;
  titulo?: string;
}) {
  const itensArray = useFieldArray({ control: form.control, name: "itens" });

  const itensValues = form.watch("itens");
  const valorTotal = useMemo(() => somarItens(itensValues), [itensValues]);
  const tiposPresentes = new Set((itensValues ?? []).map((item) => item?.tipo));

  return (
    <div className="space-y-3 rounded-lg border border-border p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">{titulo}</p>
        <p className="font-display text-lg font-semibold">{formatCurrency(valorTotal)}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {TIPO_VENDA_OPTIONS.map((option) => (
          <Button
            key={option.value}
            type="button"
            size="sm"
            variant={tiposPresentes.has(option.value) ? "default" : "outline"}
            onClick={() =>
              itensArray.append({
                tipo: option.value,
                fornecedorId: "",
                descricao: "",
                valor: 0,
                dataAluguel: "",
                seguroCompleto: false,
                foraDoTotal: false,
                comissao: 0,
                nome: "",
                dataInicio: "",
                dataFim: "",
                regimeAlimentacao: "",
              })
            }
          >
            {option.label}
          </Button>
        ))}
      </div>

      {form.formState.errors.itens?.message && (
        <p className="text-sm text-destructive">{form.formState.errors.itens.message}</p>
      )}

      <div className="space-y-3">
        {itensArray.fields.map((item, index) => {
          const tipoItem = form.watch(`itens.${index}.tipo`);
          const periodo = COM_PERIODO[tipoItem];
          return (
            <div key={item.id} className="space-y-3 rounded-lg border border-border p-3">
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm font-medium">
                  {TIPO_VENDA_OPTIONS.find((o) => o.value === tipoItem)?.label}
                </span>
                <div className="flex items-center gap-3">
                <FormField
                  control={form.control}
                  name={`itens.${index}.foraDoTotal`}
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center gap-2 space-y-0">
                      <FormControl>
                        <Checkbox checked={field.value ?? false} onCheckedChange={(v) => field.onChange(v === true)} />
                      </FormControl>
                      <FormLabel className="text-xs font-normal text-muted-foreground">
                        Não somar ao total (já incluso)
                      </FormLabel>
                    </FormItem>
                  )}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0 text-destructive hover:text-destructive"
                  onClick={() => itensArray.remove(index)}
                  aria-label="Remover item"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                </div>
              </div>

              {/* Fornecedor, valor e descrição na mesma linha em telas grandes,
                  pra lista de itens não crescer tanto. */}
              {periodo && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <FormField
                    control={form.control}
                    name={`itens.${index}.nome`}
                    render={({ field }) => (
                      <FormItem className="sm:col-span-2">
                        <FormLabel className="text-xs">{periodo.nome}</FormLabel>
                        <FormControl>
                          <Input placeholder={periodo.placeholder} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`itens.${index}.dataInicio`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs">{periodo.inicio}</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`itens.${index}.dataFim`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs">{periodo.fim}</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {tipoItem === "hotel" && (
                    <FormField
                      control={form.control}
                      name={`itens.${index}.regimeAlimentacao`}
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel className="text-xs">Regime de alimentação</FormLabel>
                          <Select value={field.value || undefined} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Selecione..." />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {REGIME_ALIMENTACAO_OPTIONS.map((regime) => (
                                <SelectItem key={regime} value={regime}>
                                  {regime}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.7fr)_minmax(0,0.7fr)_minmax(0,1.6fr)]">
                <FormField
                  control={form.control}
                  name={`itens.${index}.fornecedorId`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Fornecedor</FormLabel>
                      <FormControl>
                        <FornecedorCombobox value={field.value} onChange={(id) => field.onChange(id)} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`itens.${index}.valor`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Valor</FormLabel>
                      <FormControl>
                        <CurrencyInput {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`itens.${index}.comissao`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Comissão</FormLabel>
                      <FormControl>
                        <CurrencyInput {...field} value={field.value ?? 0} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`itens.${index}.descricao`}
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2 lg:col-span-1">
                      <FormLabel className="text-xs">{periodo ? "Observação" : "Descrição"}</FormLabel>
                      <FormControl>
                        <Input placeholder={periodo ? "Ex.: quarto duplo vista mar" : "Detalhes desse item..."} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {tipoItem === "aluguel_carro" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name={`itens.${index}.dataAluguel`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs">Data do aluguel</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`itens.${index}.seguroCompleto`}
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center gap-2 pt-5">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <FormLabel className="text-xs font-normal">Seguro completo</FormLabel>
                      </FormItem>
                    )}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function NumerosPedidoExtrasFields({ form }: { form: UseFormReturn<VendaItensShape> }) {
  const extrasArray = useFieldArray({ control: form.control, name: "numeroPedidoExtras" });

  return (
    <div className="space-y-3 rounded-lg border border-border p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">Números de referência extras</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => extrasArray.append({ numero: "", descricao: "" })}
        >
          <Plus className="h-4 w-4" />
          Adicionar número
        </Button>
      </div>
      {extrasArray.fields.length === 0 ? (
        <p className="text-xs text-muted-foreground">Ex.: localizador da cia aérea, confirmação do hotel.</p>
      ) : (
        extrasArray.fields.map((item, index) => (
          <div key={item.id} className="flex items-end gap-2">
            <FormField
              control={form.control}
              name={`numeroPedidoExtras.${index}.numero`}
              render={({ field }) => (
                <FormItem className="flex-1">
                  <FormLabel className="text-xs">Número</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex.: ABC123" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={`numeroPedidoExtras.${index}.descricao`}
              render={({ field }) => (
                <FormItem className="flex-1">
                  <FormLabel className="text-xs">Descrição</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex.: Localizador da cia aérea" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="mb-0.5 shrink-0 text-destructive hover:text-destructive"
              onClick={() => extrasArray.remove(index)}
              aria-label="Remover número"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))
      )}
    </div>
  );
}
