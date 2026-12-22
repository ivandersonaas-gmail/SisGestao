# Especificação de Testes (`TESTS_SPEC.md`)

## Casos de Teste Obrigatórios (`tests/armarioClassifier.test.mjs`)

- **CT-001 (Vinculado a R1):** `classifyTypeHeuristic` classifica todos os tipos residenciais/correlatos (incluindo `Licença para Construção`, `Habite-se`, `Demolição`, `Reforma e Ampliação`, `Levantamento Cadastral`, `Alteração de Tit. e/ou Projeto Aprovado`, `Empreendimento Multifamiliar`) como `residencial`.
- **CT-002 (Vinculado a R2):** `classifyTypeHeuristic` classifica tipos comerciais (`Comercial`), `Acima de 400m²`, loteamentos, condomínios, `Desmembramento`, `Remembramento`, `Retificação Territorial`, `Anuência de Uso de Solo`, `Antenas`, `TVO`, `Drenagem` e `Outro` como `comercial_urbanismo`.
- **CT-003 (Vinculado a R3):** `resolveProcessArmarioId` prioriza `proc.armario_id` válido sobre `process_types.default_armario_id` e sobre a heurística.
- **CT-004 (Vinculado a R3):** Quando `proc.armario_id` é nulo ou aponta para armário inexistente, `resolveProcessArmarioId` usa `default_armario_id` do tipo; se também ausente, usa `classifyTypeHeuristic`; se ainda não houver correspondência nos armários ativos, faz fallback para o primeiro armário ativo.
- **CT-005 (Vinculado a R4):** `isStaleInArmario` identifica processos com mais de 30 dias usando `updated_at || created_at` e retorna `false` para processos recentes ou sem data válida.
- **CT-006 (Vinculado a R5):** `groupProcessesByArmario` agrupa processos pelos armários ativos mantendo `soma(contagens) === processes.length` e preservando todos os processos sem perda ou duplicação.
- **CT-007 (Vinculado a R7):** Mesmo com `armarios` vazio/nulo ou `processTypes` vazio/nulo, as funções não lançam exceções e utilizam `DEFAULT_ARMARIOS` com segurança.
