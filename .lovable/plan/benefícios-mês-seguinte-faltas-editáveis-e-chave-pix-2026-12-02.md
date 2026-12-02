# Benefícios: mês seguinte, faltas editáveis e chave PIX

## Como está hoje (conferido no código)
A tela de Benefícios usa um único mês para tudo: ao escolher "novembro", ela pega os dias úteis de novembro **e** as faltas/atestados de novembro. Ou seja, ainda **não** segue a regra de vocês (pagar o mês seguinte descontando as faltas do mês anterior).

## O que muda
1. **Mês de pagamento**: o seletor passa a ser o mês dos benefícios (ex.: dezembro). Dias úteis = dezembro; faltas e atestados = novembro (vindos do Ponto). O texto explicativo diz "Faltas de novembro descontadas nos benefícios de dezembro". A tela abre no mês atual.
2. **Faltas editáveis**: as colunas Faltas e Atestados viram campos. Se você mudar (ex.: 2 → 0 para não descontar), o valor fica salvo só para aquela pessoa naquele mês, aparece destacado com o valor original do Ponto ao lado e um botão para voltar ao do Ponto. VR, VT e PIX recalculam na hora.
3. **Chave PIX por funcionária**: nova coluna "Chave PIX" na tabela, salva no cadastro fixo de cada pessoa (vale para todos os meses). Entra também no "Copiar PIX" e no arquivo baixado.

## Detalhes técnicos
- `team_benefit_month`: nova coluna `ausencias_override jsonb default '{}'` ({external_id: {faltas, atestados}}), mesma RLS da tabela.
- `team_payroll_defaults`: nova coluna `chave_pix text` (nullable), mesma RLS.
- `BenefitsTab.tsx`: `useTeamTime(mesAnterior)` para faltas; `businessDays(mes)` para dias; override aplicado antes de `computeBenefits`; desligadas: dias até a data de saída no mês de pagamento.
- Teste em `src/test`: faltas do mês anterior descontam o mês de pagamento; override zera o desconto.
- AGENTS.md (teamTime): registrar a regra mês seguinte/faltas do anterior.
- Meses já salvos (ex.: novembro com líquidos preenchidos) continuam gravados; só a leitura das faltas passa a vir do mês anterior.
