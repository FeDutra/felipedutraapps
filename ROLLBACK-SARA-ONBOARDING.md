# Reversão do espaço NEGÓCIO

Base:27a74c61. Checkout servido não alterado; worktree isolado feat/sara-business-onboarding-20261206.

Reverter somente commit desta entrega/runner da candidata para base preserva setup/fontes/perfil e negócios existentes. Campos businessDna e snapshots revisions são aditivos: clientes antigos ignoram o DNA e preservam o campo ao atualizar setup. Nenhum dado deve ser apagado no rollback. Snapshots anteriores ficam no perfil; não repor estado inteiro de outro negócio.

Fe pessoal, cinco Ambientes, voz e runtime não são alterados por este corte. Testes UI devem usar dados sintéticos ou restore transacional explícito de valores do piloto e registrar revisões; nunca excluir fatos ou apagar documentos.
