# Mostrar o Stone ID inteiro na conciliação de cartões

## O que foi conferido hoje

- Quando a equipe sobe a planilha direto da Stone (`.csv` ou `.xlsx`), a plataforma já guarda o **Stone ID inteiro** (os 14 dígitos completos). Nos envios recentes da Stone (Vitória, Sinop, Manaus Centro, Salto, Praia da Costa, Dourados, Pinheirinho, Palmital e São Carlos), todos os códigos já estão salvos completos.
- O que faltava para a conciliação: ao abrir um depósito de cartão na aba **Movimentações** para dar baixa cartão por cartão, a tabela não mostra o **Stone ID** — por isso, para conferir o código e identificar o aluno, era preciso abrir a planilha fora da plataforma, onde o Excel abrevia o número em notação científica.

## O que vai mudar

1. **Stone ID inteiro direto na conciliação do depósito (aba Movimentações)**
   - Acrescentar a coluna **Stone ID** na tabela que abre cada depósito de cartão, exibindo todos os dígitos sem abreviação, com um clique para copiar o código e colar na busca do sistema escolar.
   - Os depósitos já enviados com planilha da Stone passam a mostrar o Stone ID automaticamente, sem precisar reenviar nada.

2. **Planilhas baixadas pela plataforma sempre com o número aberto**
   - No botão de baixar a planilha na aba **Cartões** e no botão **Lista pra escola** do controle Stone x Omni, garantir que a coluna de Stone ID (e demais códigos) saia gravada como texto e com largura suficiente para o Excel mostrar o número inteiro assim que o arquivo abrir, sem `###` nem notação científica.

## O que não muda

- Nenhum cálculo financeiro, receita, despesa ou saldo é alterado.
- Nenhuma baixa já feita e nenhuma planilha já enviada serão apagadas ou modificadas.
- A trava que impede gravar um arquivo já estragado pelo Excel (com notação científica) continua ativa.

## Detalhes técnicos

- **Banco de dados (migração):** atualizar `public.card_group_cards(_school uuid, _group uuid, _day date)` (drop + create mantendo `SECURITY DEFINER`, verificação `_card_team_ok(_school)` e `GRANT EXECUTE` para `authenticated` e `service_role`) para devolver também `nsu text` de `public.card_sheet_rows`.
- **Frontend:**
  - `src/hooks/useCardCoverage.ts`: incluir `nsu: string | null` em `GroupCard`.
  - `src/components/fluxo-bancario/CardDepositCards.tsx`: adicionar a coluna **Stone ID** na `CardsTable` em fonte monoespaçada, com botão para copiar o valor inteiro.
  - `src/lib/cardSheetExport.ts` (ou função pura em `src/lib/cardSheetParse.ts`): centralizar a formatação de planilhas `.xlsx` com células de código forçadas como texto (`t: 's'`) e largura mínima de coluna (`!cols`) para uso em `CardSheetsPanel.tsx` (`baixar`) e `CardControlPanel.tsx` (`exportSchool`).
- **Conferência:**
  - Teste unitário confirmando que a planilha `.xlsx` gerada preserva Stone IDs de 14 dígitos como texto (nunca número/notação científica) e define largura de coluna suficiente.
  - Conferência em consulta real de `card_group_cards` em um depósito da Stone para confirmar que o Stone ID completo é retornado.