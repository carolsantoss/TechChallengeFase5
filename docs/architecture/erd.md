# Modelo de Dados (ERD) — Libera Aí

```mermaid
erDiagram
  USERS ||--o{ CREDIT_REQUESTS : "client_id (solicita)"
  USERS ||--o{ CREDIT_REQUESTS : "analyst_id (analisa)"
  USERS ||--o{ PROPOSALS : "decided_by_id (decide)"
  USERS ||--o{ ATTACHMENTS : "uploaded_by_id (envia)"
  USERS ||--o{ COMMENTS : "author_id (comenta)"
  USERS ||--o{ STATUS_HISTORY : "changed_by_id (altera)"

  CREDIT_REQUESTS ||--o| PROPOSALS : "credit_request_id"
  CREDIT_REQUESTS ||--o{ ATTACHMENTS : "credit_request_id"
  CREDIT_REQUESTS ||--o{ COMMENTS : "credit_request_id"
  CREDIT_REQUESTS ||--o{ STATUS_HISTORY : "credit_request_id"

  USERS {
    uuid id PK
    string name
    varchar11 cpf UK
    string email UK
    string password_hash
    enum role "CLIENTE | ANALISTA"
    datetime created_at
  }

  CREDIT_REQUESTS {
    uuid id PK
    uuid client_id FK
    uuid analyst_id FK
    enum modality
    string purpose
    bigint requested_amount_cents
    int installments
    bigint monthly_income_cents
    decimal estimated_interest_rate
    bigint estimated_installment_cents
    bigint total_cost_cents
    decimal income_commitment_ratio
    boolean income_commitment_alert
    enum risk_level "BAIXO | MEDIO | ALTO"
    enum status
    datetime approved_at
    datetime expires_at
    datetime created_at
    datetime updated_at
  }

  PROPOSALS {
    uuid id PK
    uuid credit_request_id UK
    bigint approved_amount_cents
    decimal monthly_interest_rate
    int installments
    bigint installment_amount_cents
    bigint total_cost_cents
    text rejection_reason
    uuid decided_by_id FK
    datetime created_at
  }

  ATTACHMENTS {
    uuid id PK
    uuid credit_request_id FK
    uuid uploaded_by_id FK
    enum doc_type "IDENTIDADE | RENDA | COMPLEMENTAR"
    string storage_key
    string original_name
    string mime_type
    int size_bytes
    datetime created_at
  }

  COMMENTS {
    uuid id PK
    uuid credit_request_id FK
    uuid author_id FK
    text content
    datetime created_at
  }

  STATUS_HISTORY {
    uuid id PK
    uuid credit_request_id FK
    enum previous_status
    enum new_status
    uuid changed_by_id FK
    string changed_by_label
    text observation
    datetime changed_at
  }
```
