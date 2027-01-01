# Aviso com confirmação antes de importar

## Objetivo
Permitir que a equipe confirme uma importação quando a dúvida for apenas o nome da empresa, sem precisar interromper o envio nem remover as proteções de conta e maquininha.

## Comportamento
- Manter o reconhecimento de Bairro Alto = AMEC.
- Quando o nome apontar para outra empresa, mostrar antes de gravar:

> Este extrato não parece pertencer à empresa “Bairro Alto / AMEC”. Pelo nome, parece ser da empresa “Manaus Centro”. Pode conferir e confirmar que realmente pertence a “Bairro Alto / AMEC” antes de subir?

- Para planilhas, usar “Esta planilha” na mesma mensagem.
- Oferecer **Voltar e conferir** e **Tenho certeza, confirmar e subir**.
- Cancelar não grava nada. Confirmar prossegue com a conferência e as demais validações normais.
- A confirmação vale somente para aquele arquivo e empresa selecionada. Trocar arquivo ou destino exige nova confirmação.
- Não cadastrar apelidos automaticamente nem mudar a empresa sugerida com base nessa confirmação.
- Se a empresa sugerida for restrita, não revelar seu nome a quem não tem acesso.

## Proteções preservadas
A confirmação libera apenas divergência de nome. Banco/conta, CNPJ ou código de maquininha comprovadamente pertencentes a outra empresa continuam impedindo o envio. Também permanecem as validações de leitura, valores, período, duplicidades e tipo de relatório.

## Implementação
1. Substituir a recusa por nome no envio de extratos por um resultado de conferência que peça confirmação, tanto na prévia quanto no envio final.
2. Adaptar o envio de planilhas para pedir a mesma confirmação em vez de desabilitar definitivamente a gravação por nome.
3. Registrar quem confirmou, quando, arquivo, empresa escolhida e divergência encontrada. O servidor deve validar a confirmação vinculada ao arquivo e destino; não aceitar uma liberação geral.
4. Atualizar os textos de orientação para distinguir suspeita por nome de identificação comprovada de outra conta ou maquininha.

## Detalhes técnicos
- A leitura do código confirmou recusa por nome em `bank-statement-import/index.ts`, em `CardSheetsPanel.tsx` e no gatilho `card_company_alias_guard`.
- Ajustar os três caminhos juntos: alterar somente a tela deixaria a planilha recusada na gravação.
- Usar migration para adaptar a validação do gatilho e persistir a confirmação ligada ao envio; manter permissões existentes, acesso por empresa e auditoria.
- Manter `school_alias_check` e a comparação exata normalizada; não introduzir semelhança aproximada.
- Não alterar motores financeiros, conciliações ou arquivos já importados.

## Verificação
- AMEC em Bairro Alto: reconhece normalmente, sem aviso de outra empresa.
- Divergência só pelo nome: aviso, cancelamento sem gravação e confirmação aceita em extrato e planilha.
- Confirmação não pode ser reutilizada após troca de arquivo ou empresa.
- Conta/CNPJ/maquininha de outra empresa: continua recusado mesmo com confirmação por nome.
- Conferir auditoria, testes das regras, telas e compilação antes de publicar.
