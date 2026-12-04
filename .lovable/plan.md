# Tamires não vê as outras escolas

## O que foi conferido
- No cadastro, a Tamires já está como "Todas as empresas" e com papel de equipe; as 9 escolas dela continuam vinculadas.
- As regras de acesso do servidor já deixam ela abrir qualquer empresa não restrita.
- A tela de escolha de empresa mostra todas as empresas quando o cadastro está como "Todas as empresas".
- A sessão atual dela começou às 14h58 (horário de Brasília), antes da liberação feita às ~15h31. O acesso dela é lido só quando ela entra, então a tela dela ainda está com a permissão antiga.

## O que fazer agora
1. Tamires sai da plataforma e entra de novo (ou recarrega a página). Isso já deve mostrar "Minha carteira" e "Outras empresas".
2. Publicar o site, para a separação "Minha carteira / Outras empresas" aparecer no endereço oficial.

## Ajuste para não depender de sair e entrar
- Fazer a plataforma reler o acesso da pessoa quando a aba volta a ficar ativa e a cada poucos minutos, para mudanças de acesso valerem sem novo login.
- Não muda nenhuma permissão, carteira ou dado financeiro.

## Detalhes técnicos
- `src/hooks/useAuth.tsx`: chamar `refreshProfile` em `visibilitychange`/`focus` (com intervalo mínimo de ~2 min) e por intervalo de 5 min, mantendo a limpeza de cache só quando o usuário muda.
- Validar entrando como uma conta de teste, alterando `admin_scope` e vendo o seletor atualizar sem novo login.
