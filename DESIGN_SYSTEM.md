# DESIGN_SYSTEM.md — Bookmarks Manager

Sistema de design oficial da extensão **Bookmarks Manager** (Google Chrome Manifest V3), derivado dos frames aprovados no Doop (`8cjFM0BG06`: `o4kRg5lm3T` — Tema Claro e `81DHSu64Y6` — Tema Escuro).

---

## 1. Visão Geral e Direção Visual

- **Produto:** Extensão Chrome **Bookmarks Manager**, aberta em aba dedicada ao clicar no ícone da extensão na barra do navegador.
- **Direção estética:**
  - **Tema Claro (*Chromium Porcelain Studio*):** inspirado nas Configurações nativas do Chrome, com fundo neutro suave (`#F8F9FA`), superfícies brancas (`#FFFFFF`), divisórias finas (`#E2E5E9`) e azul Chrome Cobalt (`#1A73E8`) como único acento de ação.
  - **Tema Escuro (*Chrome Native Graphite*):** paleta oficial escura do Chrome (`#202124` / `#292A2D` / `#35363A`) com acento `#8AB4F8` e texto de alto contraste (`#E8EAED`).
- **Comportamento de tema:** acompanha automaticamente o tema atual do navegador/sistema via `prefers-color-scheme`, com opção de alternância manual (`Automático` | `Claro` | `Escuro`) salva em `chrome.storage.local`.
- **Regras de sobriedade:**
  - Proibido o uso de gradientes decorativos, glassmorphism gratuito, emojis no lugar de ícones ou sombras em cards em repouso.
  - Elevação visual restrita a estados de interação (`hover`, `dragging`) e camadas sobrepostas (`popover`, `modal`, `toast`).
  - Contraste mínimo **WCAG AA** (`>= 4.5:1` para texto normal, `>= 3:1` para texto grande e elementos gráficos).

---

## 2. Tokens de Cor (Claro e Escuro)

Todos os estilos devem consumir exclusivamente variáveis CSS definidas em `src/styles/tokens.css`. Valores hexadecimais soltos são proibidos nos demais arquivos CSS.

