# Plano de Refatoração — FileShare

## Visão Geral

O FileShare é uma aplicação minimalista de compartilhamento de arquivos com autenticação por PIN. Atualmente opera com estrutura flat (sem pastas), frontend monolítico (HTML + CSS + JS em um único arquivo) e backend com operações síncronas de filesystem.

Este plano cobre a refatoração do código existente e a implementação de 3 novas funcionalidades:
1. **Criar pastas** no servidor
2. **Upload de pastas** (preservando estrutura de diretórios)
3. **Download de pasta inteira** (como .zip)

---

## Passo 1 — Refatorar operações de filesystem para async ✅

**Objetivo:** Eliminar chamadas síncronas (`readdirSync`, `statSync`, `unlinkSync`, `existsSync`) que bloqueiam o event loop.

**Arquivos afetados:**
- `src/server.js`

**Tarefas:**
- [x] Substituir `fs.readdirSync` → `fs.promises.readdir`
- [x] Substituir `fs.statSync` → `fs.promises.stat`
- [x] Substituir `fs.unlinkSync` → `fs.promises.unlink`
- [x] Substituir `fs.existsSync` → `fs.promises.access` com try/catch
- [x] Converter handlers de rota para `async`
- [x] Adicionar try/catch em todos os handlers para evitar crashes

---

## Passo 2 — Separar o frontend em arquivos independentes ✅

**Objetivo:** Extrair CSS e JS do `index.html` monolítico para arquivos separados, facilitando manutenção.

**Arquivos afetados:**
- `src/public/index.html` (660 linhas → 70 linhas de HTML)

**Tarefas:**
- [x] Criar `src/public/css/style.css` — mover todo o bloco `<style>`
- [x] Criar `src/public/js/app.js` — mover todo o bloco `<script>`
- [x] Atualizar `index.html` para referenciar os arquivos externos
- [x] Verificar que o `express.static` serve corretamente os novos arquivos

---

## Passo 3 — Reestruturar o storage para suportar pastas ✅

**Objetivo:** Mudar o modelo de storage de flat-file para hierárquico, permitindo subdiretórios dentro de `uploads/`.

**Arquivos afetados:**
- `src/server.js` (rotas de listagem, upload, download e delete)

**Tarefas:**
- [x] Alterar `GET /api/files` para aceitar query param `?path=/caminho` indicando o diretório a listar
- [x] Retornar no JSON um campo `type: 'file' | 'directory'` para cada entrada
- [x] Adicionar validação de path traversal (`../`) em todas as rotas que recebem caminhos
- [x] Criar helper `resolveSafePath(basePath, userPath)` que garante que o caminho resultante está dentro de `UPLOADS_DIR`
- [x] Atualizar `GET /api/download/:filename` para aceitar paths com subdiretórios (ex: `pasta/subpasta/arquivo.txt`)
- [x] Atualizar `DELETE /api/files/:filename` para aceitar paths com subdiretórios
- [x] Permitir deletar pastas (recursivo com `fs.promises.rm({ recursive: true })`)

---

## Passo 4 — Implementar criação de pastas ✅

**Objetivo:** Permitir que o usuário crie pastas dentro do file manager.

### Backend

**Novo endpoint:**
```
POST /api/folders
Body: { "path": "/caminho/da/nova/pasta" }
```

**Tarefas:**
- [x] Criar rota `POST /api/folders` protegida por `requireAuth`
- [x] Validar que o path não contém traversal (`../`)
- [x] Usar `fs.promises.mkdir(targetPath, { recursive: true })`
- [x] Retornar erro 409 se a pasta já existir
- [x] Retornar `{ ok: true, path: "/caminho/criado" }`

### Frontend

**Tarefas:**
- [x] Adicionar botão "Nova Pasta" ao lado da barra de busca
- [x] Criar modal/dialog para digitar o nome da pasta
- [x] Validar nome da pasta no cliente (sem caracteres especiais, sem `..`)
- [x] Chamar `POST /api/folders` com o path atual + nome
- [x] Recarregar lista de arquivos após criação
- [x] Exibir pastas na lista com ícone de pasta (📁) e comportamento de navegação (clicar abre a pasta)
- [x] Adicionar breadcrumb de navegação mostrando o caminho atual (ex: `Home > Documentos > Projetos`)
- [x] Adicionar botão "Voltar" para navegar ao diretório pai

---

## Passo 5 — Implementar upload de pastas ✅

**Objetivo:** Permitir upload de uma pasta inteira, preservando a estrutura de subdiretórios.

### Backend

**Tarefas:**
- [x] Alterar configuração do Multer para preservar `webkitRelativePath` nos metadados
- [x] Modificar `POST /api/upload` para aceitar um campo adicional `basePath` (diretório destino)
- [x] Ao receber arquivos com `webkitRelativePath`, criar os subdiretórios automaticamente antes de salvar
- [x] Garantir que toda a criação de diretórios usa o helper `resolveSafePath` (Passo 3)
- [x] Alterar o `multer.diskStorage.destination` para ser dinâmico baseado no path relativo do arquivo

### Frontend

