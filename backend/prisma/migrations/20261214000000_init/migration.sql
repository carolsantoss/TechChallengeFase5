-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CLIENTE', 'ANALISTA');

-- CreateEnum
CREATE TYPE "CreditModality" AS ENUM (
  'EMPRESTIMO_PESSOAL',
  'CREDITO_CONSIGNADO',
  'FINANCIAMENTO_VEICULO',
  'AUMENTO_LIMITE_CARTAO',
  'CAPITAL_GIRO_MEI',
  'CREDITO_GARANTIA_IMOVEL',
  'ANTECIPACAO_FGTS'
);

-- CreateEnum
CREATE TYPE "RiskLevel" AS ENUM ('BAIXO', 'MEDIO', 'ALTO');

-- CreateEnum
CREATE TYPE "CreditStatus" AS ENUM (
  'SOLICITADA',
  'EM_ANALISE',
  'PENDENTE_DOCUMENTACAO',
  'APROVADA',
  'REPROVADA',
  'CONTRATADA',
  'CANCELADA'
);

-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('IDENTIDADE', 'RENDA', 'COMPLEMENTAR');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "cpf" VARCHAR(11) NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'CLIENTE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_requests" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "analyst_id" UUID,
    "modality" "CreditModality" NOT NULL,
    "purpose" TEXT NOT NULL,
    "requested_amount_cents" BIGINT NOT NULL,
    "installments" INTEGER NOT NULL,
    "monthly_income_cents" BIGINT NOT NULL,
    "estimated_interest_rate" DECIMAL(6,4) NOT NULL,
    "estimated_installment_cents" BIGINT NOT NULL,
    "total_cost_cents" BIGINT NOT NULL,
    "income_commitment_ratio" DECIMAL(5,4) NOT NULL,
    "income_commitment_alert" BOOLEAN NOT NULL,
    "risk_level" "RiskLevel",
    "status" "CreditStatus" NOT NULL DEFAULT 'SOLICITADA',
    "approved_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "credit_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proposals" (
    "id" UUID NOT NULL,
    "credit_request_id" UUID NOT NULL,
    "approved_amount_cents" BIGINT,
    "monthly_interest_rate" DECIMAL(6,4),
    "installments" INTEGER,
    "installment_amount_cents" BIGINT,
    "total_cost_cents" BIGINT,
    "rejection_reason" TEXT,
    "decided_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attachments" (
    "id" UUID NOT NULL,
    "credit_request_id" UUID NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "doc_type" "DocumentType" NOT NULL,
    "storage_key" TEXT NOT NULL,
    "original_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comments" (
    "id" UUID NOT NULL,
    "credit_request_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "status_history" (
    "id" UUID NOT NULL,
    "credit_request_id" UUID NOT NULL,
    "previous_status" "CreditStatus",
    "new_status" "CreditStatus" NOT NULL,
    "changed_by_id" UUID,
    "changed_by_label" TEXT NOT NULL,
    "observation" TEXT,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_cpf_key" ON "users"("cpf");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "credit_requests_client_id_idx" ON "credit_requests"("client_id");

-- CreateIndex
CREATE INDEX "credit_requests_analyst_id_idx" ON "credit_requests"("analyst_id");

-- CreateIndex
CREATE INDEX "credit_requests_status_idx" ON "credit_requests"("status");

-- CreateIndex
CREATE INDEX "credit_requests_modality_idx" ON "credit_requests"("modality");

-- CreateIndex
CREATE INDEX "credit_requests_risk_level_idx" ON "credit_requests"("risk_level");

-- CreateIndex
CREATE INDEX "credit_requests_expires_at_idx" ON "credit_requests"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "proposals_credit_request_id_key" ON "proposals"("credit_request_id");

-- CreateIndex
CREATE INDEX "attachments_credit_request_id_idx" ON "attachments"("credit_request_id");

-- CreateIndex
CREATE INDEX "comments_credit_request_id_idx" ON "comments"("credit_request_id");

-- CreateIndex
CREATE INDEX "status_history_credit_request_id_idx" ON "status_history"("credit_request_id");

-- CreateIndex
CREATE INDEX "status_history_changed_at_idx" ON "status_history"("changed_at");

-- AddForeignKey
ALTER TABLE "credit_requests" ADD CONSTRAINT "credit_requests_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_requests" ADD CONSTRAINT "credit_requests_analyst_id_fkey" FOREIGN KEY ("analyst_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_credit_request_id_fkey" FOREIGN KEY ("credit_request_id") REFERENCES "credit_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_credit_request_id_fkey" FOREIGN KEY ("credit_request_id") REFERENCES "credit_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_credit_request_id_fkey" FOREIGN KEY ("credit_request_id") REFERENCES "credit_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_history" ADD CONSTRAINT "status_history_credit_request_id_fkey" FOREIGN KEY ("credit_request_id") REFERENCES "credit_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_history" ADD CONSTRAINT "status_history_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Immutability Trigger on status_history: block any UPDATE or DELETE
CREATE OR REPLACE FUNCTION prevent_status_history_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'status_history is immutable: % operations are forbidden', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_status_history_immutable
BEFORE UPDATE OR DELETE ON "status_history"
FOR EACH ROW
EXECUTE FUNCTION prevent_status_history_mutation();