| Token CSS | Tema Claro | Tema Escuro | Papel / Uso |
| :--- | :--- | :--- | :--- |
| `--color-bg-canvas` | `#F8F9FA` | `#202124` | Fundo principal da área de trabalho e estados desabilitados sutis |
| `--color-bg-surface` | `#FFFFFF` | `#292A2D` | Topbar, sidebar, cards, modais e barra de separador |
| `--color-bg-subtle` | `#F1F3F4` | `#35363A` | Campo de busca em pílula, placeholder sem captura, botões secundários no escuro |
| `--color-bg-hover` | `#F5F7F9` | `#3C4043` | Fundo de hover em itens da sidebar, botões secundários e linhas de lista |
| `--color-border-hairline` | `#E2E5E9` | `#3C4043` | Divisórias estruturais e borda padrão de cards |
| `--color-border-strong` | `#DADCE0` | `#5F6368` | Bordas de botões, segmented controls, inputs e linha tracejada do separador |
| `--color-text-primary` | `#1F2328` | `#E8EAED` | Títulos, nomes de pastas, rótulos de ação e títulos de cards |
| `--color-text-secondary` | `#5F6368` | `#9AA0A6` | Breadcrumbs, domínios, labels secundários e placeholders |
| `--color-text-muted` | `#80868B` | `#80868B` | Contadores numéricos, datas e dicas auxiliares |
| `--color-accent-primary` | `#1A73E8` | `#8AB4F8` | CTA principal, pasta ativa, borda de hover do card e página ativa |
| `--color-accent-hover` | `#1557B0` | `#AECBFA` | Estado `:hover` do botão primário |
| `--color-accent-on-primary` | `#FFFFFF` | `#202124` | Texto/ícone sobre `--color-accent-primary` (garante WCAG AA no escuro) |
| `--color-accent-tint` | `#E8F0FE` | `rgba(138, 180, 248, 0.16)` | Fundo de pasta ativa, aba selecionada do segmented control |
| `--color-accent-soft` | `#F0F6FF` | `rgba(138, 180, 248, 0.12)` | Fundo do botão `Capturar página (N)` |
| `--color-accent-border` | `#AECBFA` | `rgba(138, 180, 248, 0.36)` | Borda de botão suave e tracejado de drop-target em pasta |
| `--color-status-success` | `#188038` | `#81C995` | Indicador `Sincronizado com o Chrome` e feedback positivo |
| `--color-status-success-bg` | `#E6F4EA` | `rgba(129, 201, 149, 0.14)` | Fundo da pílula de status sincronizado e toast de sucesso |
| `--color-status-warning` | `#B06000` | `#FDD663` | Ponto/aviso de `Sem preview` (ponto claro `#E37400` / escuro `#FDD663`) |
| `--color-status-warning-bg` | `#FEF7E0` | `rgba(253, 214, 99, 0.14)` | Fundo de alerta/aviso |
| `--color-status-danger` | `#D93025` | `#F28B82` | Ação de exclusão, erro de validação e `Links quebrados` |
| `--color-status-danger-bg` | `#FCE8E6` | `rgba(242, 139, 130, 0.14)` | Fundo de erro inline ou banner de falha |
| `--color-focus-ring` | `#1A73E8` | `#8AB4F8` | Anel de foco de teclado (`outline: 2px solid`, `outline-offset: 2px`) |
| `--color-overlay-surface` | `rgba(255, 255, 255, 0.96)` | `rgba(32, 33, 36, 0.94)` | Pílulas flutuantes de arrastar e ações rápidas sobre o preview |
| `--color-scrim` | `rgba(15, 23, 42, 0.45)` | `rgba(0, 0, 0, 0.65)` | Backdrop de modais |

### Implementação de Tema Automático + Override Manual

```css
:root {
  color-scheme: light;
  --color-bg-canvas: #F8F9FA;
  --color-bg-surface: #FFFFFF;
  /* ...demais tokens do Tema Claro */
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
    --color-bg-canvas: #202124;
    --color-bg-surface: #292A2D;
    /* ...demais tokens do Tema Escuro */
  }
}

:root[data-theme="dark"] {
  color-scheme: dark;
  --color-bg-canvas: #202124;
  --color-bg-surface: #292A2D;
  /* ...demais tokens do Tema Escuro */
}
```

---

## 3. Tipografia

Para garantir operação **100% offline** dentro da política CSP do Manifest V3 (sem dependência obrigatória de CDN externo), as fontes devem ser empacotadas localmente em `assets/fonts/` (ou usar fallback nativo do sistema quando indisponível):

- `--font-sans`: `'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
- `--font-mono`: `'JetBrains Mono', ui-monospace, SFMono-Regular, Consolas, monospace`

| Papel | Tamanho | Peso | Line Height | Tracking / Recursos | Uso |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--text-heading-lg` | `20px` (`1.25rem`) | `700` | `1.3` | `-0.02em` | Título da pasta selecionada na toolbar |
| `--text-brand` | `15px` (`0.9375rem`) | `700` | `1.3` | `-0.02em` | Nome `Bookmarks Manager` no topo |
| `--text-heading-sm` | `15px` (`0.9375rem`) | `600` | `1.4` | `-0.01em` | Cabeçalho de modais |
| `--text-body` | `13px` (`0.8125rem`) | `400` / `500` / `600` | `1.45` | — | Títulos de cards, busca, itens principais da sidebar |
| `--text-control` | `12.5px` (`0.78125rem`) | `600` | `1.2` | — | Botões, pastas da árvore, paginação |
| `--text-caption` | `11.5px` (`0.71875rem`) | `500` / `600` | `1.4` | `tabular-nums` | Contadores, badges de quantidade, separadores |
| `--text-mono` | `11px` (`0.6875rem`) | `400` / `500` | `1.35` | `JetBrains Mono`, `tabular-nums` | Domínios, URLs, atalhos (`Ctrl K`), `──── Seção ────` |
| `--text-section` | `10.5px` (`0.65625rem`) | `700` | `1.2` | `+0.06em`, `uppercase` | Rótulos de grupo da sidebar (`PASTAS DO CHROME`) |

