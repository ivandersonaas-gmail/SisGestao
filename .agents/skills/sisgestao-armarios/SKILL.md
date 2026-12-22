---
name: sisgestao-armarios
description: Governança SDD e TDD para manutenção e evolução dos Armários Dinâmicos do SisGestão sem vibe coding e sem regressões.
---

# Skill: SisGestão — Armários Dinâmicos

## Trigger
Ativar sempre que houver alteração em classificação de armários, transferência de processos entre armários, contagem do armário ou configuração de tipos de processo.

## Contexto Obrigatório
Antes de qualquer edição, ler:
1. `specs/armarios/RULES.md`
2. `specs/armarios/DATABASE_SCHEMA.md`
3. `specs/armarios/TESTS_SPEC.md`

## Regras
- **DEVE** manter `specs/armarios/*` sincronizados quando regras de classificação ou schema mudarem.
- **DEVE** executar `node --test tests/armarioClassifier.test.mjs`, `npm run build` e `npx eslint` após qualquer mudança.
- **DEVE** garantir fallback gracioso caso `armarios`, `armario_id` ou `default_armario_id` não existam no banco.
- **NUNCA** alterar `processes_view` nem remover colunas/assinaturas existentes.
- **NUNCA** modificar testes em `tests/armarioClassifier.test.mjs` para forçar aprovação sem aprovação humana explícita.
- **NUNCA** expor chaves de `.env.local` ou commitar planilhas temporárias.

## Fluxo de Execução
1. Verificar spec afetada em `specs/armarios/`.
2. Escrever ou ajustar teste primeiro (Red).
3. Implementar alteração mínima e isolada (Green).
4. Rodar suíte de testes, build e lint.
5. Submeter diff a revisão independente contra `RULES.md`.
