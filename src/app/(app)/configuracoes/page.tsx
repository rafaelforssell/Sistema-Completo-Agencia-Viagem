"use client";

import { useEffect, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAgencia, useEnviarLogo, useRemoverLogo, useSalvarAgencia } from "@/hooks/use-agencia";

const agenciaSchema = z.object({
  nome: z.string().optional(),
  cnpj: z.string().optional(),
  telefone: z.string().optional(),
  email: z.string().email("E-mail inválido.").optional().or(z.literal("")),
  site: z.string().optional(),
  endereco: z.string().optional(),
});

type AgenciaFormValues = z.infer<typeof agenciaSchema>;

const CAMPOS: { name: keyof AgenciaFormValues; label: string; placeholder?: string; inteiro?: boolean }[] = [
  { name: "nome", label: "Nome da agência" },
  { name: "cnpj", label: "CNPJ", placeholder: "00.000.000/0001-00" },
  { name: "telefone", label: "Telefone", placeholder: "(11) 99999-9999" },
  { name: "email", label: "E-mail", placeholder: "contato@agencia.com.br" },
  { name: "site", label: "Site", placeholder: "www.agencia.com.br" },
  { name: "endereco", label: "Endereço", inteiro: true },
];

export default function ConfiguracoesPage() {
  const { data: agencia, isLoading } = useAgencia();
  const salvar = useSalvarAgencia();
  const enviarLogo = useEnviarLogo();
  const removerLogo = useRemoverLogo();
  const inputArquivo = useRef<HTMLInputElement>(null);

  const form = useForm<AgenciaFormValues>({
    resolver: zodResolver(agenciaSchema),
    defaultValues: { nome: "", cnpj: "", telefone: "", email: "", site: "", endereco: "" },
  });

  useEffect(() => {
    if (!agencia) return;
    form.reset({
      nome: agencia.nome ?? "",
      cnpj: agencia.cnpj ?? "",
      telefone: agencia.telefone ?? "",
      email: agencia.email ?? "",
      site: agencia.site ?? "",
      endereco: agencia.endereco ?? "",
    });
  }, [agencia, form]);

  return (
    <div className="space-y-6">
      <PageHeader title="Configurações" description="Dados da agência que aparecem no voucher." />

      <Card>
        <CardHeader>
          <CardTitle>Logo</CardTitle>
          <CardDescription>PNG ou JPG. Vai no cabeçalho do voucher; fundo transparente fica melhor.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-4">
          {/* Prévia sobre a cor do cabeçalho do voucher */}
          <div className="flex h-20 w-48 items-center justify-center rounded-lg bg-gradient-to-r from-[#134e4a] to-[#0f766e] p-3">
            {isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : agencia?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={agencia.logoUrl} alt="Logo da agência" className="max-h-full max-w-full object-contain" />
            ) : (
              <ImageIcon className="h-8 w-8 text-white/60" />
            )}
          </div>
          <input
            ref={inputArquivo}
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={(e) => {
              const arquivo = e.target.files?.[0];
              if (arquivo) enviarLogo.mutate(arquivo);
              e.target.value = "";
            }}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => inputArquivo.current?.click()}
              disabled={enviarLogo.isPending}
            >
              {enviarLogo.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {agencia?.logoUrl ? "Trocar logo" : "Enviar logo"}
            </Button>
            {agencia?.logoUrl && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => removerLogo.mutate()}
                disabled={removerLogo.isPending}
              >
                <Trash2 className="h-4 w-4" />
                Remover
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Dados da agência</CardTitle>
          <CardDescription>Vão no rodapé do voucher.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((values) => salvar.mutate(values))} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {CAMPOS.map((campo) => (
                  <FormField
                    key={campo.name}
                    control={form.control}
                    name={campo.name}
                    render={({ field }) => (
                      <FormItem className={campo.inteiro ? "sm:col-span-2" : undefined}>
                        <FormLabel>{campo.label}</FormLabel>
                        <FormControl>
                          <Input placeholder={campo.placeholder} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={salvar.isPending || isLoading}>
                  {salvar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Salvar
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
