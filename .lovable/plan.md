# São Carlos: saídas previstas de 26/11 a 17/12 sumiram

## O que aconteceu (conferido nos dados)

- Em 02/12 foram enviados dois arquivos de Contas a Pagar de São Carlos ("contas_a_pagar-2026-12-02.xlsx", 1.021 e 389 registros). Eles aparecem no registro de ações, mas **não existem mais no histórico de envios**, nem os lançamentos deles. Ou seja: foram excluídos pelo botão "Excluir upload". Essa exclusão hoje não fica registrada, então não consigo dizer quem excluiu nem a hora.
- Em 17/12 às 16:52 entrou "contas_a_pagar-2026-12-17.xlsx" (1.031 registros). Esse arquivo só traz contas em aberto, com vencimento de **18/12 em diante**.
- Resultado: hoje a previsão de saídas de São Carlos vai até 25/11 e recomeça em 18/12. O período de **26/11 a 17/12 ficou sem nenhuma saída prevista**.
- Entradas previstas (Sponte, cartões, cheques) e o realizado do banco estão íntegros.

## Por que a pergunta "substituir" às vezes não aparece

Encontrei três situações no funcionamento atual:

1. A pergunta só aparece se ainda existir previsão antiga daquele tipo. Quando alguém exclui o envio antigo antes de subir o novo, não sobra nada para substituir, o arquivo sobe direto e os dias já passados ficam vazios (o arquivo novo só tem contas em aberto).
2. Se a consulta que confere a previsão antiga falhar (queda de internet, por exemplo), a plataforma segue como se não existisse nada e sobe direto, sem avisar.
3. Depois das 21h a plataforma considera que "hoje" já é o dia seguinte, e a data sugerida para substituir fica um dia à frente.

O registro de ações também não diferencia "a pergunta não apareceu" de "escolheram Somar" — por isso não dá para afirmar qual das três ocorreu em cada caso de outras empresas.

## O que vou fazer

### 1. Recuperar São Carlos
- Preciso do arquivo de Contas a Pagar de 02/12 (ou um relatório do Sponte com os vencimentos de 26/11 a 17/12, incluindo as contas já pagas).
- Importo **somente os dias 26/11 a 17/12** como previsão, com envio rastreável no histórico, sem tocar no que entrou em 17/12 nem no realizado do banco.
- Confiro no Fluxo Diário que os totais do período batem com o arquivo.

### 2. A pergunta passa a aparecer sempre
- Todo envio de Contas a Pagar, Cheques e Cartões mostra a tela de confirmação, mesmo sem previsão antiga, informando quantas previsões existem e de que data até que data o arquivo novo cobre.
- Se a conferência da previsão antiga falhar, o envio é interrompido com mensagem de erro em vez de subir direto.
- A data de "hoje" passa a seguir o horário de Brasília.

### 3. Excluir envio com aviso claro
- Antes de excluir, a tela mostra quantos lançamentos serão apagados, o período e quantos são de dias já passados, com o aviso: "para atualizar a previsão, envie o arquivo novo e escolha Substituir — não é preciso excluir o antigo".
- Toda exclusão fica registrada (quem, quando, arquivo, quantidade e período).

### 4. Registro completo
- Cada envio grava a opção escolhida (Somar, Substituir a partir de, Substituir tudo) e quantas previsões saíram, inclusive quando foi zero.

## Detalhes técnicos
- `src/components/FileUpload.tsx`: `handleConfirm` abre sempre o diálogo para `PROJECTION_REPLACE_TYPES`; tratar `error` da consulta de contagem (hoje ignorado) e abortar; `performImport` grava a opção e `removedCount` no `audit_log`.
- `src/lib/projectionReplace.ts`: função `todayInSaoPaulo()` usada no piso de corte e no `min` do campo de data; teste em `src/test` (23h de Brasília continua no mesmo dia; regra de corte existente inalterada).
- `src/components/UploadHistory.tsx` + `useDeleteUpload`: contagem e período antes de excluir; gravação em `audit_log` (ação `upload_excluido`).
- Carga de São Carlos: novo `upload_records` (tipo `contas_pagar`) + `financial_entries` projetado, datas 2026-11-26..2026-12-17, com `origem_upload_id`, `source_kind`, `source_file`, `imported_at`; linhas fora do intervalo registradas em `import_audits`.
- Nenhuma mudança em projectionEngine, ledgerEngine, classificationUtils ou tipoMeta.

## Ideia opcional
- Guardar por 30 dias uma cópia dos lançamentos de um envio excluído, com botão "Desfazer exclusão".