*Regra obrigatória:* aplicar `font-variant-numeric: tabular-nums` em todos os contadores da sidebar, badge de quantidade, barra de cache (`394 / 428`), datas (`dd/mm/aaaa`) e botões de paginação.

---

## 4. Espaçamento, Layout e Responsividade

### Escala de Espaçamento (base 4px)

- `--space-1`: `4px`
- `--space-2`: `8px`
- `--space-3`: `12px`
- `--space-4`: `16px` (gap padrão da grade de cards)
- `--space-5`: `20px`
- `--space-6`: `24px`
- `--space-7`: `28px` (padding horizontal da área de trabalho desktop)
- `--space-8`: `32px`

### Estrutura do Shell e Grade

- **Topbar:** altura fixa `--size-topbar-h: 60px`. Zona da marca à esquerda alinhada com a sidebar (`248px`), campo de busca central (`max-width: 520px`), ações à direita.
- **Sidebar:** largura fixa `--size-sidebar-w: 248px` em desktop. Contém filtros rápidos, árvore de pastas com recuo de `18px` por nível (`depth-1`, `depth-2`) e card de cache fixo no rodapé da barra lateral.
- **Área principal (`.workspace`):**
  - Modo **Grade:** paginação configurável de **10**, **25** ou **50** favoritos por página, respeitando separadores como divisões de bloco em largura total (`grid-column: 1 / -1`).
  - Modo **Lista:** tabela/linhas compactas com favicon, título, URL em mono, pasta/separador, data de captura e ações rápidas alinhadas à direita.

### Breakpoints Responsivos

| Viewport | Comportamento | Colunas da Grade | Sidebar | Alvos de Toque |
| :--- | :--- | :--- | :--- | :--- |
| **Ultrawide (`> 1980px`)** | Aproveitamento ampliado para monitores largos | `7` colunas (`gap: 16px`) | Fixa à esquerda (`248px`) | `32px–38px` |
| **Desktop (`1280px–1980px`, ref. `1440px`)** | Layout completo | `5` colunas (`gap: 16px`) | Fixa à esquerda (`248px`) | `32px–38px` |
| **Laptop (`1024px–1279px`)** | Ajuste fluido | `4` colunas (`gap: 16px`) | Fixa (`232px`) | `34px–38px` |
| **Tablet (`768px–1023px`, ref. `768px`)** | Toolbar quebra controles em 2 linhas se necessário | `3` colunas (`gap: 14px`) | Gaveta colapsável (drawer) acionada por botão no topo | `>= 40px` |
| **Mobile (`<= 767px`, ref. `375px`)** | Busca em linha própria ou expansível; barra de ações compacta | `1` coluna (`< 480px`) ou `2` (`>= 480px`) | Gaveta modal (drawer) com backdrop | **Mínimo `44px × 44px`** em todos os botões, links de pasta e paginação |

---

## 5. Raios, Bordas e Elevação

### Raios de Borda

- `--radius-xs`: `4px` (badges de separador, botões internos da barra flutuante)
- `--radius-sm`: `6px` (atalho `Ctrl K`, botões internos de card, seg-btn)
- `--radius-md`: `8px` (botões, segmented controls, itens da sidebar, barra de separador)
- `--radius-lg`: `10px` (cards de favorito, card de cache IndexedDB)
- `--radius-xl`: `12px` (modais e drawers)
- `--radius-pill`: `999px` (campo de busca, pílulas de contagem/sincronização, progress bar)

### Sombras (Elevação Restrita)

