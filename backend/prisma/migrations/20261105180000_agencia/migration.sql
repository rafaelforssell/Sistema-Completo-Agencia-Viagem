-- CreateTable
CREATE TABLE "agencia" (
    "id" TEXT NOT NULL DEFAULT 'agencia',
    "nome" TEXT,
    "cnpj" TEXT,
    "telefone" TEXT,
    "email" TEXT,
    "site" TEXT,
    "endereco" TEXT,
    "logoArquivo" TEXT,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agencia_pkey" PRIMARY KEY ("id")
);
