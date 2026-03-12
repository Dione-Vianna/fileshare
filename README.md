# FileShare

Sistema de compartilhamento de arquivos self-hosted com autenticação por PIN.

## Estrutura

```
fileshare/
├── docker-compose.yml
├── Dockerfile
├── package.json
├── .env
└── src/
    ├── server.js
    └── public/
        └── index.html
```

## Configuração inicial

Edite o arquivo `.env` antes de subir o serviço:

```env
PIN_CODE=123456           # Troque pelo PIN desejado (qualquer quantidade de dígitos)
SESSION_SECRET=troque_por_uma_string_longa_e_aleatoria
PORT=3000
```

> **Importante:** nunca suba o `.env` para repositórios públicos.

## Build e execução

```bash
docker-compose up -d --build
```

Para parar:

```bash
docker-compose down
```

## Acessar na rede local

Descubra o IP do servidor Ubuntu:

```bash
ip addr show | grep "inet " | grep -v 127.0.0.1
```

Acesse pelo navegador em qualquer dispositivo da mesma rede:

```
http://<IP-DO-SERVIDOR>:3000
```

Exemplo: `http://192.168.1.100:3000`

## Alterar o PIN

1. Edite o `.env`:
   ```env
   PIN_CODE=novo_pin
   ```
2. Reinicie o container:
   ```bash
   docker-compose restart fileshare
   ```

## Verificar logs

```bash
docker logs fileshare
docker logs -f fileshare   # acompanhar em tempo real
```

## Volumes e persistência

Os arquivos ficam num volume Docker chamado `fileshare_uploads`. Ele sobrevive a `docker-compose down`.

Para ver onde está armazenado no host:

```bash
docker volume inspect fileshare_uploads
```

Para remover os dados permanentemente (cuidado!):

```bash
docker-compose down -v
```

## Funcionalidades

- Login por PIN numérico com campos separados por dígito
- Upload de até 50 arquivos simultâneos com barra de progresso
- Drag & drop
- Download com nome original preservado
- Exclusão de arquivos
- Busca por nome
- Ordenação por data (mais recente primeiro)
- Ícones dinâmicos por tipo de arquivo
- Sessão de 7 dias via JWT em cookie `httpOnly`
- Interface responsiva com tema escuro

## Segurança

- Todas as rotas de API exigem JWT válido
- Arquivos gravados em disco diretamente (sem passar pela memória Node.js)
- Nomes sanitizados + prefixo de timestamp para evitar colisões e path traversal
- Cookie `httpOnly` + `sameSite=strict`