- `--shadow-none`: `none` (estado padrão de todos os cards, sidebar e separadores)
- `--shadow-card-hover`:
  - Claro: `0 6px 18px rgba(26, 115, 232, 0.14)`
  - Escuro: `0 6px 20px rgba(0, 0, 0, 0.45)`
- `--shadow-floating`:
  - Claro: `0 2px 6px rgba(15, 23, 42, 0.12)` (controles sobre o card)
  - Escuro: `0 2px 8px rgba(0, 0, 0, 0.35)`
- `--shadow-modal`:
  - Claro: `0 16px 40px rgba(15, 23, 42, 0.16)`
  - Escuro: `0 16px 40px rgba(0, 0, 0, 0.55)`

---

## 6. Iconografia e Favicons

- **Biblioteca única:** **Lucide Icons** em SVG inline (`stroke="currentColor"`, `stroke-width="1.75"` a `"2"`, `fill="none"`, `stroke-linecap="round"`, `stroke-linejoin="round"`). Proibido misturar bibliotecas ou usar emojis como ícones.
- **Tamanhos padrão de ícone:** `12px` (setas de árvore/ações internas), `14px`–`15px` (botões, busca, sidebar), `16px`–`20px` (marca e estados vazios).
- **Favicons dos sites:** obtidos localmente via API nativa do Chrome MV3 (`chrome-extension://<id>/_favicon/?pageUrl=...&size=32`), exibidos em `16px × 16px` no rodapé do card e `20px × 20px` no placeholder sem captura. Caso o site não possua favicon em cache no Chrome, exibir ícone Lucide `globe` (`14px`, `--color-text-muted`) dentro de quadro neutro, nunca imagem quebrada.

---

## 7. Componentes e Matriz de Estados

Todo componente interativo implementa os **8 estados obrigatórios** (quando aplicável): **Padrão**, **Hover**, **Foco Visível**, **Ativo**, **Desabilitado**, **Carregando**, **Erro** e **Sucesso**.

### 7.1 Botões (`primary`, `secondary`, `accent-soft`, `danger`, `icon`)

| Estado | Comportamento visual |
| :--- | :--- |
| **Padrão** | Conforme tokens da variante (`--color-accent-primary` no primário, `--color-border-strong` no secundário) |
| **Hover** | Primário muda para `--color-accent-hover`; secundário/ícone muda fundo para `--color-bg-hover` |
| **Foco visível (`:focus-visible`)** | `outline: 2px solid var(--color-focus-ring); outline-offset: 2px;` |
| **Ativo (`:active`)** | `transform: translateY(1px)` ou escurecimento sutil sem deslocar o layout |
| **Desabilitado (`:disabled`)** | Opacidade `0.5`, `cursor: not-allowed`, fundo `--color-bg-canvas`, borda `--color-border-hairline` |
| **Carregando** | Spinner SVG inline (`14px`) substituindo o ícone esquerdo, `pointer-events: none`, `aria-busy="true"` |
| **Erro / Sucesso** | Feedback em toast ou banner associado quando a ação falhar/concluir (ex.: captura em lote concluída) |

### 7.2 Campo de Busca (`Ctrl K`) e Inputs de Formulário

- **Rótulos e ajuda:** formulários em modais devem ter `<label>` visível associado via `for`/`id`, dica de formato quando necessário e preservação integral dos dados digitados em caso de erro.
- **Prevenção de envio duplicado:** botão de submit entra em estado `Carregando` (`disabled`) durante a chamada assíncrona à API `chrome.bookmarks`.
- **Estados:**
  - **Padrão:** fundo `--color-bg-subtle` (busca) ou `--color-bg-surface` (modal), borda `--color-border-strong`.
  - **Hover:** borda sutilmente reforçada (`--color-text-muted`).
  - **Foco visível:** borda `--color-accent-primary` + `box-shadow: 0 0 0 3px var(--color-accent-tint)`.
  - **Ativo (preenchido na busca):** exibe botão limpar (`×`) e filtro imediato.
  - **Desabilitado:** fundo `--color-bg-canvas`, texto `--color-text-muted`.
  - **Carregando:** indicador discreto quando executando busca profunda ou validação de link.
  - **Erro:** borda `--color-status-danger`, fundo `--color-status-danger-bg` sutil e mensagem específica logo abaixo do campo (`role="alert"`, ex.: *"Informe uma URL válida começando com http:// ou https://"*).
  - **Sucesso:** confirmação ao salvar e fechamento controlado do modal com toast de retorno.

