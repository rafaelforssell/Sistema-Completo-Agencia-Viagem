"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm, useWatch, type Control } from "react-hook-form";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FORMA_PAGAMENTO_OPTIONS, RECEBIMENTO_OPTIONS, ehCartao } from "@/lib/constants";
import { formatCurrency } from "@/lib/format";
import {
  pagamentoSchema,
  type FormaPagamentoValues,
  type PagamentoFormValues,
} from "@/lib/schemas/pagamento";
import type { Pagamento } from "@/types/entities";

interface PagamentoFormProps {
  pagamento?: Pagamento;
  onSubmit: (values: PagamentoFormValues) => void;
  isSubmitting?: boolean;
  onCancel: () => void;
}

const formaVazia: FormaPagamentoValues = {
  formaPagamento: "pix",
  recebimento: "agencia",
  cartaoUtilizado: "",
  valor: 0,
  parcelas: 1,
};

export function PagamentoForm({ pagamento, onSubmit, isSubmitting, onCancel }: PagamentoFormProps) {
  const editando = Boolean(pagamento);
  const form = useForm<PagamentoFormValues>({
    resolver: zodResolver(pagamentoSchema),
    defaultValues: {
      fornecedor: pagamento?.fornecedor ?? "",
      dataPagamento: pagamento?.dataPagamento?.slice(0, 10) ?? "",
      observacoes: pagamento?.observacoes ?? "",
      formas: [
        pagamento
          ? {
              formaPagamento: pagamento.formaPagamento,
              recebimento: pagamento.recebimento,
              cartaoUtilizado: pagamento.cartaoUtilizado ?? "",
              valor: pagamento.valor,
              parcelas: pagamento.parcelas,
            }
          : formaVazia,
      ],
    },
  });

  const formas = useFieldArray({ control: form.control, name: "formas" });
  const valores = useWatch({ control: form.control, name: "formas" });
  const total = (valores ?? []).reduce((acc, f) => acc + (Number(f?.valor) || 0), 0);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="fornecedor"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Fornecedor</FormLabel>
                <FormControl>
                  <Input placeholder="Nome do fornecedor" autoFocus {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="dataPagamento"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Data do pagamento</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium">
            {editando ? "Forma de pagamento" : "Formas de pagamento"}
          </p>
          {formas.fields.map((campo, index) => (
            <FormaPagamentoLinha
              key={campo.id}
              control={form.control}
              index={index}
              onRemover={formas.fields.length > 1 ? () => formas.remove(index) : undefined}
            />
          ))}
          {!editando && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => formas.append(formaVazia)}>
                <Plus className="h-4 w-4" />
                Adicionar forma de pagamento
              </Button>
              {formas.fields.length > 1 && (
                <p className="text-sm text-muted-foreground">
                  Total: <span className="font-medium text-foreground">{formatCurrency(total)}</span>
                </p>
              )}
            </div>
          )}
        </div>

        <FormField
          control={form.control}
          name="observacoes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Observações</FormLabel>
              <FormControl>
                <Textarea rows={2} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {editando ? "Salvar" : "Registrar pagamento"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

function FormaPagamentoLinha({
  control,
  index,
  onRemover,
}: {
  control: Control<PagamentoFormValues>;
  index: number;
  onRemover?: () => void;
}) {
  const formaPagamento = useWatch({ control, name: `formas.${index}.formaPagamento` });

  return (
    <div className="relative grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
      {onRemover && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute right-1 top-1 h-7 w-7 text-destructive hover:text-destructive"
          onClick={onRemover}
          aria-label="Remover forma de pagamento"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
      <FormField
        control={control}
        name={`formas.${index}.formaPagamento`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>Forma de pagamento</FormLabel>
            <Select value={field.value} onValueChange={field.onChange}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {FORMA_PAGAMENTO_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name={`formas.${index}.recebimento`}
        render={({ field }) => (
          <FormItem className={onRemover ? "sm:pr-8" : undefined}>
            <FormLabel>Como recebi?</FormLabel>
            <Select value={field.value} onValueChange={field.onChange}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {RECEBIMENTO_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      {ehCartao(formaPagamento) && (
        <FormField
          control={control}
          name={`formas.${index}.cartaoUtilizado`}
          render={({ field }) => (
            <FormItem className="sm:col-span-2">
              <FormLabel>Cartão utilizado</FormLabel>
              <FormControl>
                <Input placeholder="Ex.: Visa final 1234 do cliente" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
      <FormField
        control={control}
        name={`formas.${index}.valor`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>Valor</FormLabel>
            <FormControl>
              <CurrencyInput {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name={`formas.${index}.parcelas`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>Parcelas</FormLabel>
            <FormControl>
              <Input type="number" min="1" step="1" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
