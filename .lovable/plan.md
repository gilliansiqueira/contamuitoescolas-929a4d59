# Pendências de cartão: um lote, uma pendência

## Objetivo
Mostrar cada lote de cartões como **uma única pendência**, com o valor que ainda falta baixar. A flecha abre somente os cartões pendentes daquele lote, sem perder as baixas e justificativas já gravadas.

Exemplo:
- Total do lote: R$ 2.000,00.
- Baixado: R$ 400,00.
- Uma pendência de R$ 1.600,00.
- Ao abrir, aparecem somente os cartões que compõem os R$ 1.600,00.

## O que foi confirmado
- A lista de Pendências da Central já possui uma linha expansível por grupo, mas os totais da tela, das responsáveis, das empresas e dos dias ainda contam as linhas individuais dos cartões. Por isso o agrupamento não se reflete na quantidade de pendências.
- O título do lote na Central não mostra a bandeira; a aba Cartões já mostra bandeira, total, baixado e pendente.
- O controle individual atualmente aceita Stone e Rede e liga depósitos a cartões a partir de 18/12/2026, quando há correspondência segura entre extrato e planilha.
- A consulta atual encontrou 27 lotes ligados em São Carlos, 12 em Bairro Alto e 37 em Dourados. São números de lotes ligados, não necessariamente de lotes ainda pendentes.
- Manaus Centro, Pinheirinho e Sinop têm linhas recentes de recebimentos sem ligação; nessas empresas as linhas consultadas estão com situação “Aberto”. Essa situação não é aceita como recebimento pago. Isso confirma uma limitação dos dados, mas ainda não prova que seja a única causa de cada depósito sem ligação.
- A função de pendências ainda verifica somente Stone para identificar depósito sem planilha; a disponibilidade também precisa ser consistente para Rede.

## Alterações

### 1. Uma pendência por lote
- Usar a mesma identidade de lote nas quantidades e na lista, sem duplicar um grupo que cobre mais de um depósito.
- Contar lançamentos bancários comuns individualmente e cada lote de cartões uma vez.
- Mostrar a quantidade de cartões dentro do lote separadamente, sem chamá-la de quantidade de pendências.
- Aplicar essa apresentação aos resumos da Central e aos indicadores ligados à lista de pendências. Conferir também os resumos do Fluxo Bancário para que não mostrem o depósito inteiro como valor pendente quando há baixa parcial.

### 2. Linha clara e expansível
- Mostrar “Lote de cartões Visa — Stone”, data e conta quando essas informações forem confirmadas. Um grupo misto será identificado como “Bandeiras diversas”, sem inventar separação.
- Destacar o valor pendente; deixar total original e valor baixado como informações secundárias.
- Flecha visível para abrir e fechar.
- Dentro, mostrar apenas cartões não baixados, inclusive os justificados ainda sem baixa, com código inteiro, final corretamente identificado, valor, motivo e observação.
- Disponibilizar atalho para abrir o lote em Movimentações e continuar a baixa.
- Manter a mesma identificação e os mesmos valores na aba Cartões.

### 3. Disponibilidade por empresa
- Conferir todas as empresas com planilhas Stone ou Rede, cruzando situação, data, depósitos e grupos ligados.
- Explicar na tela quando faltam planilha de recebimentos, extrato correspondente, período atendido ou correspondência segura.
- Nas empresas com planilha marcada como “Aberto”, conferir os arquivos guardados e os campos originais antes de concluir se houve leitura incorreta ou se o arquivo realmente não comprova pagamento.
- Corrigir a leitura apenas se o arquivo comprovar o status; nunca transformar “Aberto” em “Pago” só para fazer o lote aparecer.
- Corrigir a indicação de ausência de planilha para tratar Stone e Rede de forma consistente.
- Não forçar ligações por coincidência de valor e não ampliar automaticamente para outras maquininhas ou para datas anteriores a 18/12/2026.

## Preservação das regras
- Nenhuma mudança em receitas, despesas, saldo ou motores financeiros.
- Baixa continua registrada por cartão e preservada em reenvios.
- Justificado continua no valor pendente até a baixa, conforme a regra existente.
- Fechamento do dia continua verificando todos os cartões sem baixa ou justificativa; agrupar a apresentação não pode liberar um dia incompleto.
- Empresas e carteiras continuam respeitando as permissões atuais.

## Verificação
- Testar o exemplo de R$ 2.000,00 / R$ 400,00 / R$ 1.600,00, com uma pendência e somente os cartões restantes ao expandir.
- Testar lote com vários depósitos, mistura com lançamentos comuns, filtros e lote totalmente baixado.
- Conferir São Carlos e Bairro Alto em Pendências, Movimentações e Cartões.
- Conferir uma empresa com linhas “Aberto” para validar que a tela informa o motivo sem criar uma baixa indevida.
- Exercitar a baixa em teste controlado, sem mudar cartões reais para verificar a tela.

## Detalhes técnicos
- Centralizar a identidade e a contagem de unidades de pendência em um helper de apresentação com testes, reaproveitado pelos resumos.
- Revisar `CardLotRow`, `ReconciliationBacklog`, os contadores da `ManagementCenter`, `CardPendingList` e os resumos de `FluxoBancario`/`BankTransactionsTable`.
- Usar `card_pending_cards`, o backlog e os registros de baixa existentes como fonte; adicionar metadados de bandeira/forma somente onde necessário.
- Se a correção exigir mudança nas funções da Lovable Cloud, fazê-la por migration, mantendo as verificações de acesso e a semântica de `recon_pending_items`/`close_recon_day`.

## Dependências
Se um arquivo não comprovar pagamento ou faltar extrato/planilha correspondente, a correção daquela ligação dependerá do arquivo correto. A plataforma deve mostrar isso claramente, em vez de aparentar que o controle não existe para a empresa.
