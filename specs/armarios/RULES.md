# Regras de Domínio e Invariantes — Armários Dinâmicos (`RULES.md`)

- **R1 (Classificação Residencial):** Tipos residenciais e correlatos (`Licença para Construção`, `Habite-se`, `Alteração de Tit. e/ou Projeto Aprovado`, `Alteração de Tit. e/ou Projeto Aprovado com Habite-se`, `Demolição`, `Reforma e Ampliação`, `Levantamento Cadastral`, `Empreendimento Multifamiliar`) pertencem por padrão ao armário `residencial`.
- **R2 (Classificação Comercial e Urbanismo):** Projetos comerciais (`%Comercial%`), empreendimentos `Acima de 400m²`, loteamentos, condomínios, `Desmembramento`, `Remembramento`, `Retificação Territorial`, `Anuência de Uso de Solo`, `Antenas`, `Lançamento de Área em Perímetro Urbano`, `Ato de Aprovação`, `TVO`, `Licença Construção Drenagem` e `Outro` pertencem por padrão ao armário `comercial_urbanismo`.
- **R3 (Precedência de Classificação):** A definição do armário de um processo segue estritamente a ordem:
  1. `process.armario_id` explícito (desde que corresponda a um armário ativo);
  2. `process_types.default_armario_id` configurado para o `process.type` (desde que ativo);
  3. Heurística determinística por nome do tipo (`classifyTypeHeuristic`);
  4. Primeiro armário ativo disponível como fallback seguro.
- **R4 (Detecção de Processos Parados):** Processos no armário há mais de `30` dias (calculado a partir de `updated_at || created_at`) devem ser sinalizados como estagnados/parados para visibilidade de falsos positivos.
- **R5 (Conservação Exata da Contagem):** A soma das contagens individuais de todos os armários retornada por `groupProcessesByArmario` deve ser estritamente igual ao total de processos recebidos (`processes.length`), sem perda nem duplicação.
- **R6 (Banco Aditivo e Zero Quebra):** Nenhuma coluna ou view existente (`processes_view`) pode ser removida ou alterada de forma destrutiva.
- **R7 (Degradação Graciosa / Zero Tela Branca):** Se `armarios`, `processes.armario_id` ou `process_types.default_armario_id` ainda não existirem no Supabase, a aplicação deve operar normalmente usando `DEFAULT_ARMARIOS` e a heurística local sem lançar exceções não tratadas.
