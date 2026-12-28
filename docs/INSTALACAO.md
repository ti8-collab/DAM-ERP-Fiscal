# Instalação e operação do DΛM ERP Fiscal

## Arquitetura desta etapa

- Next.js atende a interface e a API.
- SQLite armazena os fretes no arquivo definido por `DATABASE_PATH`.
- A API `GET /api/fretes` consulta os registros persistidos.
- A API `POST /api/fretes` recebe arquivos `.xlsx` ou `.csv`, valida as linhas no servidor e atualiza registros pela chave `solicitacao`, sem duplicar.
- A API `POST /api/fretes/export` gera um arquivo Excel com os registros filtrados na tela.
- A proteção de acesso usa o proxy do Next.js 16 e uma verificação adicional nos handlers da API, com autenticação HTTP Basic configurada no servidor por `APP_USER` e `APP_PASSWORD`.

## Requisitos do servidor

Node.js compatível com a versão de Next.js do projeto e armazenamento local persistente. O servidor deve ser único para todos os usuários, ou todos os processos devem acessar o mesmo banco SQLite em disco local suportado. Não coloque o arquivo SQLite em pasta de rede SMB/NFS nem use múltiplas instâncias independentes.

## Configuração

1. Copie `.env.example` para `.env`.
2. Defina `APP_USER` e uma senha forte em `APP_PASSWORD`.
3. Defina `DATABASE_PATH` para um diretório persistente e com permissão de escrita pelo usuário do serviço.
4. Instale dependências com `npm install`. O processamento das planilhas é feito no servidor com `@andreeewill/exceljs`; o navegador não interpreta arquivos enviados.
5. Execute `npm run build` e, se aprovado, `npm start`.
6. Publique sempre atrás de HTTPS, inclusive na rede corporativa. Se houver proxy reverso, configure `X-Forwarded-Proto: https`. Não use autenticação Basic em produção por HTTP.

Exemplo de execução na rede local:
```bash
npm run start -- --hostname 0.0.0.0
```

## Limitações e segurança

- A autenticação desta etapa é uma credencial compartilhada e o acesso de produção exige HTTPS; não há usuários individuais, perfis ou trilha de auditoria por funcionário. Não reutilize senhas corporativas.
- O SQLite é apropriado para um único servidor e volume moderado. Para alta disponibilidade, múltiplos servidores ou concorrência elevada, migrar para PostgreSQL gerenciado.
- O arquivo de banco precisa estar em armazenamento persistente. Hospedagens serverless/efêmeras não são adequadas para gravar este SQLite local.
- A integração com UnySistem não está implementada. É necessária documentação e autorização formal para API ou banco.
- Não existe deploy configurado nem testes automatizados nesta entrega. Execute build e teste de importação no ambiente de homologação antes de liberar aos funcionários.
- Faça backup periódico do arquivo de banco e teste a restauração.
