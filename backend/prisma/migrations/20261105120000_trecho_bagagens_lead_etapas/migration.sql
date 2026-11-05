-- AlterTable
ALTER TABLE "voo_trechos" ADD COLUMN     "localizador" TEXT,
ADD COLUMN     "bagMochila" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "bagMao" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "bagDespachada" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "bagExtra" INTEGER NOT NULL DEFAULT 0;

-- Trechos existentes herdam o localizador da viagem
UPDATE "voo_trechos" t SET "localizador" = v."localizador"
FROM "viagens" v WHERE v."id" = t."viagemId" AND v."localizador" IS NOT NULL;

-- AlterTable
ALTER TABLE "crm_leads" ADD COLUMN     "cidadeOrigem" TEXT,
ADD COLUMN     "destino" TEXT,
ADD COLUMN     "dataViagem" DATE;

-- Novas etapas do funil: novo→orcar, contato→aguardando_cliente, proposta→enviado
CREATE TYPE "EtapaLead_new" AS ENUM ('orcar', 'enviado', 'aguardando_cliente', 'reuniao', 'fechado', 'perdido');
ALTER TABLE "crm_leads" ALTER COLUMN "etapa" DROP DEFAULT;
ALTER TABLE "crm_leads" ALTER COLUMN "etapa" TYPE "EtapaLead_new" USING (
  CASE "etapa"::text
    WHEN 'novo' THEN 'orcar'
    WHEN 'contato' THEN 'aguardando_cliente'
    WHEN 'proposta' THEN 'enviado'
    ELSE "etapa"::text
  END
)::"EtapaLead_new";
DROP TYPE "EtapaLead";
ALTER TYPE "EtapaLead_new" RENAME TO "EtapaLead";
ALTER TABLE "crm_leads" ALTER COLUMN "etapa" SET DEFAULT 'orcar';
