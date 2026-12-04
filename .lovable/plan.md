# Liberar todas as escolas para a Tamires sem poluir a carteira

## Situação atual (conferida)
- Tamires (tamy@contamuito.com) está com acesso "Lista definida" e 9 escolas vinculadas — essa é a carteira dela.
- Quem tem "Todas as empresas" hoje vê a lista inteira, misturada, no seletor de escola do topo. É isso que poluiria o acesso dela.

## O que vai mudar
1. **Acesso da Tamires**: passa para "Todas as empresas". As 9 escolas dela continuam vinculadas e seguem sendo a carteira principal (Central, pendências, fechamento diário e "Minha carteira" não mudam).
2. **Seletor de escola organizado**: para quem tem acesso a todas, a lista passa a mostrar:
   - no topo, **Minha carteira** (as escolas vinculadas à pessoa);
   - abaixo, separado, **Outras empresas** (o restante), alcançáveis pela busca.
   Assim ela entra em qualquer escola quando precisar, sem que as outras se misturem com as dela.
3. Ao entrar, a escola aberta por padrão continua sendo uma da carteira dela.

## O que não muda
- Ela não vê números de outras carteiras na Central (isso continua exigindo a permissão de supervisão).
- Empresas restritas continuam visíveis só para super_admin.
- Nenhum valor financeiro é alterado.

## Detalhes técnicos
- `profiles.admin_scope = 'all'` para o user_id ae0f257e-…; `user_schools` mantido.
- `SchoolSelector.tsx`: quando `isAdminAll`, agrupar `accessibleSchoolIds` em "Minha carteira" e demais em "Outras empresas" (CommandGroup). Vale também para as demais colaboradoras com "Todas as empresas" (Ana, Gisele, Thauane, Isabelly, Bia, Hannah), que ganham a mesma organização.
- `Index.tsx`: escolha inicial prioriza escola da carteira mesmo com `isAdminAll`.
- Registrar regra no AGENTS.md.
