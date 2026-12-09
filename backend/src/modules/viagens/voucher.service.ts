import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import type {
  Agencia,
  Cliente,
  Fornecedor,
  NumeroPedidoExtra,
  Passageiro,
  TipoVenda,
  Venda,
  VendaItem,
  Viagem,
  VooTrecho,
} from "@prisma/client";
import { env } from "../../env";
import { caminhoLogo } from "../agencia/agencia.routes";

type ViagemComRelacoes = Viagem & {
  cliente: Cliente;
  passageiros: Passageiro[];
  trechos: VooTrecho[];
  vendas: (Venda & {
    numeroPedidoExtras: NumeroPedidoExtra[];
    itens: (VendaItem & { fornecedor: Fornecedor | null })[];
  })[];
};

type ItemVoucher = VendaItem & { fornecedor: Fornecedor | null };

const COR = {
  primaria: "#134e4a",
  secundaria: "#0f766e",
  destaque: "#f59e0b",
  texto: "#1f2937",
  mudo: "#6b7280",
  linha: "#e5e7eb",
  fundoSuave: "#f0fdfa",
  bordaSuave: "#ccfbf1",
  fundoTabela: "#f9fafb",
  conexao: "#b45309",
};

const MARGEM = 40;
const LARGURA_A4 = 595.28;
const ALTURA_A4 = 841.89;
const CONTEUDO = LARGURA_A4 - MARGEM * 2;
const RODAPE = 46;

function formatDate(date: Date | null | undefined): string {
  if (!date) return "—";
  // Datas de calendário são armazenadas como meia-noite UTC — formatar em
  // UTC evita que o fuso horário do servidor jogue o dia para trás.
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(date);
}

// Horário de voo: hora local do aeroporto, salva "como se fosse UTC".
function formatHorario(date: Date | null | undefined): string {
  if (!date) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(date)
    .replace(",", "");
}

function noites(inicio: Date | null, fim: Date | null) {
  if (!inicio || !fim) return null;
  const n = Math.round((fim.getTime() - inicio.getTime()) / 86_400_000);
  return n > 0 ? `${n} ${n === 1 ? "noite" : "noites"}` : null;
}

function periodo(inicio: Date | null, fim: Date | null, rotuloInicio?: string, rotuloFim?: string) {
  if (inicio && fim) {
    return rotuloInicio
      ? `${rotuloInicio} ${formatDate(inicio)} · ${rotuloFim} ${formatDate(fim)}`
      : `${formatDate(inicio)} – ${formatDate(fim)}`;
  }
  if (inicio) return rotuloInicio ? `${rotuloInicio} ${formatDate(inicio)}` : formatDate(inicio);
  return null;
}

// As fontes padrão do PDF não têm "→": troca por "›" pra não sair "!'".
const semSeta = (texto: string) => texto.replace(/\s*(→|->)\s*/g, " › ");

