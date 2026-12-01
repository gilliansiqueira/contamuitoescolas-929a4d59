# Instabilidade de login e quedas da plataforma

## O que foi encontrado
- O serviço de login está demorando cerca de 10 segundos para falar com o banco de dados (o normal é menos de 1 segundo).
- Hoje, entre 11h17 e 11h26 (horário de Brasília), houve vários logins, renovações de sessão e saídas com erro por tempo esgotado ou falha de conexão com o banco.
- Quando a renovação da sessão falha, a pessoa é jogada para fora ou a tela fica com o usuário da sessão anterior — é isso que parece "confundir os logins".
- O banco em si está respondendo normalmente e sem consultas travadas; a lentidão está na ligação entre o login e o banco, do lado da infraestrutura, não em um erro do app.

## O que será feito
1. Reiniciar o backend (Lovable Cloud) — pede sua aprovação na hora — e conferir de novo, após 1 minuto, se o login voltou ao tempo normal.
2. Se a lentidão continuar depois do reinício, avaliar aumentar o tamanho do servidor e te mostrar o custo antes.
3. Deixar o app mais tolerante a essas falhas:
   - não deslogar a pessoa quando a renovação da sessão falhar por tempo esgotado; tentar de novo em seguida;
   - ao trocar de usuário ou sair, limpar todos os dados da tela anterior, para nunca aparecer empresa ou carteira de outra pessoa;
   - mostrar um aviso discreto "conexão instável, tentando novamente" em vez de jogar para a tela de login.
4. Testar com dois usuários de teste em sequência no mesmo navegador e confirmar que um nunca vê os dados do outro.

## Detalhes técnicos
- Evidência: cloud_status auth→database 9,9 s; auth logs com `request_timeout` 504 e `dial tcp [::1]:5432 operation was canceled` em /token, /user e /logout.
- App: revisar o listener `onAuthStateChange` e o tratamento de `TOKEN_REFRESHED`/`SIGNED_OUT`; distinguir falha de rede (manter sessão) de sessão inválida; chamar `queryClient.clear()` em mudança de `user.id`.
- Sem mudanças em dados ou cálculos financeiros.
