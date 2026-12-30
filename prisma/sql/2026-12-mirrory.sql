
-- CreateTable
CREATE TABLE "mirrory_utilizadores" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senha_hash" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "lingua" TEXT NOT NULL DEFAULT 'pt',
    "plano" TEXT NOT NULL DEFAULT 'gratis',
    "reset_token" TEXT,
    "reset_expira" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mirrory_utilizadores_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "mirrory_avaliacoes" (
    "id" TEXT NOT NULL,
    "utilizador_id" TEXT NOT NULL,
    "teste_id" INTEGER NOT NULL,
    "respostas" JSONB NOT NULL,
    "pontuacao" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "conclusao" JSONB,
    "conclusao_n" INTEGER NOT NULL DEFAULT -1,
    "feita_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mirrory_avaliacoes_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "mirrory_respostas" (
    "id" TEXT NOT NULL,
    "avaliacao_id" TEXT NOT NULL,
    "respostas" JSONB NOT NULL,
    "pontuacao" INTEGER NOT NULL,
    "impressao" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mirrory_respostas_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "mirrory_sorteios" (
    "id" TEXT NOT NULL,
    "utilizador_id" TEXT NOT NULL,
    "dia" TEXT NOT NULL,
    "teste_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mirrory_sorteios_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "mirrory_compras" (
    "id" TEXT NOT NULL,
    "utilizador_id" TEXT NOT NULL,
    "plano" TEXT NOT NULL,
    "centimos" INTEGER NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'pendente',
    "stripe_intent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pago_em" TIMESTAMP(3),

    CONSTRAINT "mirrory_compras_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE UNIQUE INDEX "mirrory_utilizadores_email_key" ON "mirrory_utilizadores"("email");


-- CreateIndex
CREATE UNIQUE INDEX "mirrory_utilizadores_reset_token_key" ON "mirrory_utilizadores"("reset_token");


-- CreateIndex
CREATE UNIQUE INDEX "mirrory_avaliacoes_codigo_key" ON "mirrory_avaliacoes"("codigo");


-- CreateIndex
CREATE INDEX "mirrory_avaliacoes_utilizador_id_feita_em_idx" ON "mirrory_avaliacoes"("utilizador_id", "feita_em");


-- CreateIndex
CREATE UNIQUE INDEX "mirrory_avaliacoes_utilizador_id_teste_id_key" ON "mirrory_avaliacoes"("utilizador_id", "teste_id");


-- CreateIndex
CREATE UNIQUE INDEX "mirrory_respostas_avaliacao_id_impressao_key" ON "mirrory_respostas"("avaliacao_id", "impressao");


-- CreateIndex
CREATE UNIQUE INDEX "mirrory_sorteios_utilizador_id_dia_key" ON "mirrory_sorteios"("utilizador_id", "dia");


-- CreateIndex
CREATE UNIQUE INDEX "mirrory_compras_stripe_intent_key" ON "mirrory_compras"("stripe_intent");


-- CreateIndex
CREATE INDEX "mirrory_compras_utilizador_id_idx" ON "mirrory_compras"("utilizador_id");


-- AddForeignKey
ALTER TABLE "mirrory_avaliacoes" ADD CONSTRAINT "mirrory_avaliacoes_utilizador_id_fkey" FOREIGN KEY ("utilizador_id") REFERENCES "mirrory_utilizadores"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- AddForeignKey
ALTER TABLE "mirrory_respostas" ADD CONSTRAINT "mirrory_respostas_avaliacao_id_fkey" FOREIGN KEY ("avaliacao_id") REFERENCES "mirrory_avaliacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- AddForeignKey
ALTER TABLE "mirrory_sorteios" ADD CONSTRAINT "mirrory_sorteios_utilizador_id_fkey" FOREIGN KEY ("utilizador_id") REFERENCES "mirrory_utilizadores"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- AddForeignKey
ALTER TABLE "mirrory_compras" ADD CONSTRAINT "mirrory_compras_utilizador_id_fkey" FOREIGN KEY ("utilizador_id") REFERENCES "mirrory_utilizadores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

