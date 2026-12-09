import type { SentidoTrecho, TipoViagem } from "@/types/entities";

type TrechoBase = { sentido: SentidoTrecho; segmento?: number; origemIata?: string; destinoIata?: string };

export const TIPO_VIAGEM_OPTIONS: { value: TipoViagem; label: string }[] = [
  { value: "ida", label: "Só ida" },
  { value: "ida_volta", label: "Ida e volta" },
  { value: "multidestino", label: "Multidestino" },
];

// Trechos antigos não têm segmento: ida = 1, volta = 2.
export function segmentoDe(trecho: TrechoBase) {
  return trecho.segmento ?? (trecho.sentido === "volta" ? 2 : 1);
}

export function sentidoDoSegmento(segmento: number): SentidoTrecho {
  return segmento === 1 ? "ida" : "volta";
}

export function tituloDoSegmento(segmento: number, tipo: TipoViagem | undefined) {
  if (tipo === "multidestino") return `Trecho ${segmento}`;
  return segmento === 1 ? "Ida" : "Volta";
}

// Rota de um grupo de voos, ex.: "GRU → LIS → MAD".
export function rotaDoGrupo(trechos: TrechoBase[]) {
  if (trechos.length === 0) return "";
  const pontos = [trechos[0].origemIata, ...trechos.map((t) => t.destinoIata)];
  return pontos.map((p) => p || "?").join(" → ");
}

// Agrupa os voos por segmento, em ordem. Sem tipo informado, mais de dois
// segmentos é tratado como multidestino.
export function agruparTrechos<T extends TrechoBase>(trechos: T[], tipo?: TipoViagem) {
  const segmentos = [...new Set(trechos.map(segmentoDe))].sort((a, b) => a - b);
  const tipoEfetivo = tipo ?? (segmentos.length > 2 ? "multidestino" : "ida_volta");
  return segmentos.map((segmento) => ({
    segmento,
    titulo: tituloDoSegmento(segmento, tipoEfetivo),
    trechos: trechos.filter((t) => segmentoDe(t) === segmento),
  }));
}
