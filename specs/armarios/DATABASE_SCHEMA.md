# Especificação de Esquema Aditivo (`DATABASE_SCHEMA.md`)

## 1. Tabela `public.armarios`
Armazena os armários dinâmicos e renomeáveis do setor.
- `id` (`text`, PK): identificador estável (ex.: `'residencial'`, `'comercial_urbanismo'`, ou slug gerado).
- `name` (`text`, NOT NULL): nome exibido nas abas e relatórios (editável via interface).
- `description` (`text`, default `''`): descrição do escopo do armário.
- `color` (`text`, default `'#185FA5'`): cor hexadecimal da aba/badge.
- `sort_order` (`integer`, default `1`): ordenação das abas.
- `active` (`boolean`, default `true`): flag de ativação lógica.
- `created_at` / `updated_at` (`timestamptz`).

## 2. Alteração aditiva em `public.process_types`
- `default_armario_id` (`text`, nullable, FK `public.armarios(id)`): armário padrão para novos processos desse tipo.

## 3. Alteração aditiva em `public.processes`
- `armario_id` (`text`, nullable, FK `public.armarios(id)`): armário atual do processo quando transferido manualmente ou fixado.
- Índice: `idx_processes_armario_id` em `public.processes(armario_id)`.

## 4. Restrição de Compatibilidade
- `public.processes_view` **não deve ser alterada** para evitar impacto em `ProcessDetail`, `PerformanceAnalytics` e demais módulos.
