"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type UseFormReturn } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ClienteCombobox } from "@/components/clientes/cliente-combobox";
import { ETAPA_LEAD_OPTIONS } from "@/lib/constants";
import { leadSchema, type LeadFormValues } from "@/lib/schemas/crm";
import type { Lead } from "@/types/entities";

interface LeadFormProps {
  lead?: Lead;
  onSubmit: (values: LeadFormValues) => void;
  isSubmitting?: boolean;
  onCancel: () => void;
}

export function LeadForm({ lead, onSubmit, isSubmitting, onCancel }: LeadFormProps) {
  const form = useForm<LeadFormValues>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      nome: lead?.nome ?? "",
      email: lead?.email ?? "",
      telefone: lead?.telefone ?? "",
      origem: lead?.origem ?? "",
      cidadeOrigem: lead?.cidadeOrigem ?? "",
      destino: lead?.destino ?? "",
      dataViagem: lead?.dataViagem ?? "",
      etapa: lead?.etapa ?? "orcar",
      clienteId: lead?.clienteId ?? "",
      valorEstimado: lead?.valorEstimado ?? 0,
      observacoes: lead?.observacoes ?? "",
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="nome"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nome</FormLabel>
              <FormControl>
                <Input placeholder="Nome do lead" autoFocus {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto form={form} name="cidadeOrigem" label="Cidade de origem" placeholder="São Paulo" />
          <CampoTexto form={form} name="destino" label="Destino pretendido" placeholder="Lisboa" />
          <CampoTexto form={form} name="dataViagem" label="Data da viagem" type="date" />
          <CampoTexto form={form} name="telefone" label="Telefone" placeholder="(11) 99999-9999" />
          <CampoTexto form={form} name="email" label="E-mail" type="email" />
          <FormField
            control={form.control}
            name="valorEstimado"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Valor estimado</FormLabel>
                <FormControl>
                  <CurrencyInput {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="observacoes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Observações</FormLabel>
              <FormControl>
                <Textarea rows={3} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto form={form} name="origem" label="Canal" placeholder="Indicação, Instagram..." />
          <FormField
            control={form.control}
            name="etapa"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Etapa</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {ETAPA_LEAD_OPTIONS.map((option) => (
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
        </div>

        <FormField
          control={form.control}
          name="clienteId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Cliente vinculado (opcional)</FormLabel>
              <FormControl>
                <ClienteCombobox value={field.value} onChange={(id) => field.onChange(id)} />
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
            {lead ? "Salvar" : "Cadastrar lead"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

function CampoTexto({
  form,
  name,
  label,
  placeholder,
  type,
}: {
  form: UseFormReturn<LeadFormValues>;
  name: "cidadeOrigem" | "destino" | "dataViagem" | "telefone" | "email" | "origem";
  label: string;
  placeholder?: string;
  type?: string;
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input type={type} placeholder={placeholder} {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
