# Proteção de destino de extratos

## Regra atual (decisão da proprietária, 01/01/2027)
Divergências de banco, agência, conta, titular ou nome explícito da empresa geram uma tela de aviso com **Voltar e conferir** e **Estou ciente, continuar**. A confirmação vale para o arquivo/destino atual, não aprende identidade divergente nem transfere maquininha. Uma sugestão de conta só troca o destino quando a pessoa escolhe.

Permissões, conta ativa/não virtual e vínculo da conta com a empresa continuam obrigatórios. Arquivo de cartões vai para Cartões com o mesmo arquivo, nunca vira movimentação bancária. Valores inválidos, arquivo ilegível e OCR que não fecha com o saldo impresso continuam protegidos.

Cobertura usa a união dos períodos enviados por conta; dia sem movimento não prova falta de extrato. Diferença de saldo compara a mesma data e mantém as regras de aplicação e duplicidade existentes. Os avisos ficam no histórico do envio com pessoa/momento da conferência; continuar não significa saldo ou identidade conferidos.

Todos os formatos e rotinas anteriores continuam: OFX, CSV, Excel, PDF de texto, PDF com senha, PDF por imagem, API e lançamentos manuais. `warningOnly` é usado por todos os caminhos de importação de arquivo; o comparador mantém o modo estrito legado para os testes/integradores que ainda o solicitam.

## Como compara
- Banco: código do arquivo (zeros à esquerda são formatação). Só prova divergência se o código do arquivo estiver na lista de bancos conhecidos (`KNOWN_BANK_CODES`, mesma lista na SQL).
- Agência/conta: só pontuação e zeros à esquerda são ignorados. Iguais = confere. Um número contido no outro (dígito faltando, prefixo de agência/operação) = inconclusivo. Números que não podem ser o mesmo = divergência.
- Titular: só rótulos explícitos (`CPF/CNPJ do titular`, tags CNPJ/CPF do bloco BANKACCTFROM do OFX). CNPJ genérico do cabeçalho (que pode ser do próprio banco) e documentos de pagadores no corpo são ignorados. Empresas multi-CNPJ: vale o `holder_entity_id` da própria conta, nunca qualquer CNPJ da empresa.
- Nome da empresa: somente `titular`, `cliente`, `razão social` ou `nome da empresa` explícitos no cabeçalho. A comparação usa `schoolAliases.ts`/`school_alias_norm`, sem fuzzy; apelido não altera o cadastro da conta ou do documento; divergência é aviso.
- OCR nunca prova divergência (pode trocar dígitos). Nome do arquivo e histórico nunca participam.

## Onde
- Regra compartilhada: `supabase/functions/_shared/bankIdentity.ts` (navegador + função).
- Função `bank-statement-import`: lê o cabeçalho de forma independente (`header.ts`; PDF pela 1ª página com leitor de texto; qualquer falha, senha ou imagem = inconclusivo). Identidade enviada pelo navegador nunca é prova.
- SQL `commit_verified_bank_import` (migrations 0119 + 0177): divergência passa a aviso, mantendo gravação atômica em lote, dedup, contagens reais, previsão, `bank_ref`; aceita `pdf`; marca `identity_status`. `bank_account_identity_shared` (só serviço) avisa cadastro duplicado. Cadastrar conta repetida não é mais impedido.
- Flag `bank_import_guard_enforced` (já ativa) apenas faz uploads passarem pelo servidor; não exige identidade.

## Verificação reproduzível (somente dados fictícios)
- `bash src/test/bankIdentity.integration.sh` — PostgreSQL descartável por socket local: 29 verificações de regra + 12 de lote + cadastro duplicado permitido + 3 de concorrência. Schema mínimo e predicados de autorização simulados.
- `deno test -A --node-modules-dir=auto supabase/functions/bank-statement-import/header_test.ts` — 5 testes do leitor do servidor com PDFs gerados no teste (texto, outra conta, imagem/corrompido, com senha via qpdf, CSV sem cabeçalho).
- Vitest focado (ambiente node): bankIdentity, bankAccountRegistration, bankTemplate, bankCashflow, bankAutoInvest, bankFuturos.

## Limites
- Não houve importação real pela tela com sessão autenticada; o leitor de PDF foi validado em Deno local, não no runtime publicado — se falhar lá, o resultado é inconclusivo (aviso), nunca bloqueio.
- As telas novas dependem de publicação; funções e migrations têm atualização própria.

## Testes de avisos
- `bun run test -- --environment node --maxWorkers=2 src/test/importReview.test.ts`: identidade, acesso, invalidação da conferência, cobertura e saldo.
- `nix shell nixpkgs#postgresql -c bash src/test/importReview.integration.sh`: gravação real em PostgreSQL isolado com esquema/autorização sintéticos e funções aplicadas; identidade divergente é inconclusiva, aviso fica salvo e maquininha não muda de empresa.
