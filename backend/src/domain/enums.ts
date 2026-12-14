export type UserRole = 'CLIENTE' | 'ANALISTA';

export type CreditModality =
  | 'EMPRESTIMO_PESSOAL'
  | 'CREDITO_CONSIGNADO'
  | 'FINANCIAMENTO_VEICULO'
  | 'AUMENTO_LIMITE_CARTAO'
  | 'CAPITAL_GIRO_MEI'
  | 'CREDITO_GARANTIA_IMOVEL'
  | 'ANTECIPACAO_FGTS';

export type RiskLevel = 'BAIXO' | 'MEDIO' | 'ALTO';

export type CreditStatus =
  | 'SOLICITADA'
  | 'EM_ANALISE'
  | 'PENDENTE_DOCUMENTACAO'
  | 'APROVADA'
  | 'REPROVADA'
  | 'CONTRATADA'
  | 'CANCELADA';

export type DocumentType = 'IDENTIDADE' | 'RENDA' | 'COMPLEMENTAR';
