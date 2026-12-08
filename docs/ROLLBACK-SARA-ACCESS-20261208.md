# Rollback do piloto de acesso Sara/Gabi

Base imutável: `eb6a84593cc00cbb545cc41ad134084d7a7f7626`.

Esta branch prepara isolamento multiusuário no produto PULSO legado. Não publica Hosting, APIs, Firestore Rules ou Storage Rules e não cria usuários, memberships ou convites reais.

## Reversão

1. Não integrar a branch `fix/sara-access-20261208`.
2. Se algum commit desta branch for integrado depois, reverter apenas esses commits, preservando commits concorrentes da linha de release.
3. Não restaurar os snapshots amplos de Rules como rollback automático. Regras publicadas exigem recibo próprio e reconciliação das quatro coleções de operador.
4. Memberships de teste ficam restritas ao emulador/fixtures. Nenhuma limpeza de dados reais é necessária para este corte.

## Prova esperada antes de integração

- usuário sem membership não acessa perfil por URL, header, API, Firestore ou Storage;
- membership ativa limita perfil, papel e capacidade;
- revogação passa a negar sem depender de cache do cliente;
- e-mail alternativo da Sara não cria uma terceira pessoa nem grant automático;
- perfil cliente não herda contas, modelos, Macs, administração ou histórico privado;
- runtime conversacional sensível permanece negado enquanto não houver isolamento seguro comprovado.
- comando de produto exige login Fe verificado e perfil efetivo `fe`; Fe no perfil Sara e cliente forjando `fe` permanecem negados.
