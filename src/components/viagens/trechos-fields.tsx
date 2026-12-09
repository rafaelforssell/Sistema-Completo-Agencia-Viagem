"use client";

import { Fragment, useState } from "react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";
import { ChevronDown, Loader2, Plane, PlaneLanding, PlaneTakeoff, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { ConexaoInfo } from "@/components/viagens/conexao-info";
import { useBuscarVoo } from "@/hooks/use-integracoes";
import { BAGAGEM_TIPOS, type CampoBagagem } from "@/lib/constants";
import type { TrechoFormValues, ViagemFormValues } from "@/lib/schemas/viagem";
import { cn } from "@/lib/utils";
import { TIPO_VIAGEM_OPTIONS, rotaDoGrupo, segmentoDe, sentidoDoSegmento, tituloDoSegmento } from "@/lib/itinerario";
import type { TipoViagem } from "@/types/entities";

const TRECHO_VAZIO = {
  numeroVoo: "",
  companhia: "",
  origemIata: "",
  origemAeroporto: "",
  destinoIata: "",
  destinoAeroporto: "",
  partidaPrevista: "",
  chegadaPrevista: "",
  terminalPartida: "",
  terminalChegada: "",
  aeronave: "",
  classe: "",
  bagagem: "",
  localizador: "",
  bagMochila: 0,
  bagMao: 0,
  bagDespachada: 0,
  bagExtra: 0,
};

type CampoTrecho = `trechos.${number}.${Exclude<keyof TrechoFormValues, "sentido" | "segmento" | CampoBagagem>}`;

// Itinerário da viagem em grupos: Ida/Volta ou, no multidestino, Trecho 1,
// 2, 3... Cada voo é um trecho; uma conexão (voo intermediário) é o voo
// seguinte no mesmo grupo, saindo de onde o anterior chegou. A busca por nº
// do voo preenche o trecho; tudo continua editável.
export function TrechosFields({ form }: { form: UseFormReturn<ViagemFormValues> }) {
  const trechos = useFieldArray({ control: form.control, name: "trechos" });
  const valores = form.watch("trechos") ?? [];
  const tipoViagem = form.watch("tipoViagem") ?? "ida_volta";
  const buscarVoo = useBuscarVoo();
  const [buscandoIndex, setBuscandoIndex] = useState<number | null>(null);
  const [detalhesAbertos, setDetalhesAbertos] = useState<Set<string>>(new Set());

  // Índices (no array do formulário) dos voos de cada segmento, em ordem.
  const indices = (segmento: number) =>
    trechos.fields.map((_, i) => i).filter((i) => valores[i] && segmentoDe(valores[i]) === segmento);

  const maiorSegmento = Math.max(1, ...valores.map((t) => (t ? segmentoDe(t) : 1)));
  const segmentosVisiveis =
    tipoViagem === "ida"
      ? [1]
      : tipoViagem === "ida_volta"
        ? [1, 2]
        : Array.from({ length: maiorSegmento }, (_, i) => i + 1);

  function mudarTipo(novo: TipoViagem) {
    if (novo === "ida" && maiorSegmento > 1) {
      toast.error("Remova os voos de volta antes de mudar para só ida.");
      return;
    }
    if (novo === "ida_volta" && maiorSegmento > 2) {
      toast.error("Remova os trechos a partir do 3º antes de mudar para ida e volta.");
      return;
    }
    form.setValue("tipoViagem", novo, { shouldDirty: true });
  }

  function adicionar(segmento: number) {
    const doSegmento = indices(segmento);
    const ultimo = doSegmento.at(-1);
    // Os voos ficam ordenados por segmento; o novo entra no fim do seu.
    const antes = trechos.fields.map((_, i) => i).filter((i) => valores[i] && segmentoDe(valores[i]) <= segmento);
    const posicao = antes.length > 0 ? antes[antes.length - 1] + 1 : 0;
    // Conexão: sai de onde o voo anterior chegou. No multidestino, o 1º voo
    // de um trecho novo sai de onde o trecho anterior terminou.
    const anteriorIndex =
      ultimo ?? (tipoViagem === "multidestino" && segmento > 1 ? indices(segmento - 1).at(-1) : undefined);
    const anterior = anteriorIndex !== undefined ? valores[anteriorIndex] : undefined;
    trechos.insert(posicao, {
      sentido: sentidoDoSegmento(segmento),
      segmento,
      ...TRECHO_VAZIO,
      origemIata: anterior?.destinoIata ?? "",
      origemAeroporto: anterior?.destinoAeroporto ?? "",
      companhia: anterior?.companhia ?? "",
      // Cada trecho pode ter o próprio localizador; começa com o do voo
      // anterior ou, no primeiro, com o da viagem.
      localizador: anterior?.localizador || form.getValues("localizador") || "",
    });
  }

  function alternarDetalhes(id: string) {
    setDetalhesAbertos((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

  function buscar(index: number) {
    const numero = form.getValues(`trechos.${index}.numeroVoo`)?.trim();
    if (!numero) return;
    // A busca é por número + data de partida: usa a data já preenchida no
    // trecho ou, se ainda não tem, a chegada do voo anterior / a data de
    // ida/volta da viagem.
    const trecho = form.getValues(`trechos.${index}`);
    const anterior = index > 0 ? form.getValues(`trechos.${index - 1}`) : undefined;
    const data =
      trecho.partidaPrevista?.slice(0, 10) ||
      (segmentoDe(trecho) > 1 && tipoViagem === "multidestino" ? anterior?.chegadaPrevista?.slice(0, 10) : "") ||
      (trecho.sentido === "ida" ? form.getValues("dataIda") : form.getValues("dataVolta"));
    if (!data) {
      toast.error("Informe a data da viagem (ou a partida do voo) antes de buscar.");
      return;
    }
    setBuscandoIndex(index);
    buscarVoo.mutate(
      { numero, data },
      {
        onSuccess: (dados) => {
          const opcoes = { shouldDirty: true };
          form.setValue(`trechos.${index}.numeroVoo`, dados.voo.iata, opcoes);
          form.setValue(`trechos.${index}.companhia`, dados.companhia.nome, opcoes);
          form.setValue(`trechos.${index}.origemIata`, dados.partida.iata, opcoes);
          form.setValue(`trechos.${index}.origemAeroporto`, dados.partida.aeroporto, opcoes);
          form.setValue(`trechos.${index}.destinoIata`, dados.chegada.iata, opcoes);
          form.setValue(`trechos.${index}.destinoAeroporto`, dados.chegada.aeroporto, opcoes);
          form.setValue(`trechos.${index}.partidaPrevista`, dados.partida.horarioPrevisto ?? "", opcoes);
          form.setValue(`trechos.${index}.chegadaPrevista`, dados.chegada.horarioPrevisto ?? "", opcoes);
          form.setValue(`trechos.${index}.terminalPartida`, dados.partida.terminal ?? "", opcoes);
          form.setValue(`trechos.${index}.terminalChegada`, dados.chegada.terminal ?? "", opcoes);
          form.setValue(`trechos.${index}.aeronave`, dados.aeronave?.modelo ?? "", opcoes);
          toast.success(
            `${dados.voo.numero}: ${dados.partida.iata} → ${dados.chegada.iata}` +
              (dados.voo.codeshare ? " (codeshare — operado por outra cia)" : ""),
          );
        },
        onSettled: () => setBuscandoIndex(null),
      },
    );
  }

  function grupo(segmento: number) {
    const doSegmento = indices(segmento);
    const multidestino = tipoViagem === "multidestino";
    const Icone = segmento === 1 ? PlaneTakeoff : multidestino ? Plane : PlaneLanding;
    const titulo = tituloDoSegmento(segmento, tipoViagem);
    const conexoes = Math.max(doSegmento.length - 1, 0);
    const rota = rotaDoGrupo(doSegmento.map((i) => valores[i]));
    const nomeAdicionar = multidestino ? `no trecho ${segmento}` : segmento === 1 ? "na ida" : "na volta";

    return (
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Icone className="h-4 w-4" />
          {titulo}
          {multidestino && rota && <span className="font-normal">· {rota}</span>}
          {doSegmento.length > 0 &&
            ` · ${conexoes === 0 ? "sem conexão" : `${conexoes} ${conexoes === 1 ? "conexão" : "conexões"}`}`}
        </p>

        {doSegmento.map((index, posicao) => {
          const id = trechos.fields[index].id;
          const aberto = detalhesAbertos.has(id);
          const buscando = buscarVoo.isPending && buscandoIndex === index;
          const anterior = posicao > 0 ? valores[doSegmento[posicao - 1]] : undefined;
          return (
            <Fragment key={id}>
              {anterior && <ConexaoInfo anterior={anterior} proximo={valores[index] ?? {}} />}
              <div className="space-y-2 rounded-lg border border-border p-3">
                <div className="flex items-end gap-2">
                  <Campo
                    form={form}
                    name={`trechos.${index}.numeroVoo`}
                    label="Nº do voo"
                    placeholder="LA3400"
                    onEnter={() => buscar(index)}
                  />
                  <Campo
                    form={form}
                    name={`trechos.${index}.localizador`}
                    label="Localizador"
                    placeholder="ABC123"
                    className="uppercase"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => buscar(index)}
                    disabled={buscarVoo.isPending}
                    aria-label="Buscar voo"
                  >
                    {buscando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => alternarDetalhes(id)}
                    aria-expanded={aberto}
                  >
                    Mais detalhes
                    <ChevronDown className={cn("h-4 w-4 transition-transform", aberto && "rotate-180")} />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="shrink-0 text-destructive hover:text-destructive"
                    onClick={() => trechos.remove(index)}
                    aria-label="Remover voo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-end gap-2">
                    <Campo form={form} name={`trechos.${index}.origemIata`} label="Partida" placeholder="GRU" />
                    <Campo
                      form={form}
                      name={`trechos.${index}.partidaPrevista`}
                      type="datetime-local"
                      ariaLabel="Horário de partida"
                    />
                  </div>
                  <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-end gap-2">
                    <Campo form={form} name={`trechos.${index}.destinoIata`} label="Chegada" placeholder="LIS" />
                    <Campo
                      form={form}
                      name={`trechos.${index}.chegadaPrevista`}
                      type="datetime-local"
                      ariaLabel="Horário de chegada"
                    />
                  </div>
                </div>

                <BagagensTrecho form={form} index={index} />

                {aberto && (
                  <div className="grid gap-2 border-t border-border pt-2 sm:grid-cols-2 lg:grid-cols-4">
                    <Campo form={form} name={`trechos.${index}.companhia`} label="Companhia" />
                    <Campo form={form} name={`trechos.${index}.origemAeroporto`} label="Aeroporto de partida" />
                    <Campo form={form} name={`trechos.${index}.destinoAeroporto`} label="Aeroporto de chegada" />
                    <Campo form={form} name={`trechos.${index}.aeronave`} label="Aeronave" />
                    <Campo form={form} name={`trechos.${index}.terminalPartida`} label="Terminal de partida" />
                    <Campo form={form} name={`trechos.${index}.terminalChegada`} label="Terminal de chegada" />
                    <Campo form={form} name={`trechos.${index}.classe`} label="Classe" placeholder="Econômica" />
                    <Campo form={form} name={`trechos.${index}.bagagem`} label="Obs. bagagem" placeholder="23kg cada" />
                  </div>
                )}
              </div>
            </Fragment>
          );
        })}

        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn(doSegmento.length > 0 && "border-primary/40 text-primary hover:text-primary")}
          onClick={() => adicionar(segmento)}
        >
          <Plus className="h-4 w-4" />
          {doSegmento.length > 0
            ? `Adicionar conexão ${nomeAdicionar}`
            : multidestino
              ? `Adicionar voo do trecho ${segmento}`
              : `Adicionar voo de ${segmento === 1 ? "ida" : "volta"}`}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Voos</p>
          <p className="text-xs text-muted-foreground">
            Para uma conexão, adicione o próximo voo — ele já sai do aeroporto onde o anterior chega. As datas de ida e
            volta são preenchidas a partir daqui.
          </p>
        </div>
        <div className="flex rounded-md border border-border p-0.5" role="radiogroup" aria-label="Tipo de viagem">
          {TIPO_VIAGEM_OPTIONS.map((opcao) => (
            <Button
              key={opcao.value}
              type="button"
              size="sm"
              role="radio"
              aria-checked={tipoViagem === opcao.value}
              variant={tipoViagem === opcao.value ? "default" : "ghost"}
              className="h-7"
              onClick={() => mudarTipo(opcao.value)}
            >
              {opcao.label}
            </Button>
          ))}
        </div>
      </div>
      {segmentosVisiveis.map((segmento, i) => (
        <div key={segmento} className={cn(i > 0 && "border-t border-border pt-4")}>
          {grupo(segmento)}
        </div>
      ))}
      {tipoViagem === "multidestino" && (
        <div className="border-t border-border pt-4">
          <Button type="button" variant="outline" size="sm" onClick={() => adicionar(maiorSegmento + 1)}>
            <Plus className="h-4 w-4" />
            Adicionar trecho (multidestino)
          </Button>
        </div>
      )}
    </div>
  );
}

function BagagensTrecho({ form, index }: { form: UseFormReturn<ViagemFormValues>; index: number }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2">
      {BAGAGEM_TIPOS.map((tipo) => (
        <FormField
          key={tipo.campo}
          control={form.control}
          name={`trechos.${index}.${tipo.campo}`}
          render={({ field }) => {
            const qtd = field.value ?? 0;
            return (
              <FormItem className="flex items-center gap-2 space-y-0">
                <FormControl>
                  <Checkbox checked={qtd > 0} onCheckedChange={(marcado) => field.onChange(marcado ? 1 : 0)} />
                </FormControl>
                <FormLabel className="text-xs font-normal">{tipo.label}</FormLabel>
                {qtd > 0 && (
                  <Input
                    type="number"
                    min={1}
                    max={20}
                    className="h-7 w-14 px-2"
                    aria-label={`Quantidade de ${tipo.label.toLowerCase()}`}
                    value={qtd}
                    onChange={(e) => field.onChange(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  />
                )}
              </FormItem>
            );
          }}
        />
      ))}
    </div>
  );
}

function Campo({
  form,
  name,
  label,
  placeholder,
  type,
  ariaLabel,
  onEnter,
  className,
}: {
  form: UseFormReturn<ViagemFormValues>;
  name: CampoTrecho;
  label?: string;
  placeholder?: string;
  type?: string;
  ariaLabel?: string;
  onEnter?: () => void;
  className?: string;
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="min-w-0 flex-1">
          {label && <FormLabel className="text-xs">{label}</FormLabel>}
          <FormControl>
            <Input
              type={type}
              placeholder={placeholder}
              className={className}
              aria-label={ariaLabel ?? label}
              {...field}
              value={field.value ?? ""}
              onKeyDown={
                onEnter
                  ? (e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        onEnter();
                      }
                    }
                  : undefined
              }
            />
          </FormControl>
        </FormItem>
      )}
    />
  );
}