### 7.3 Sidebar, Pastas e Card de Cache

- **Itens de filtro e árvore de pastas:**
  - **Padrão:** texto `--color-text-primary`, contador alinhado à direita com `tabular-nums`.
  - **Hover:** fundo `--color-bg-hover`.
  - **Foco visível:** anel `--color-focus-ring` interno (`outline-offset: -2px`).
  - **Ativo (pasta selecionada):** fundo `--color-accent-tint`, texto e ícone em `--color-accent-primary`, peso `600`, `aria-current="page"`.
  - **Alvo de soltura (`drag-over` / drop-target):** fundo `--color-accent-soft` com borda `1px dashed var(--color-accent-border)` (conforme representado em *Design & Referências* no Doop).
  - **Desabilitado:** pastas de sistema não editáveis (ex.: raiz) não exibem ações de renomear/excluir.
  - **Carregando / Erro:** estado esqueleto breve ao carregar árvore inicial; banner discreto se `chrome.bookmarks` falhar.

### 7.4 Card de Favorito (Grade e Lista)

- **Proporção e tamanhos:** área de preview configurável na grade entre **Compacto** (`120px`), **Médio** (`152px`, padrão) e **Grande** (`220px`) com `object-fit: cover; object-position: top center;` + rodapé compacto (`favicon 16px`, título truncado em 1 linha, domínio em `--font-mono` e data `dd/mm/aaaa`).
- **Estados do Card:**
  - **Padrão (Capturado):** borda `1px solid var(--color-border-hairline)`, sem sombra.
  - **Sem preview:** área de preview em `--color-bg-subtle`, favicon `20px` centralizado em caixa `--color-bg-surface`, texto *"Preview não capturado"* e botão compacto **Capturar agora**.
  - **Hover:** borda `1px solid var(--color-accent-primary)`, elevação `--shadow-card-hover`, revela pílula **Arrastar** (`top: 8px; left: 8px`) e barra de ações (**Abrir**, **Recapturar**, **Editar**, **Excluir**) (`top: 8px; right: 8px`) usando `--color-overlay-surface`. Em telas touch (`hover: none`), os botões de ação ficam acessíveis via menu compacto visível no card.
  - **Foco visível:** mesmo destaque da borda azul + `outline: 2px solid var(--color-focus-ring)` permitindo acionar as ações via teclado.
  - **Ativo / Arrastando (`dragging`):** card original fica com opacidade `0.45` e borda tracejada; indicador de inserção (`2px solid var(--color-accent-primary)`) marca a posição exata de soltura na grade ou sobre uma pasta.
  - **Carregando (Capturando screenshot):** shimmer discreto na área de preview com badge *"Capturando…"* e botão de cancelar.
  - **Erro (Link quebrado / falha de captura):** badge discreto em `--color-status-danger-bg` / `--color-status-danger` (*"Falha ao carregar"*) com opção **Tentar novamente** ou **Editar URL**.
  - **Sucesso (Recém-capturado):** transição suave para a imagem capturada + pulso breve de borda `--color-status-success` (1.5s) e atualização do contador do cache IndexedDB.
  - **Desabilitado:** card em processo de exclusão/movimentação imediata (`pointer-events: none`, opacidade `0.5`).

### 7.5 Separador Compatível com o Chrome (`──── Seção ────`)

