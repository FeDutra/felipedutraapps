# Rollback · web EIXO

Antes: Hosting be3a31068cb8fcd8bd016c03d28d132b3f7c24c8, versão 0.1.5.
Restaurar a release Hosting anterior preservada na plataforma (metadados em provas privadas),
ou rebuild da base be3a3106 com o mesmo ambiente público e deploy --only hosting.
Não reverter Functions, dados, autenticação, runtime VPS nem apps nativos.
Reversão de código: reverter apenas o commit fix(web) desta branch.
