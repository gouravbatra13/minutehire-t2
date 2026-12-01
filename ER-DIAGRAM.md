# Entity-Relationship Diagram — MinuteHire Task 2

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : "owns"
    USERS ||--o{ CONVERSATIONS : "starts"
    USERS ||--o{ ACTIVITY_LOGS : "generates"
    CONVERSATIONS ||--o{ MESSAGES : "contains"
    CONVERSATIONS ||--o{ ACTIVITY_LOGS : "tracks"

    USERS {
        varchar(36) id PK
        varchar(120) name
        varchar(180) email UK
        varchar(255) password
        enum role "ADMIN | TEACHER | STUDENT"
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    REFRESH_TOKENS {
        varchar(36) id PK
        varchar(36) userId FK
        varchar(255) tokenHash
        datetime expiresAt
        datetime revokedAt "nullable"
        datetime createdAt
    }

    CONVERSATIONS {
        varchar(36) id PK
        varchar(36) userId FK
        enum role "ADMIN | TEACHER | STUDENT"
        varchar(255) title
        datetime createdAt
        datetime updatedAt
    }

    MESSAGES {
        varchar(36) id PK
        varchar(36) conversationId FK
        enum sender "USER | AI"
        text content
        datetime createdAt
    }

    ACTIVITY_LOGS {
        varchar(36) id PK
        varchar(36) userId FK
        varchar(36) conversationId FK "nullable"
        enum role "ADMIN | TEACHER | STUDENT"
        text userRequest
        text aiResponse "nullable"
        enum status "SUCCESS | FAILED"
        text errorMessage "nullable"
        datetime createdAt
    }
```

## Relationships Summary
- **`users` → `refresh_tokens` (1:N)**: Each user can hold multiple refresh token records (supports rotation, revocation, and reuse detection). Cascade delete.
- **`users` → `conversations` (1:N)**: Each student or teacher owns their own AI conversations. Cascade delete.
- **`conversations` → `messages` (1:N)**: Every conversation stores ordered `USER` and `AI` messages. Cascade delete.
- **`users` → `activity_logs` (1:N)**: Every AI interaction generates an audit log tied to the authenticated user. Cascade delete.
- **`conversations` → `activity_logs` (1:N)**: Each activity log references its associated conversation (`SET NULL` if conversation is deleted).