- **Representação no Chrome:** salvo na API `chrome.bookmarks` como marcador cujo título segue o padrão `──── Nome da Seção ────` (e URL técnica neutra/âncora válida exigida pelo Chrome), garantindo sincronização nativa sem quebrar pastas do usuário.
- **Visual na extensão:** ocupa a largura total da grade (`grid-column: 1 / -1`), altura `32px`, fundo `--color-bg-surface`, borda `--color-border-hairline`, alça de arraste à esquerda, título da seção, linha tracejada horizontal (`1px dashed var(--color-border-strong)`), badge discreto `──── Seção ────`, contagem de itens do bloco e ícones de **Renomear** e **Remover**.
- **Estados:** padrão, hover (destaca borda e revela ações de edição), foco visível, ativo (arrastando para reordenar blocos), edição inline (input focado com `Enter` para salvar / `Esc` para cancelar), erro de validação (nome vazio) e sucesso ao salvar.

### 7.6 Segmented Controls, Paginação, Modais e Toasts

- **Segmented Controls (`10 / pág` | `25 / pág` | `50 / pág` e `Grade` | `Lista`):** altura `34px`, container `--color-bg-surface`, borda `--color-border-strong`; opção ativa com `--color-accent-tint` e `--color-accent-primary`; opções inativas com hover `--color-bg-hover`.
- **Paginação:** botões `32px` (desktop) / `44px` (mobile); página atual com fundo `--color-accent-primary` e texto `--color-accent-on-primary`; `Anterior`/`Próxima` no limite ficam em estado `disabled`.
- **Modais (Criar/Editar Favorito, Nova Pasta, Confirmar Exclusão, Configurações):** fundo `--color-bg-surface`, borda `--color-border-hairline`, raio `--radius-xl`, sombra `--shadow-modal`, fechamento por `Esc` ou botão fechar (`×`), foco preso (focus trap) enquanto aberto.
- **Toasts (`aria-live="polite"`):** feedback não intrusivo no canto inferior direito para confirmar movimentação, captura em lote, criação de separador ou falha de permissão/URL, com botão **Desfazer** quando aplicável.

### 7.7 Estados Vazios (Empty States)

Toda lista ou grade sem itens exibe cartão centralizado (`max-width: 420px`) com ícone Lucide (`32px`), título curto, explicação objetiva e CTA claro de próxima ação:

1. **Pasta vazia:** *"Nenhum favorito nesta pasta"* → botões **+ Novo favorito** e **+ Nova pasta**.
2. **Busca sem resultados:** *"Nenhum favorito encontrado para «termo»"* → botão **Limpar busca**.
3. **Filtro "Sem preview" vazio:** *"Todos os seus favoritos já possuem preview"* → botão **Voltar para todos os favoritos**.
4. **Filtro "Links quebrados" vazio:** *"Nenhum link quebrado detectado"* → botão **Verificar links agora**.

---

## 8. Acessibilidade e Localização (pt-BR)

- **HTML Semântico:** `<header>` para topbar, `<aside>` e `<nav>` para sidebar e árvore de pastas, `<main>` para área de trabalho, `<section>`/`<ul>` para grade, `<dialog>` ou `role="dialog" aria-modal="true"` para modais.
- **Navegação por teclado:**
  - `Ctrl+K` (ou `/`): foca imediatamente a busca global.
  - `Tab` / `Shift+Tab`: percorre barra superior, árvore, toolbar, cards e paginação em ordem lógica.
  - `Esc`: limpa busca focada, fecha modais ou cancela edição de separador.
  - Alternativa acessível ao drag-and-drop: todo card possui opção **Mover para pasta…** no menu/modal de edição para usuários de teclado.
- **Localização pt-BR:**
  - Datas sempre em `dd/mm/aaaa` (fuso `America/Sao_Paulo`).
  - Separador decimal em vírgula para tamanho de cache (ex.: `18,4 MB local`).
  - Textos centralizados em dicionário de mensagens (`src/utils/i18n.js`) preparados para tradução futura (`chrome.i18n` ou módulo pt-BR).
