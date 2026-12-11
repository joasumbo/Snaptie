ALTER TYPE "BlockType" ADD VALUE IF NOT EXISTS 'QUIZ';
ALTER TYPE "BlockType" ADD VALUE IF NOT EXISTS 'MINIJOGO';
ALTER TYPE "BlockType" ADD VALUE IF NOT EXISTS 'VOTACAO';
ALTER TYPE "BlockType" ADD VALUE IF NOT EXISTS 'RODA_SORTE';
ALTER TYPE "BlockType" ADD VALUE IF NOT EXISTS 'RANKING';
ALTER TYPE "BlockType" ADD VALUE IF NOT EXISTS 'PERGUNTAS_ANONIMAS';

CREATE TABLE IF NOT EXISTS "jogo_pontuacoes" (
  "id" TEXT PRIMARY KEY,
  "block_id" TEXT NOT NULL REFERENCES "qr_blocks"("id") ON DELETE CASCADE,
  "qr_id" TEXT NOT NULL,
  "jogo" TEXT NOT NULL,
  "nome" TEXT NOT NULL,
  "pontos" INTEGER NOT NULL,
  "detalhe" JSONB,
  "ip" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "jogo_pontuacoes_qr_id_jogo_pontos_idx" ON "jogo_pontuacoes" ("qr_id", "jogo", "pontos");
CREATE INDEX IF NOT EXISTS "jogo_pontuacoes_block_id_created_at_idx" ON "jogo_pontuacoes" ("block_id", "created_at");

CREATE TABLE IF NOT EXISTS "quiz_perguntas" (
  "id" TEXT PRIMARY KEY,
  "block_id" TEXT NOT NULL REFERENCES "qr_blocks"("id") ON DELETE CASCADE,
  "tema" TEXT NOT NULL,
  "dificuldade" TEXT NOT NULL,
  "pergunta" TEXT NOT NULL,
  "opcoes" JSONB NOT NULL,
  "correta" INTEGER NOT NULL,
  "explicacao" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "quiz_perguntas_block_id_tema_dificuldade_idx" ON "quiz_perguntas" ("block_id", "tema", "dificuldade");

CREATE TABLE IF NOT EXISTS "votos" (
  "id" TEXT PRIMARY KEY,
  "block_id" TEXT NOT NULL REFERENCES "qr_blocks"("id") ON DELETE CASCADE,
  "votante" TEXT NOT NULL,
  "opcao" INTEGER NOT NULL,
  "ip" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "votos_block_id_votante_key" ON "votos" ("block_id", "votante");

CREATE TABLE IF NOT EXISTS "roda_jogadas" (
  "id" TEXT PRIMARY KEY,
  "block_id" TEXT NOT NULL REFERENCES "qr_blocks"("id") ON DELETE CASCADE,
  "votante" TEXT NOT NULL,
  "premio" TEXT,
  "nome" TEXT,
  "contacto" TEXT,
  "entregue" BOOLEAN NOT NULL DEFAULT false,
  "ip" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "roda_jogadas_block_id_votante_idx" ON "roda_jogadas" ("block_id", "votante");
