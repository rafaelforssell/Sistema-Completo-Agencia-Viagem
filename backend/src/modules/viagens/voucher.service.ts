import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import type { Agencia, Cliente, Pagamento, Passageiro, Viagem, VooTrecho } from "@prisma/client";
import { env } from "../../env";
import { FORMA_PAGAMENTO_LABEL } from "../../utils/labels";
import { caminhoLogo } from "../agencia/agencia.routes";

type ViagemComRelacoes = Viagem & {
  cliente: Cliente;
  passageiros: Passageiro[];
  pagamentos: Pagamento[];
  trechos: VooTrecho[];
};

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

function formatCurrency(value: unknown): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value));
}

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

  function secao(titulo: string) {
    garantir(40);
    y += 16;
    doc.font("Helvetica-Bold").fontSize(9).fillColor(COR.primaria).text(titulo.toUpperCase(), MARGEM, y, {
      characterSpacing: 1.5,
    });
    y += 14;
    doc.moveTo(MARGEM, y).lineTo(MARGEM + CONTEUDO, y).lineWidth(1.5).strokeColor(COR.primaria).stroke();
    y += 10;
  }

  // ---------- Voos ----------
  const trechos = [...viagem.trechos].sort((a, b) => a.ordem - b.ordem);
  if (trechos.length > 0) {
    secao("Voos");
    for (const sentido of ["ida", "volta"] as const) {
      const doSentido = trechos.filter((t) => t.sentido === sentido);
      if (doSentido.length === 0) continue;
      const conexoes = doSentido.length - 1;
      garantir(100);
      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor(COR.mudo)
        .text(
          `${sentido === "ida" ? "IDA" : "VOLTA"} · ${
            conexoes === 0 ? "sem conexão" : `${conexoes} ${conexoes === 1 ? "conexão" : "conexões"}`
          }`,
          MARGEM,
          y
        );
      y += 14;

      doSentido.forEach((t, i) => {
        const anterior = doSentido[i - 1];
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

  // ---------- Passageiros ----------
  secao("Passageiros");
  const passageiros = [
    { nome: viagem.cliente.nome, documento: viagem.cliente.cpf ? `CPF ${viagem.cliente.cpf}` : "", bilhete: "" },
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

  // ---------- Pagamento ----------
  if (viagem.pagamentos.length > 0) {
    secao("Pagamento");
    const pagamentos = [...viagem.pagamentos].sort((a, b) => a.dataPagamento.getTime() - b.dataPagamento.getTime());
    const total = pagamentos.reduce((soma, p) => soma + Number(p.valor), 0);
    tabela(
      [
        { titulo: "Data", largura: CONTEUDO * 0.2 },
        { titulo: "Forma", largura: CONTEUDO * 0.5 },
        { titulo: "Valor", largura: CONTEUDO * 0.3, align: "right" },
      ],
      pagamentos.map((p) => [
        formatDate(p.dataPagamento),
        `${FORMA_PAGAMENTO_LABEL[p.formaPagamento]}${p.parcelas > 1 ? ` ${p.parcelas}x` : ""}`,
        formatCurrency(p.valor),
      ]),
      ["Total", "", formatCurrency(total)]
    );
  }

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
