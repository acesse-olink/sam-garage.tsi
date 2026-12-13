# Sam Garage.tsi — Firebase

## Estado

- Projeto Firebase `sam-garage-tsi`, plano Spark.
- Cloud Firestore `(default)` em `southamerica-east1`.
- Autenticação por e-mail e senha ativa.
- App Web registrado; configuração pública no `firebase-config.js`.
- O site usa GitHub Pages; Firebase Hosting não é necessário.
- O banco permite leitura pública do conteúdo e gravação só pelo UID do admin.

## Segurança

- O endereço de login não fica embutido na página pública. O campo pode ser lembrado localmente, por escolha, apenas neste navegador/aparelho.
- O UID usado nas regras identifica o usuário autorizado; não substitui a senha.
- Nunca publique senha, token ou chave de conta de serviço.
- Se trocar ou recriar a conta administradora no Firebase, atualize `SG_ADMIN_UID` no `firebase-config.js` e a regra `isAdmin()` em `firestore.rules`.

## Sincronização

`firebase-sync.js` conecta autenticação, configurações, catálogo e atualizações em tempo real. Ao alterar as regras do Firestore, atualize também `firestore.rules` no Console do Firebase e publique uma nova versão do site.

