import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import { z } from "zod";
import type { Agencia } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { env } from "../../env";
import { HttpError } from "../../lib/http-error";
import { asyncHandler } from "../../middleware/async-handler";
import { upload } from "../anexos/anexos.routes";

const ID = "agencia";
// O PDF do voucher (pdfkit) só embute PNG e JPEG.
const TIPOS_LOGO = ["image/png", "image/jpeg"];

const textoOpcional = z.string().optional().or(z.literal(""));

const agenciaSchema = z.object({
  nome: textoOpcional,
  cnpj: textoOpcional,
  telefone: textoOpcional,
  email: z.string().email("E-mail inválido.").optional().or(z.literal("")),
  site: textoOpcional,
  endereco: textoOpcional,
});

export function caminhoLogo(agencia: Agencia | null) {
  return agencia?.logoArquivo ? path.join(env.uploadsDir, agencia.logoArquivo) : null;
}

export function buscarAgencia() {
  return prisma.agencia.findUnique({ where: { id: ID } });
}

function serializeAgencia(agencia: Agencia | null) {
  return {
    nome: agencia?.nome ?? undefined,
    cnpj: agencia?.cnpj ?? undefined,
    telefone: agencia?.telefone ?? undefined,
    email: agencia?.email ?? undefined,
    site: agencia?.site ?? undefined,
    endereco: agencia?.endereco ?? undefined,
    logoUrl: agencia?.logoArquivo ? `${env.publicUrl}/uploads/${agencia.logoArquivo}` : undefined,
  };
}

function removerArquivo(agencia: Agencia | null) {
  const caminho = caminhoLogo(agencia);
  if (caminho) fs.rm(caminho, { force: true }, () => undefined);
}

export const agenciaRouter = Router();

agenciaRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json(serializeAgencia(await buscarAgencia()));
  })
);

agenciaRouter.put(
  "/",
  asyncHandler(async (req, res) => {
    const input = agenciaSchema.parse(req.body);
    const data = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, v || null]));
    const agencia = await prisma.agencia.upsert({
      where: { id: ID },
      create: { id: ID, ...data },
      update: data,
    });
    res.json(serializeAgencia(agencia));
  })
);

agenciaRouter.post(
  "/logo",
  upload.single("arquivo"),
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) throw HttpError.badRequest("Envie a imagem da logo.");
    if (!TIPOS_LOGO.includes(file.mimetype)) {
      fs.rm(file.path, { force: true }, () => undefined);
      throw HttpError.badRequest("A logo precisa ser PNG ou JPG.");
    }
    const anterior = await buscarAgencia();
    const agencia = await prisma.agencia.upsert({
      where: { id: ID },
      create: { id: ID, logoArquivo: file.filename },
      update: { logoArquivo: file.filename },
    });
    removerArquivo(anterior);
    res.json(serializeAgencia(agencia));
  })
);

agenciaRouter.delete(
  "/logo",
  asyncHandler(async (_req, res) => {
    const anterior = await buscarAgencia();
    if (!anterior) return res.json(serializeAgencia(null));
    const agencia = await prisma.agencia.update({ where: { id: ID }, data: { logoArquivo: null } });
    removerArquivo(anterior);
    res.json(serializeAgencia(agencia));
  })
);