const normalizar = (texto: string | null | undefined) =>
  (texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

function formatEspera(minutos: number) {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}min` : `${m}min`;
}

const BAGAGENS: { campo: "bagMochila" | "bagMao" | "bagDespachada" | "bagExtra"; um: string; varios: string }[] = [
  { campo: "bagMochila", um: "mochila/bolsa", varios: "mochilas/bolsas" },
  { campo: "bagMao", um: "mala de bordo", varios: "malas de bordo" },
  { campo: "bagDespachada", um: "despachada", varios: "despachadas" },
  { campo: "bagExtra", um: "bagagem extra", varios: "bagagens extras" },
];

const VOUCHERS_DIR = path.join(env.uploadsDir, "vouchers");

export async function generateVoucherPdf(viagem: ViagemComRelacoes, agencia: Agencia | null): Promise<string> {
  fs.mkdirSync(VOUCHERS_DIR, { recursive: true });

  const filename = `voucher-${viagem.id}.pdf`;
  const filePath = path.join(VOUCHERS_DIR, filename);

  const doc = new PDFDocument({ size: "A4", margin: 0, bufferPages: true });
  const stream = fs.createWriteStream(filePath);
  doc.pipe(stream);

  const limite = ALTURA_A4 - RODAPE - 12;
  let y = 0;

  // Quebra de página quando o próximo bloco não cabe.
  function garantir(altura: number) {
    if (y + altura > limite) {
      doc.addPage();
      y = MARGEM;
    }
  }

  // ---------- Cabeçalho ----------
  const alturaCabecalho = 96;
  const grad = doc.linearGradient(0, 0, LARGURA_A4, alturaCabecalho);
  grad.stop(0, COR.primaria).stop(1, COR.secundaria);
  doc.rect(0, 0, LARGURA_A4, alturaCabecalho).fill(grad);
  doc.rect(0, alturaCabecalho, LARGURA_A4, 5).fill(COR.destaque);

  const logo = caminhoLogo(agencia);
  if (logo && fs.existsSync(logo)) {
    try {
      doc.image(logo, MARGEM, 20, { fit: [160, 56], valign: "center" });
    } catch {
      // Arquivo corrompido ou formato não suportado: segue sem a logo.
    }
  } else if (agencia?.nome) {
    doc.font("Helvetica-Bold").fontSize(18).fillColor("#ffffff").text(agencia.nome, MARGEM, 38, { width: 240 });
  }

  const numero = viagem.id.slice(0, 8).toUpperCase();
  doc
    .font("Helvetica-Bold")
    .fontSize(20)
    .fillColor("#ffffff")
    .text("VOUCHER DE VIAGEM", MARGEM, 30, { width: CONTEUDO, align: "right", characterSpacing: 1.5 });
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor("#ffffff", 0.85)
    .text(`Nº ${numero} · Emitido em ${formatDate(new Date())}`, MARGEM, 56, { width: CONTEUDO, align: "right" });
  doc.fillOpacity(1);

  y = alturaCabecalho + 5 + 18;

  // ---------- Destaque: destino, período, localizador ----------
  const alturaDestaque = 58;
  doc.roundedRect(MARGEM, y, CONTEUDO, alturaDestaque, 8).fillAndStroke(COR.fundoSuave, COR.bordaSuave);
  const colunas = [
    { titulo: "DESTINO", valor: viagem.destino, largura: CONTEUDO * 0.4 },
    { titulo: "PERÍODO", valor: `${formatDate(viagem.dataIda)} – ${formatDate(viagem.dataVolta)}`, largura: CONTEUDO * 0.36 },
    { titulo: "LOCALIZADOR", valor: viagem.localizador ?? "—", largura: CONTEUDO * 0.24, mono: true },
  ];
  let x = MARGEM + 14;
  for (const col of colunas) {
    doc.font("Helvetica").fontSize(7.5).fillColor(COR.mudo).text(col.titulo, x, y + 13, { characterSpacing: 1 });
    doc
      .font(col.mono ? "Courier-Bold" : "Helvetica-Bold")
      .fontSize(col.mono ? 16 : 13)
      .fillColor(col.mono ? COR.primaria : COR.texto)
      .text(col.valor, x, y + 27, { width: col.largura - 18, lineBreak: false, ellipsis: true });
    x += col.largura;
  }
  y += alturaDestaque;

  // `proximo`: altura do primeiro bloco, pra o título não ficar sozinho no
  // fim da página.
  function secao(titulo: string, proximo = 60) {
    garantir(40 + proximo);
    y += 16;
    doc.font("Helvetica-Bold").fontSize(9).fillColor(COR.primaria).text(titulo.toUpperCase(), MARGEM, y, {
      characterSpacing: 1.5,
    });
    y += 14;
    doc.moveTo(MARGEM, y).lineTo(MARGEM + CONTEUDO, y).lineWidth(1.5).strokeColor(COR.primaria).stroke();
    y += 10;
  }

  // ---------- Aéreo ----------
  // Agrupado por segmento: Ida/Volta ou, no multidestino, Trecho 1..N.
  // Dentro de cada grupo, os voos intermediários aparecem como conexões.
  const trechos = [...viagem.trechos].sort((a, b) => a.ordem - b.ordem);
  if (trechos.length > 0) {
    secao("Aéreo", 110);
    const segmentos = [...new Set(trechos.map((t) => t.segmento))].sort((a, b) => a - b);
    const multidestino = viagem.tipoViagem === "multidestino" || segmentos.length > 2;
    for (const segmento of segmentos) {
      const doGrupo = trechos.filter((t) => t.segmento === segmento);
      const conexoes = doGrupo.length - 1;
      const rota = [doGrupo[0].origemIata, ...doGrupo.map((t) => t.destinoIata)].map((p) => p || "?").join(" › ");
      const titulo = multidestino ? `TRECHO ${segmento} · ${rota}` : segmento === 1 ? "IDA" : "VOLTA";
      garantir(100);
      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor(COR.mudo)
        .text(
          `${titulo} · ${conexoes === 0 ? "voo direto" : `${conexoes} ${conexoes === 1 ? "conexão" : "conexões"}`}`,
          MARGEM,
          y
        );
      y += 14;

      doGrupo.forEach((t, i) => {
        const anterior = doGrupo[i - 1];
        if (anterior) {
          garantir(22 + 76);
          const espera =
            anterior.chegadaPrevista && t.partidaPrevista
              ? Math.round((t.partidaPrevista.getTime() - anterior.chegadaPrevista.getTime()) / 60000)
              : null;
          const onde = t.origemAeroporto || t.origemIata || "";
          doc.moveTo(MARGEM + 20, y).lineTo(MARGEM + 20, y + 18).dash(2, { space: 2 }).lineWidth(1.5).strokeColor(COR.destaque).stroke();
          doc.undash();
          doc
            .font("Helvetica")
            .fontSize(8.5)
            .fillColor(COR.conexao)
            .text(
              `Conexão${onde ? ` em ${onde}` : ""}${espera !== null && espera >= 0 ? ` · ${formatEspera(espera)} de espera` : ""}`,
              MARGEM + 30,
              y + 5
            );
          y += 22;
        }
        desenharVoo(t);
      });
      y += 6;
    }
  }

  function desenharVoo(t: VooTrecho) {
    const bagagens = BAGAGENS.filter((b) => t[b.campo] > 0).map(
      (b) => `${t[b.campo]} ${t[b.campo] === 1 ? b.um : b.varios}`
    );
    const temExtra = Boolean(t.localizador || bagagens.length || t.bagagem);
    const altura = temExtra ? 76 : 54;
    garantir(altura + 6);

    doc.roundedRect(MARGEM, y, CONTEUDO, altura, 6).lineWidth(1).strokeColor(COR.linha).stroke();
    const terco = CONTEUDO / 3;

    const ponto = (iata: string | null, cidade: string | null, horario: Date | null, terminal: string | null, px: number, align: "left" | "right") => {
      doc.font("Helvetica-Bold").fontSize(17).fillColor(COR.texto).text(iata || "—", px, y + 10, { width: terco - 14, align });
      const detalhe = [cidade, formatHorario(horario), terminal ? `T${terminal.replace(/^T/i, "")}` : null]
        .filter(Boolean)
        .join(" · ");
      doc.font("Helvetica").fontSize(8).fillColor(COR.mudo).text(detalhe, px, y + 31, {
        width: terco - 14,
        align,
        lineBreak: false,
        ellipsis: true,
      });
    };
    ponto(t.origemIata, t.origemAeroporto, t.partidaPrevista, t.terminalPartida, MARGEM + 12, "left");
    ponto(t.destinoIata, t.destinoAeroporto, t.chegadaPrevista, t.terminalChegada, MARGEM + 2 * terco + 2, "right");

    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(COR.texto).text(t.numeroVoo || "Voo", MARGEM + terco, y + 13, {
      width: terco,
      align: "center",
    });
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(COR.mudo)
      .text([t.companhia, t.classe].filter(Boolean).join(" · "), MARGEM + terco, y + 27, {
        width: terco,
        align: "center",
        lineBreak: false,
        ellipsis: true,
      });
    // Seta entre origem e destino
    const sy = y + 42;
    doc.moveTo(MARGEM + terco + 30, sy).lineTo(MARGEM + 2 * terco - 30, sy).lineWidth(0.8).strokeColor(COR.mudo).stroke();
    doc
      .moveTo(MARGEM + 2 * terco - 30, sy)
      .lineTo(MARGEM + 2 * terco - 35, sy - 3)
      .lineTo(MARGEM + 2 * terco - 35, sy + 3)
      .fill(COR.mudo);

    if (temExtra) {
      const ey = y + 52;
      doc.moveTo(MARGEM + 12, ey).lineTo(MARGEM + CONTEUDO - 12, ey).dash(2, { space: 2 }).lineWidth(0.6).strokeColor(COR.linha).stroke();
      doc.undash();
      let ex = MARGEM + 12;
      if (t.localizador) {
        doc.font("Helvetica").fontSize(8).fillColor(COR.mudo).text("Localizador", ex, ey + 8);
        ex += doc.widthOfString("Localizador") + 4;
        doc.font("Courier-Bold").fontSize(9).fillColor(COR.texto).text(t.localizador, ex, ey + 7.5);
        ex += doc.widthOfString(t.localizador) + 12;
      }
      for (const texto of [...bagagens, ...(t.bagagem ? [t.bagagem] : [])]) {
        doc.font("Helvetica").fontSize(8);
        const w = doc.widthOfString(texto) + 14;
        if (ex + w > MARGEM + CONTEUDO - 12) break;
        doc.roundedRect(ex, ey + 5, w, 14, 7).fill("#f3f4f6");
        doc.fillColor(COR.texto).text(texto, ex + 7, ey + 8.5);
        ex += w + 6;
      }
    }
    y += altura + 6;
  }

  // ---------- Tabelas ----------
  type Coluna = { titulo: string; largura: number; align?: "left" | "right" };
  function tabela(colunas: Coluna[], linhas: string[][], total?: string[]) {
    garantir(22 + 20);
    doc.rect(MARGEM, y, CONTEUDO, 18).fill(COR.fundoTabela);
    let cx = MARGEM;
    for (const c of colunas) {
      doc.font("Helvetica-Bold").fontSize(7.5).fillColor(COR.mudo).text(c.titulo.toUpperCase(), cx + 8, y + 6, {
        width: c.largura - 16,
        align: c.align ?? "left",
        characterSpacing: 0.8,
      });
      cx += c.largura;
    }
    y += 18;
    const linha = (valores: string[], negrito: boolean) => {
      garantir(22);
      let lx = MARGEM;
      valores.forEach((v, i) => {
        const c = colunas[i];
        doc
          .font(negrito ? "Helvetica-Bold" : "Helvetica")
          .fontSize(negrito ? 11 : 9)
          .fillColor(negrito ? COR.primaria : COR.texto)
          .text(v, lx + 8, y + 6, { width: c.largura - 16, align: c.align ?? "left", lineBreak: false, ellipsis: true });
        lx += c.largura;
      });
      y += 22;
      if (!negrito) {
        doc.moveTo(MARGEM, y).lineTo(MARGEM + CONTEUDO, y).lineWidth(0.6).strokeColor(COR.linha).stroke();
      }
    };
    linhas.forEach((l) => linha(l, false));
    if (total) linha(total, true);
  }

  // ---------- Serviços vendidos (sem valores) ----------
  const itens: ItemVoucher[] = viagem.vendas
    .filter((v) => v.status !== "cancelada")
    .flatMap((v) => v.itens);
  const doTipo = (...tipos: TipoVenda[]) => itens.filter((i) => tipos.includes(i.tipo));

  // Cartão de um serviço: título, linha de detalhes e observação (quebra
  // linha se for longa).
  function cartaoServico(titulo: string, detalhes: (string | null | undefined)[], observacao?: string | null) {
    const linhaDetalhe = detalhes.filter(Boolean).join(" · ");
    doc.font("Helvetica").fontSize(8.5);
    const alturaObs = observacao ? doc.heightOfString(observacao, { width: CONTEUDO - 28 }) + 4 : 0;
    const altura = 18 + (linhaDetalhe ? 14 : 0) + alturaObs + 10;
    garantir(altura + 6);
    doc.roundedRect(MARGEM, y, CONTEUDO, altura, 6).lineWidth(1).strokeColor(COR.linha).stroke();
    doc.rect(MARGEM, y + 6, 3, altura - 12).fill(COR.secundaria);
    let cy = y + 9;
    doc.font("Helvetica-Bold").fontSize(10.5).fillColor(COR.texto).text(semSeta(titulo), MARGEM + 14, cy, {
      width: CONTEUDO - 28,
      lineBreak: false,
      ellipsis: true,
    });
    cy += 16;
    if (linhaDetalhe) {
      doc.font("Helvetica").fontSize(8.5).fillColor(COR.mudo).text(linhaDetalhe, MARGEM + 14, cy, {
        width: CONTEUDO - 28,
        lineBreak: false,
        ellipsis: true,
      });
      cy += 14;
    }
    if (observacao) {
      doc.font("Helvetica").fontSize(8.5).fillColor(COR.texto).text(observacao, MARGEM + 14, cy, { width: CONTEUDO - 28 });
    }
    y += altura + 6;
  }

  const nomeDoItem = (item: ItemVoucher, padrao: string) => item.nome || item.fornecedor?.nome || padrao;
  const fornecedorSeDiferente = (item: ItemVoucher) =>
    item.nome && item.fornecedor?.nome && item.fornecedor.nome !== item.nome ? item.fornecedor.nome : null;

  // ---------- Hotéis ----------
  const hoteis = doTipo("hotel");
  if (hoteis.length > 0) {
    secao(hoteis.length > 1 ? "Hotéis" : "Hotel");
    for (const h of hoteis) {
      cartaoServico(
        nomeDoItem(h, "Hotel"),
        [
          periodo(h.dataInicio, h.dataFim, "Check-in", "Check-out"),
          noites(h.dataInicio, h.dataFim),
          h.regimeAlimentacao && `Regime: ${h.regimeAlimentacao}`,
          fornecedorSeDiferente(h),
        ],
        h.descricao
      );
    }
  }

  // ---------- Localizadores ----------
  const localizadores: string[][] = [];
  if (viagem.localizador) localizadores.push(["Reserva da viagem", viagem.localizador]);
  const porLocalizador = new Map<string, VooTrecho[]>();
  for (const t of trechos) {
    if (!t.localizador || t.localizador === viagem.localizador) continue;
    porLocalizador.set(t.localizador, [...(porLocalizador.get(t.localizador) ?? []), t]);
  }
  for (const [codigo, voos] of porLocalizador) {
    const cia = voos.find((v) => v.companhia)?.companhia;
    const numeros = voos.map((v) => v.numeroVoo).filter(Boolean).join(", ");
    localizadores.push([`Aéreo${cia ? ` · ${cia}` : ""}${numeros ? ` (${numeros})` : ""}`, codigo]);
  }
  for (const venda of viagem.vendas.filter((v) => v.status !== "cancelada")) {
    for (const extra of venda.numeroPedidoExtras) {
      localizadores.push([extra.descricao || "Referência", extra.numero]);
    }
  }
  if (localizadores.length > 0) {
    secao("Localizadores");
    tabela(
      [
        { titulo: "Referente a", largura: CONTEUDO * 0.62 },
        { titulo: "Código", largura: CONTEUDO * 0.38 },
      ],
      localizadores
    );
  }

  // ---------- Transfer, passeios, seguro, carro, outros ----------
  const servicos: { titulo: string; tipos: TipoVenda[]; padrao: string; detalhes: (i: ItemVoucher) => (string | null)[] }[] = [
    { titulo: "Transfer", tipos: ["transfer"], padrao: "Transfer", detalhes: (i) => [periodo(i.dataInicio, i.dataFim, "Ida", "Volta"), fornecedorSeDiferente(i)] },
    { titulo: "Passeios", tipos: ["passeio"], padrao: "Passeio", detalhes: (i) => [periodo(i.dataInicio, i.dataFim), fornecedorSeDiferente(i)] },
    {
      titulo: "Seguro viagem",
      tipos: ["seguro"],
      padrao: "Seguro viagem",
      detalhes: (i) => [i.dataInicio ? `Vigência ${periodo(i.dataInicio, i.dataFim)}` : null, fornecedorSeDiferente(i)],
    },
    {
      titulo: "Aluguel de carro",
      tipos: ["aluguel_carro"],
      padrao: "Aluguel de carro",
      detalhes: (i) => [
        i.dataAluguel ? `Retirada ${formatDate(i.dataAluguel)}` : null,
        i.seguroCompleto === null ? null : i.seguroCompleto ? "Seguro completo" : "Sem seguro completo",
      ],
    },
    {
      titulo: "Outros serviços",
      tipos: ["cruzeiro", "ingressos", "outro"],
      padrao: "Serviço",
      detalhes: (i) => [periodo(i.dataInicio, i.dataFim), fornecedorSeDiferente(i)],
    },
  ];
  for (const servico of servicos) {
    const doServico = doTipo(...servico.tipos);
    if (doServico.length === 0) continue;
    secao(servico.titulo);
    for (const item of doServico) cartaoServico(nomeDoItem(item, servico.padrao), servico.detalhes(item), item.descricao);
  }

  // ---------- Passageiros ----------
  // O titular normalmente já está na lista de passageiros (marcado como
  // "Titular" ao criar a viagem); só entra pelo cadastro do cliente quando
  // não está — evita o nome repetido.
  secao("Passageiros");
  const cpfDe = (cpf: string | null | undefined) => (cpf ?? "").replace(/\D/g, "");
  const titularNaLista = viagem.passageiros.some(
    (p) =>
      normalizar(p.parentesco) === "titular" ||
      (cpfDe(p.cpf) && cpfDe(p.cpf) === cpfDe(viagem.cliente.cpf)) ||
      normalizar(p.nome) === normalizar(viagem.cliente.nome)
  );
  const passageiros = [
    ...(titularNaLista
      ? []
      : [{ nome: viagem.cliente.nome, documento: viagem.cliente.cpf ? `CPF ${viagem.cliente.cpf}` : "", bilhete: "" }]),
    ...viagem.passageiros.map((p) => ({
      nome: p.nome,
      documento: p.numeroPassaporte ? `Passaporte ${p.numeroPassaporte}` : p.cpf ? `CPF ${p.cpf}` : p.rg ? `RG ${p.rg}` : "",
      bilhete: p.numeroBilhete ?? "",
    })),
  ];
  tabela(
    [
      { titulo: "Nome", largura: CONTEUDO * 0.42 },
      { titulo: "Documento", largura: CONTEUDO * 0.32 },
      { titulo: "Nº do bilhete", largura: CONTEUDO * 0.26 },
    ],
    passageiros.map((p) => [p.nome, p.documento || "—", p.bilhete || "—"])
  );

  // ---------- Observações ----------
  if (viagem.observacoes) {
    doc.font("Helvetica").fontSize(9);
    const altura = doc.heightOfString(viagem.observacoes, { width: CONTEUDO - 28 }) + 20;
    // Título e caixa juntos na mesma página.
    garantir(altura + 40);
    secao("Observações");
    doc.font("Helvetica").fontSize(9);
    doc.roundedRect(MARGEM, y, CONTEUDO, altura, 6).fillAndStroke("#fffbeb", "#fde68a");
    doc.fillColor(COR.texto).text(viagem.observacoes, MARGEM + 14, y + 10, { width: CONTEUDO - 28 });
    y += altura;
  }

  // ---------- Rodapé (em todas as páginas) ----------
  const esquerda = [agencia?.nome, agencia?.cnpj && `CNPJ ${agencia.cnpj}`].filter(Boolean).join(" · ");
  const direita = [agencia?.telefone, agencia?.email, agencia?.site].filter(Boolean).join(" · ");
  const paginas = doc.bufferedPageRange();
  for (let i = 0; i < paginas.count; i++) {
    doc.switchToPage(i);
    const fy = ALTURA_A4 - RODAPE;
    doc.rect(0, fy, LARGURA_A4, RODAPE).fill(COR.fundoTabela);
    doc.moveTo(0, fy).lineTo(LARGURA_A4, fy).lineWidth(0.6).strokeColor(COR.linha).stroke();
    doc.font("Helvetica-Bold").fontSize(8).fillColor(COR.mudo).text(esquerda, MARGEM, fy + 13, {
      width: CONTEUDO / 2,
      lineBreak: false,
    });
    doc.font("Helvetica").fontSize(8).text(direita, MARGEM + CONTEUDO / 2, fy + 13, {
      width: CONTEUDO / 2,
      align: "right",
      lineBreak: false,
    });
    if (agencia?.endereco) {
      doc.fontSize(7).text(agencia.endereco, MARGEM, fy + 26, { width: CONTEUDO, lineBreak: false });
    }
  }

  doc.end();

  await new Promise<void>((resolve, reject) => {
    stream.on("finish", () => resolve());
    stream.on("error", reject);
  });

  return filename;
}

export function voucherUrl(filename: string): string {
  return `${env.publicUrl}/uploads/vouchers/${filename}`;
}
