-- Pagamento: "como recebi" + cartão em texto livre
CREATE TYPE "RecebimentoPagamento" AS ENUM ('agencia', 'operadora', 'pendente');

ALTER TABLE "pagamentos"
  ADD COLUMN "recebimento" "RecebimentoPagamento" NOT NULL DEFAULT 'agencia',
  ADD COLUMN "cartaoUtilizado" TEXT,
  ALTER COLUMN "tipoCartao" DROP NOT NULL;

UPDATE "pagamentos" SET "recebimento" = CASE
  WHEN "tipoCartao" = 'agencia' AND "formaPagamento" = 'pix' THEN 'agencia'::"RecebimentoPagamento"
  WHEN "tipoCartao" = 'agencia' THEN 'pendente'::"RecebimentoPagamento"
  ELSE 'operadora'::"RecebimentoPagamento"
END;

UPDATE "pagamentos" SET "cartaoUtilizado" = "nomeTitularTerceiro"
  WHERE "nomeTitularTerceiro" IS NOT NULL;

-- Corrige Pix recebido pela agência que ficou travado em "pendente".
UPDATE "contas_financeiras" c SET "status" = 'pago'
  FROM "pagamentos" p
  WHERE c."pagamentoId" = p."id"
    AND p."formaPagamento" = 'pix' AND p."tipoCartao" = 'agencia'
    AND c."status" IN ('pendente', 'atrasado');

-- Itens da venda: dados de hotel/período e comissão por item
ALTER TABLE "vendas_itens"
  ADD COLUMN "comissao" DECIMAL(12,2),
  ADD COLUMN "nome" TEXT,
  ADD COLUMN "dataInicio" TIMESTAMP(3),
  ADD COLUMN "dataFim" TIMESTAMP(3),
  ADD COLUMN "regimeAlimentacao" TEXT;

-- Multidestino
CREATE TYPE "TipoViagem" AS ENUM ('ida', 'ida_volta', 'multidestino');

ALTER TABLE "viagens" ADD COLUMN "tipoViagem" "TipoViagem" NOT NULL DEFAULT 'ida_volta';
ALTER TABLE "voo_trechos" ADD COLUMN "segmento" INTEGER NOT NULL DEFAULT 1;

UPDATE "voo_trechos" SET "segmento" = 2 WHERE "sentido" = 'volta';

UPDATE "viagens" v SET "tipoViagem" = 'ida'
  WHERE EXISTS (SELECT 1 FROM "voo_trechos" t WHERE t."viagemId" = v."id")
    AND NOT EXISTS (SELECT 1 FROM "voo_trechos" t WHERE t."viagemId" = v."id" AND t."sentido" = 'volta');
