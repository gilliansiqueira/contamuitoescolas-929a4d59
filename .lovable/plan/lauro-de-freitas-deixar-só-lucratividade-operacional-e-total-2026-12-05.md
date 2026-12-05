# Lauro de Freitas: deixar só Lucratividade Operacional e Total

## O que foi encontrado
- Lauro tem 4 indicadores automáticos: Operacional, Total e duas cópias de "Lucratividade com receita integral" (criadas em 07/11, ambas com −55,08% em outubro).
- A cópia nasce sozinha: ao abrir o Dashboard, a plataforma cria o indicador integral sempre que a empresa tem receita integral preenchida (Lauro tem R$ 35.809,10 em outubro). Duas telas abertas ao mesmo tempo criaram duas cópias. Portão tem a mesma duplicação.

## O que será feito
1. Remover de Lauro os dois indicadores "com receita integral" e seus valores. Operacional e Total ficam como estão.
2. Manter a receita integral de outubro gravada (R$ 35.809,10). Ela continua aparecendo no quadro de receita integral do Dashboard, mas não vira mais indicador.
3. Fazer a plataforma parar de criar sozinha o indicador integral. Ela só calcula esse indicador nas empresas que já o têm (BH, Foz, Ourinhos, Piracicaba, Sinop, Portão). Assim, apagar o indicador resolve de vez.
4. Impedir duplicatas: cada empresa pode ter no máximo um indicador de cada tipo de lucratividade. Antes disso, remover a cópia repetida de Portão (os valores são iguais), deixando um indicador integral só.

## Detalhes técnicos
- Dados: DELETE em kpi_values e kpi_definitions para deee405d-… e c3e80974-… (Lauro). Em Portão, manter a definição lucro_integral mais antiga e apagar a outra junto com seus valores.
- `src/hooks/useAutoProfitability.ts`: remover o bloco que insere a definição lucro_integral (linhas ~94-100).
- Migration: índice único parcial em kpi_definitions(school_id, auto_key) where auto_key is not null.
- Atualizar o AGENTS.md (regra da lucratividade automática): o indicador integral não é criado automaticamente.
- Conferir no Dashboard de Lauro que aparecem só os dois indicadores.
