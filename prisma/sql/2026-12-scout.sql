-- CreateTable
CREATE TABLE "scout_produtos" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "problema" TEXT NOT NULL DEFAULT '',
    "cliente_ideal" TEXT NOT NULL DEFAULT '',
    "sinais_compat" TEXT NOT NULL DEFAULT '',
    "sinais_incompat" TEXT NOT NULL DEFAULT '',
    "modelo_comercial" TEXT NOT NULL DEFAULT '',
    "preco_referencia" TEXT NOT NULL DEFAULT '',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "confirmado" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scout_produtos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scout_pesquisas" (
    "id" TEXT NOT NULL,
    "pais" TEXT NOT NULL,
    "regiao" TEXT NOT NULL DEFAULT '',
    "cidade" TEXT NOT NULL DEFAULT '',
    "setor" TEXT NOT NULL DEFAULT '',
    "consulta" TEXT NOT NULL DEFAULT '',
    "estado" TEXT NOT NULL DEFAULT 'pendente',
    "rondas" INTEGER NOT NULL DEFAULT 0,
    "encontradas" INTEGER NOT NULL DEFAULT 0,
    "novas" INTEGER NOT NULL DEFAULT 0,
    "duplicadas" INTEGER NOT NULL DEFAULT 0,
    "notas" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "concluida_em" TIMESTAMP(3),

    CONSTRAINT "scout_pesquisas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scout_empresas" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "razao_social" TEXT,
    "website" TEXT,
    "dominio" TEXT,
    "chave_nome" TEXT NOT NULL,
    "pais" TEXT NOT NULL,
    "regiao" TEXT,
    "cidade" TEXT,
    "morada" TEXT,
    "setor" TEXT,
    "subsetor" TEXT,
    "descricao" TEXT,
    "tipo_empresa" TEXT,
    "vende_a" TEXT,
    "produtos" JSONB,
    "marcas" JSONB,
    "tipo_clientes" JSONB,
    "numero_lojas" INTEGER,
    "paises_operacao" JSONB,
    "dimensao" TEXT,
    "idioma" TEXT,
    "sinais_expansao" TEXT,
    "desconhecidos" JSONB,
    "motivo_descoberta" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'nova',
    "erro" TEXT,
    "pesquisa_id" TEXT,
    "duplicada_de_id" TEXT,
    "descoberta_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultima_verificacao" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scout_empresas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scout_contactos" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "nome" TEXT,
    "cargo" TEXT,
    "papel" TEXT NOT NULL DEFAULT 'geral',
    "email" TEXT,
    "telefone" TEXT,
    "pagina_contacto" TEXT,
    "perfil_publico" TEXT,
    "idioma" TEXT,
    "fonte" TEXT,
    "verificado_em" TIMESTAMP(3),
    "estado" TEXT NOT NULL DEFAULT 'por_verificar',
    "principal" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scout_contactos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scout_evidencias" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "oportunidade_id" TEXT,
    "tipo" TEXT NOT NULL DEFAULT 'site_oficial',
    "url" TEXT NOT NULL,
    "titulo" TEXT,
    "campo" TEXT,
    "facto" TEXT NOT NULL,
    "citacao" TEXT,
    "conclusao" TEXT NOT NULL DEFAULT 'facto',
    "confianca" TEXT,
    "publicada_em" TIMESTAMP(3),
    "recolhida_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scout_evidencias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scout_oportunidades" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "produto_id" TEXT NOT NULL,
    "necessidade" TEXT NOT NULL DEFAULT '',
    "sinais" JSONB NOT NULL DEFAULT '[]',
    "compatibilidade" INTEGER NOT NULL DEFAULT 0,
    "potencial" INTEGER NOT NULL DEFAULT 0,
    "momento" INTEGER NOT NULL DEFAULT 0,
    "confianca" TEXT NOT NULL DEFAULT 'baixa',
    "justificacao" TEXT NOT NULL DEFAULT '',
    "lacunas" JSONB NOT NULL DEFAULT '[]',
    "prioridade" TEXT NOT NULL DEFAULT 'por_avaliar',
    "estado" TEXT NOT NULL DEFAULT 'por_avaliar',
    "valor_estimado" DECIMAL(12,2),
    "motivo_valor" TEXT,
    "moeda" TEXT NOT NULL DEFAULT 'EUR',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scout_oportunidades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scout_mensagens" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "oportunidade_id" TEXT,
    "contacto_id" TEXT,
    "tipo" TEXT NOT NULL DEFAULT 'primeiro_contacto',
    "idioma" TEXT NOT NULL DEFAULT 'pt',
    "canal" TEXT NOT NULL DEFAULT 'email',
    "assunto" TEXT NOT NULL,
    "corpo" TEXT NOT NULL,
    "porque" TEXT NOT NULL DEFAULT '',
    "estado" TEXT NOT NULL DEFAULT 'rascunho',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aprovada_em" TIMESTAMP(3),
    "enviada_em" TIMESTAMP(3),

    CONSTRAINT "scout_mensagens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scout_interacoes" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "contacto_id" TEXT,
    "oportunidade_id" TEXT,
    "data_hora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tipo" TEXT NOT NULL,
    "canal" TEXT,
    "resumo" TEXT NOT NULL,
    "mensagem" TEXT,
    "resposta" TEXT,
    "resultado" TEXT,
    "valor_venda" DECIMAL(12,2),
    "moeda" TEXT,
    "proxima_acao" TEXT,
    "proxima_data" TIMESTAMP(3),
    "responsavel" TEXT,

    CONSTRAINT "scout_interacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scout_tarefas" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "empresa_id" TEXT,
    "oportunidade_id" TEXT,
    "pesquisa_id" TEXT,
    "prioridade" INTEGER NOT NULL DEFAULT 2,
    "estado" TEXT NOT NULL DEFAULT 'pendente',
    "automatica" BOOLEAN NOT NULL DEFAULT true,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "titulo" TEXT NOT NULL DEFAULT '',
    "resultado" TEXT,
    "limite" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "iniciada_em" TIMESTAMP(3),
    "concluida_em" TIMESTAMP(3),

    CONSTRAINT "scout_tarefas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scout_uso" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "tarefa_id" TEXT,
    "entrada" INTEGER NOT NULL,
    "saida" INTEGER NOT NULL,
    "pesquisas" INTEGER NOT NULL DEFAULT 0,
    "custo_eur" DOUBLE PRECISION NOT NULL,
    "ms" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scout_uso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scout_definicoes" (
    "chave" TEXT NOT NULL,
    "valor" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scout_definicoes_pkey" PRIMARY KEY ("chave")
);

