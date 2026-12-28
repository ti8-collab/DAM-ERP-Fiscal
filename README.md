# DΛM ERP Fiscal

Sistema web corporativo para acompanhamento e aprovação de fretes, com identidade visual premium em preto e dourado.

## Objetivo inicial

Construir uma aplicação de acompanhamento de fretes que permita importar planilhas Excel/CSV, consultar solicitações, filtrar por status e exportar os dados. O sistema não deve criar solicitações manualmente nesta primeira etapa: a origem dos registros é a importação ou uma integração autorizada com o UnySistem.

## Campos do frete

- Solicitação (identificador único)
- Transportadora
- Origem
- Destino
- Valor
- Data da solicitação
- Responsável
- Status: Pendente, Em análise, Aprovado ou Reprovado
- Data da atualização
- Observações

## Requisitos essenciais

1. Interface responsiva, com tema escuro e dourado (#D4AF37).
2. Importação de XLSX/CSV com validação de colunas e tratamento de erros.
3. Atualização de registros pela chave Solicitação, sem duplicar solicitações.
4. Persistência centralizada para que os usuários autorizados vejam os mesmos dados.
5. Busca e filtros por solicitação, transportadora, responsável e status.
6. Exportação dos dados filtrados.
7. Segurança: autenticação, autorização por perfil, validação no servidor e proteção de segredos.
8. Integração com UnySistem somente mediante documentação e credenciais autorizadas; nunca presumir acesso ao banco/API.

## Regra de implementação

Não declarar testes, integrações, deploys ou validações que não tenham sido realmente executados. Registrar limitações e decisões técnicas. Priorizar mudanças pequenas, revisáveis e seguras.


## Persistência e execução

A aplicação usa SQLite no servidor e API própria para compartilhar registros entre os usuários conectados ao mesmo servidor. Consulte [docs/INSTALACAO.md](docs/INSTALACAO.md) antes de publicar. Configure `APP_USER`, `APP_PASSWORD` e `DATABASE_PATH` a partir de `.env.example`. O arquivo de banco deve ficar em armazenamento persistente no servidor; esta configuração não é adequada a hospedagem serverless/efêmera.

**Estado:** interface e endpoints de persistência adicionados ao repositório. Build, teste de importação e deploy ainda precisam ser executados em ambiente Node com as dependências instaladas. Integração com UnySistem e contas individuais ainda não estão implementadas.