**Tarefas:**
- [x] Adicionar atributos `webkitdirectory` e `directory` ao input de arquivo (para upload via clique)
- [x] Criar toggle ou botão separado para alternar entre "Upload de Arquivos" e "Upload de Pasta"
- [x] No drag-and-drop, usar `DataTransferItem.webkitGetAsEntry()` para detectar pastas e iterar recursivamente
- [x] Montar o `FormData` incluindo o `webkitRelativePath` de cada arquivo
- [x] Incluir no FormData o `basePath` (diretório atual onde o usuário está)
- [x] Exibir progresso do upload com contagem de arquivos da pasta

---

## Passo 6 — Implementar download de pasta como ZIP ✅

**Objetivo:** Permitir baixar todo o conteúdo de uma pasta como um único arquivo `.zip`.

### Backend

**Novo endpoint:**
```
GET /api/download-folder?path=/caminho/da/pasta
```

**Tarefas:**
- [x] Instalar dependência `archiver` (`npm install archiver`)
- [x] Criar rota `GET /api/download-folder` protegida por `requireAuth`
- [x] Validar o path com `resolveSafePath`
- [x] Verificar que o path aponta para um diretório
- [x] Usar `archiver` para criar um ZIP em streaming (sem carregar tudo em memória)
- [x] Configurar headers: `Content-Type: application/zip`, `Content-Disposition: attachment; filename="nome-pasta.zip"`
- [x] Fazer pipe do archiver direto para `res` (stream)
- [x] Tratar erros do archiver (diretório vazio, permissão negada)

### Frontend

**Tarefas:**
- [x] Adicionar botão "Baixar pasta" (⬇️📁) nos cards de pasta na listagem
- [x] Ao clicar, redirecionar para `/api/download-folder?path=...`
- [x] Adicionar botão "Baixar tudo" no header quando estiver dentro de uma pasta
- [x] Mostrar feedback visual durante o download (toast informativo)

---

## Passo 7 — Atualizar o frontend para navegação de pastas ✅

**Objetivo:** Adaptar toda a UI para suportar navegação hierárquica.

**Tarefas:**
- [x] Implementar estado de navegação: variável `currentPath` que rastreia o diretório atual
- [x] Ao clicar em uma pasta, atualizar `currentPath` e recarregar `loadFiles(currentPath)`
- [x] Implementar componente de breadcrumb clicável
- [x] Atualizar busca para filtrar dentro do diretório atual
- [x] Ordenar listagem: pastas primeiro, depois arquivos (ambos por data)
- [x] Atualizar empty state para diferenciar "pasta vazia" de "nenhum arquivo encontrado"
- [x] Adaptar drag-and-drop para funcionar com o `currentPath` (upload vai para a pasta atual)
- [x] Atualizar responsividade mobile para o breadcrumb

---

## Passo 8 — Melhorias de segurança e robustez ✅

**Objetivo:** Corrigir problemas de segurança e estabilidade identificados no review.

**Tarefas:**
- [x] Instalar e configurar `express-rate-limit` no endpoint `/api/login` (ex: 5 tentativas por minuto)
- [x] Adicionar validação rigorosa de path traversal em TODAS as rotas que aceitam caminhos
- [x] Garantir que `SESSION_SECRET` não usa o valor default (logar warning ou impedir startup)
- [x] Adicionar tratamento de erro global: `app.use((err, req, res, next) => ...)`
- [x] Sanitizar nomes de pasta (mesma lógica de sanitização de filenames)
- [x] Limitar profundidade máxima de diretórios (ex: 10 níveis) para evitar abuse

---

## Ordem de Execução Recomendada

```
Passo 1 (async fs)
    ↓
Passo 2 (separar frontend)
    ↓
Passo 3 (storage hierárquico) ← fundação para as features
    ↓
Passo 7 (navegação de pastas no frontend) ← UI base
    ↓
Passo 4 (criar pastas) ← feature 1
    ↓
Passo 5 (upload de pastas) ← feature 2
    ↓
Passo 6 (download de pasta ZIP) ← feature 3
    ↓
Passo 8 (segurança)
```

**Os Passos 1 e 2 são independentes e podem ser feitos em paralelo.**
**Os Passos 4, 5 e 6 dependem dos Passos 3 e 7 estarem concluídos.**

---

## Dependências a Instalar

| Pacote | Motivo | Passo |
|--------|--------|-------|
| `archiver` | Gerar ZIP em streaming para download de pastas | 6 |
| `express-rate-limit` | Rate limiting no login | 8 |

---

## Riscos e Considerações

- **Path Traversal:** A maior superfície de ataque ao introduzir pastas. O helper `resolveSafePath` é crítico e deve ser testado extensivamente.
- **Nome de arquivo com timestamp:** O prefixo `Date.now()_` continua funcionando, mas os paths relativos das pastas devem ser preservados sem prefixo de timestamp.
- **Upload de pastas grandes:** O drag-and-drop com `webkitGetAsEntry()` é recursivo e pode ser lento para pastas com milhares de arquivos. Considerar limitar a quantidade total.
- **Compatibilidade do browser:** `webkitdirectory` é suportado em todos os browsers modernos, mas `webkitGetAsEntry()` no drag-and-drop tem suporte variável.
- **ZIP de pastas grandes:** O streaming com `archiver` evita problemas de memória, mas pastas com muitos GB podem demorar. Considerar mostrar progresso ou limitar tamanho.