-- CreateIndex
CREATE INDEX "scout_pesquisas_pais_regiao_setor_idx" ON "scout_pesquisas"("pais", "regiao", "setor");

-- CreateIndex
CREATE UNIQUE INDEX "scout_empresas_dominio_key" ON "scout_empresas"("dominio");

-- CreateIndex
CREATE INDEX "scout_empresas_chave_nome_idx" ON "scout_empresas"("chave_nome");

-- CreateIndex
CREATE INDEX "scout_empresas_pais_regiao_idx" ON "scout_empresas"("pais", "regiao");

-- CreateIndex
CREATE INDEX "scout_empresas_setor_idx" ON "scout_empresas"("setor");

-- CreateIndex
CREATE INDEX "scout_empresas_estado_idx" ON "scout_empresas"("estado");

-- CreateIndex
CREATE INDEX "scout_empresas_nome_idx" ON "scout_empresas"("nome");

-- CreateIndex
CREATE INDEX "scout_contactos_empresa_id_idx" ON "scout_contactos"("empresa_id");

-- CreateIndex
CREATE INDEX "scout_evidencias_empresa_id_idx" ON "scout_evidencias"("empresa_id");

-- CreateIndex
CREATE INDEX "scout_evidencias_oportunidade_id_idx" ON "scout_evidencias"("oportunidade_id");

-- CreateIndex
CREATE INDEX "scout_oportunidades_estado_prioridade_idx" ON "scout_oportunidades"("estado", "prioridade");

-- CreateIndex
CREATE INDEX "scout_oportunidades_produto_id_idx" ON "scout_oportunidades"("produto_id");

-- CreateIndex
CREATE UNIQUE INDEX "scout_oportunidades_empresa_id_produto_id_key" ON "scout_oportunidades"("empresa_id", "produto_id");

-- CreateIndex
CREATE INDEX "scout_mensagens_estado_idx" ON "scout_mensagens"("estado");

-- CreateIndex
CREATE INDEX "scout_interacoes_empresa_id_data_hora_idx" ON "scout_interacoes"("empresa_id", "data_hora");

-- CreateIndex
CREATE INDEX "scout_interacoes_tipo_idx" ON "scout_interacoes"("tipo");

-- CreateIndex
CREATE INDEX "scout_tarefas_estado_automatica_prioridade_created_at_idx" ON "scout_tarefas"("estado", "automatica", "prioridade", "created_at");

-- CreateIndex
CREATE INDEX "scout_tarefas_empresa_id_idx" ON "scout_tarefas"("empresa_id");

-- CreateIndex
CREATE INDEX "scout_uso_created_at_idx" ON "scout_uso"("created_at");

-- AddForeignKey
ALTER TABLE "scout_empresas" ADD CONSTRAINT "scout_empresas_pesquisa_id_fkey" FOREIGN KEY ("pesquisa_id") REFERENCES "scout_pesquisas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_contactos" ADD CONSTRAINT "scout_contactos_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "scout_empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_evidencias" ADD CONSTRAINT "scout_evidencias_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "scout_empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_evidencias" ADD CONSTRAINT "scout_evidencias_oportunidade_id_fkey" FOREIGN KEY ("oportunidade_id") REFERENCES "scout_oportunidades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_oportunidades" ADD CONSTRAINT "scout_oportunidades_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "scout_empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_oportunidades" ADD CONSTRAINT "scout_oportunidades_produto_id_fkey" FOREIGN KEY ("produto_id") REFERENCES "scout_produtos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_mensagens" ADD CONSTRAINT "scout_mensagens_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "scout_empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_mensagens" ADD CONSTRAINT "scout_mensagens_oportunidade_id_fkey" FOREIGN KEY ("oportunidade_id") REFERENCES "scout_oportunidades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_mensagens" ADD CONSTRAINT "scout_mensagens_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "scout_contactos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_interacoes" ADD CONSTRAINT "scout_interacoes_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "scout_empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_interacoes" ADD CONSTRAINT "scout_interacoes_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "scout_contactos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_interacoes" ADD CONSTRAINT "scout_interacoes_oportunidade_id_fkey" FOREIGN KEY ("oportunidade_id") REFERENCES "scout_oportunidades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_tarefas" ADD CONSTRAINT "scout_tarefas_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "scout_empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_tarefas" ADD CONSTRAINT "scout_tarefas_oportunidade_id_fkey" FOREIGN KEY ("oportunidade_id") REFERENCES "scout_oportunidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scout_tarefas" ADD CONSTRAINT "scout_tarefas_pesquisa_id_fkey" FOREIGN KEY ("pesquisa_id") REFERENCES "scout_pesquisas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

