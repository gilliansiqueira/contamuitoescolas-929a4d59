# Queda no site oficial: tela em branco depois de cada publicação

## O que encontrei

- O banco de dados, o login e o site oficial estão no ar e respondendo normalmente; não há sobrecarga, consulta travada nem erro nos pedidos ao sistema (só consegui ver os registros do servidor a partir das 16:34).
- Os erros registrados no site oficial hoje são todos do mesmo tipo: a tela não conseguiu baixar uma parte do sistema. Aconteceu às 14:00 (Dashboard), 15:30 (Relatório Realizado) e 16:00 (Fluxo Diário), uma pessoa em cada caso.
- A causa: quando uma versão nova é publicada (a última foi hoje às 15:19), os arquivos da versão anterior deixam de existir. Quem está com a plataforma aberta desde antes continua na versão antiga; ao abrir uma tela que ainda não tinha sido carregada, o navegador pede um arquivo que não existe mais (confirmei: o arquivo antigo do Fluxo Diário responde "não encontrado").
- Hoje não há nenhuma proteção para isso: a tela simplesmente fica em branco, o que parece "a plataforma caiu". O aviso "Nova versão disponível" existe, mas só confere a cada 5 minutos e depende de a pessoa clicar em Atualizar.

Solução imediata para a equipe, sem mudar nada: recarregar a página (F5). Isso traz a versão nova e o problema some.

Ressalva: só três erros ficaram registrados. Se a equipe viu outra coisa (por exemplo, voltar para a tela de login ou uma mensagem de erro específica), preciso de um print, porque seria outra causa.

## O que vou fazer

1. Recarregar sozinho quando faltar um arquivo: se uma tela não puder ser baixada porque a versão mudou, a plataforma recarrega a página uma única vez, automaticamente, e a pessoa continua na mesma tela já na versão nova.
2. Proteção contra recarga em repetição: se mesmo depois de recarregar o arquivo continuar faltando (queda real de internet, por exemplo), não recarrega de novo; mostra uma mensagem clara "Não foi possível carregar esta tela" com o botão "Tentar novamente".
3. Tela de erro no lugar da tela em branco: qualquer erro inesperado passa a mostrar essa mesma mensagem com botão de recarregar, em vez de deixar tudo branco.
4. Aviso de versão nova mais rápido: conferir a versão também ao trocar de tela, para o aviso "Nova versão disponível" aparecer logo depois da publicação.
5. Conferência: simular na prévia um arquivo ausente e confirmar que a página recarrega uma vez e que a mensagem aparece quando o arquivo segue ausente.

Nenhum dado, cálculo ou regra financeira é alterado; é só a forma como as telas são carregadas.

## Detalhes técnicos

- `src/lib/lazyWithReload.ts` (novo): invólucro de `React.lazy` que captura falha de import dinâmico ("Failed to fetch dynamically imported module" / "Importing a module script failed"), grava uma marca com horário em `sessionStorage` e chama `window.location.reload()`; se a marca tiver menos de 60 s, relança o erro. Marca limpa após carga bem-sucedida. Teste unitário da regra de decisão (recarrega uma vez, não repete).
- Trocar os 9 usos de `lazy(` em `src/App.tsx` e `src/pages/Index.tsx` pelo invólucro; ouvir também `vite:preloadError` em `src/main.tsx`.
- `src/components/AppErrorBoundary.tsx` (novo) em volta das rotas em `App.tsx` e do conteúdo lazy em `Index.tsx`, com mensagem e botões "Tentar novamente" / "Recarregar".
- `useAppVersionCheck`: nova checagem ao mudar de rota/aba interna, limitada a uma por minuto.
- Só vale no site oficial depois de publicar; nessa publicação quem estiver com a tela aberta ainda precisará de um F5 uma última vez.

## Fora deste plano (observação)

- O registro do banco mostra, a cada minuto, o aviso de que a estrutura de atualizações em tempo real não existe. A plataforma não usa esse recurso, então não afeta ninguém; não vou mexer nisso.
