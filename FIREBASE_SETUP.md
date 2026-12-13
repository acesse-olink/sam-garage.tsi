# Sincronização online do Sam Garage.tsi

## Estado do Firebase

- Projeto `sam-garage-tsi` no plano Spark.
- Cloud Firestore `(default)` criado em `southamerica-east1` (São Paulo), modo de produção.
- Provedor E-mail/senha ativado em Authentication.
- App Web `Sam Garage TSI Bio` registrado; o snippet público está em `firebase-config.js`.
- O site continua hospedado no GitHub Pages. Não habilite Firebase Hosting para esta integração.
- Exportação/importação JSON foi removida do admin e essa alteração já está publicada.

## Falta concluir no console

1. Em **Authentication → Usuários**, clique em **Adicionar usuário** e crie a conta do admin com `sam.oliveira77@icloud.com`. Defina a senha diretamente no Firebase; não a envie pelo chat.
2. Em **Authentication → Configurações → Domínios autorizados**, confirme que `acesse-olink.github.io` está na lista.
3. Em **Firestore → Regras**, publique o conteúdo de `firestore.rules`.
4. Após isso, publique `index.html`, `firebase-config.js` e `firebase-sync.js` no branch `main` para ativar a integração.

A integração usa a configuração pública do app Web. Não coloque no repositório senha de administrador, chave privada, credencial de conta de serviço nem token.

