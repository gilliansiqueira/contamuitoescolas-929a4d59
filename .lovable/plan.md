# Contas antecipadas: “Já foi paga” no Fluxo Diário

## O que você escolheu

- A equipe marca **“Já foi paga”** no próprio Fluxo Diário.
- A plataforma procura o pagamento no extrato e mostra sugestões, mas **nunca baixa uma conta automaticamente**.
- Sem o quadro separado “O que ainda falta pagar no mês” por enquanto.
- A conta prevista deixa de contar no saldo futuro; o pagamento que já está no extrato continua normalmente, sem duplicidade.

## Como vai funcionar

### 1. Abrir as contas de um dia

- Ao clicar em um dia do Fluxo Diário, abre uma janela com as contas a pagar previstas naquele dia.
- Cada conta mostra descrição, categoria, vencimento e valor.
- Dá para marcar uma conta ou selecionar várias e clicar em **“Já foi paga”**.
- No celular, o mesmo acesso fica disponível no cartão do dia.

### 2. Sugerir o pagamento encontrado no extrato

Para cada conta selecionada, a plataforma procura saídas realizadas na mesma empresa, respeitando estas condições:

- data próxima do vencimento, incluindo pagamentos antecipados;
- valor igual aparece primeiro; valores próximos são apenas possibilidades para conferência;
- categoria/item do modelo e descrição ajudam a ordenar as sugestões;
- uma saída já usada para quitar outra previsão não pode ser usada de novo;
- se houver mais de uma correspondência igualmente possível, a plataforma não escolhe sozinha.

A confirmação mostra, lado a lado, a conta prevista e a saída do extrato. A equipe pode trocar a sugestão ou escolher outra saída próxima antes de confirmar.

Quando o pagamento não estiver no extrato, será possível escolher **“Marcar sem localizar no extrato”**, com uma observação obrigatória explicando o motivo.

### 3. O que muda depois da confirmação

- A previsão marcada deixa de entrar no saldo projetado e no fechamento previsto.
- O Dashboard e as demais visões que usam a projeção oficial recebem a mesma retirada, evitando que uma tela mostre a conta e outra não.
- Nenhum lançamento do extrato é criado, apagado, reclassificado ou alterado.
- Nenhum valor realizado muda; somente a previsão que já foi paga deixa de ser cobrada de novo no futuro.
- A conta fica identificada como **“Paga”** na janela do dia, com a data e a saída vinculada quando houver.
- **“Desfazer”** devolve exatamente a mesma previsão ao cálculo, sem criar outro lançamento.

### 4. Manter os avisos coerentes

- O botão **“Já foi paga”** do Meu Dia passa a abrir essa mesma confirmação, para não ter dois significados diferentes.
- **“Agendado”** e **“Tirar aviso”** continuam apenas organizando os avisos, sem mexer nos valores.
- As marcações feitas antes desta mudança não passam a alterar cálculos retroativamente.

## Segurança e rastreabilidade

- Apenas a equipe pode marcar ou desfazer; o cliente somente visualiza o resultado.
- Cada confirmação registra quem fez, quando, empresa, conta, valor, vencimento e saída do extrato escolhida — ou a observação quando não houver vínculo.
- Cada desfazer também fica registrado.
- A gravação em lote e seu registro acontecem em uma única operação: se houver erro, nenhuma das contas selecionada fica marcada pela metade.
- A previsão original permanece guardada; a baixa é uma marcação reversível, não uma exclusão.
- Se a saída vinculada for removida junto com uma importação de extrato, a marcação de pago e sua auditoria não desaparecem silenciosamente.

## Conferência de Dourados

- Usar Dourados para revisar as sugestões reais de contas antecipadas e conferir o fechamento antes e depois de uma baixa confirmada.
- Não marcar todas as contas em massa sem correspondência: ambíguas ou sem pagamento identificado continuam previstas até a equipe decidir.
- Conferir que o pagamento realizado aparece uma única vez e que a previsão correspondente deixa de aparecer no saldo futuro.

## Detalhes técnicos

- `payable_acknowledgements`: acrescentar uma indicação própria de que aquela marcação retira a previsão do cálculo, com padrão desligado para preservar todos os registros antigos.
- Alterar a referência opcional à saída do extrato para preservar a marcação se o lançamento bancário for excluído; os dados do vínculo permanecem no registro de auditoria.
- Criar uma regra pura compartilhada para separar previsões pagas e sugerir pagamentos, reutilizando a janela e a comparação já existentes em `payableMatching.ts`, sem transformar sugestão em baixa automática.
- `useProjectedEntries`: continuar chamando `projectEntries` e aplicar depois somente a retirada das previsões expressamente marcadas como pagas. Assim `buildMonthMovement`, `computeSaldoFinal`, `remainingDayForecast` e `buildDailyRows` continuam sendo os únicos responsáveis pelos cálculos.
- Disponibilizar separadamente as previsões pagas apenas para a janela de conferência e o botão “Desfazer”; elas não entram nos totais.
- `useMyDay`: consumir a mesma separação para que contas pagas não continuem gerando aviso nem risco de caixa projetado.
- `DailyFlowTable`: acrescentar a janela do dia, seleção, confirmação, histórico da marcação e desfazer, inclusive no layout móvel.
- Invalidar as consultas dependentes após marcar ou desfazer para atualizar Fluxo Diário, Dashboard, Dados, Meu Dia e demais visões sem exigir recarregar a página.
- Nenhuma regra de receita, despesa, operação ou classificação será criada fora de `projectionEngine`, `ledgerEngine`, `classificationUtils` e `tipoMeta`.

## Verificações

- Conta antecipada encontrada no extrato: sai da previsão e o realizado permanece inalterado.
- Duas contas iguais: nenhuma sugestão é confirmada sozinha e a mesma saída não quita as duas.
- Várias contas marcadas juntas: o total retirado é exatamente a soma das selecionadas.
- Conta sem correspondência: exige observação e mantém rastreabilidade.
- Desfazer: restaura o valor e o fechamento anteriores.
- Marcações antigas de “Pago”, “Agendado” e “Tirar aviso”: não mudam nenhum cálculo se não tiverem a nova indicação.
- Cliente: não vê os botões de ação.
- Conferência visual na prévia, em computador e celular, usando uma empresa de teste para gravar e desfazer; em Dourados, revisar os dados reais sem fazer baixas automáticas.

## Ideia opcional, fora desta etapa

- Tratar pagamento em lote, quando várias contas previstas são pagas por uma única saída do extrato, com composição explícita da soma.
