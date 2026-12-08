# Bookmarks Manager

Extensão para Google Chrome (Manifest V3) que transforma a organização de favoritos em uma grade visual paginada, com previews salvos localmente, pastas sincronizadas, separadores e suporte automático a Tema Claro e Escuro.

**Idioma:** [Português (Brasil)](#português-brasil) · [English](#english)

---

## Português (Brasil)

### Recursos principais

* **Visualização em grade paginada ou lista:** exiba **10**, **25** ou **50** favoritos por página, com alternância entre modo **Grade** e modo **Lista**.
* **Tamanhos de card configuráveis:** escolha entre **Compacto (`P`)**, **Médio (`M`)** e **Grande (`G`)**, com layout responsivo até **7 colunas** em monitores maiores que `1980px`.
* **Previews visuais sem janelas piscando:**
  * **Serviço silencioso de screenshot** em cascata para sites públicos (`mShots`, `Thum.io`, `Microlink`) + extração local de `og:image`.
  * **Scanner sequencial de faltantes:** botão na barra lateral que percorre um a um os favoritos ainda sem imagem.
  * **Captura passiva ao navegar:** ao visitar um favorito normalmente no Chrome (inclusive sites logados ou `localhost`), a imagem é salva automaticamente no cache local (`IndexedDB`).
* **Organização completa e sincronizada:**
  * Lê e atualiza diretamente seus favoritos reais do Chrome (`chrome.bookmarks`).
  * Crie, edite, mova e exclua favoritos e pastas.
  * **Arraste e solte (Drag & Drop)** para reordenar itens na pasta ou mover cards para outras pastas na barra lateral.
  * **Separadores compatíveis com o Chrome (`──── Seção ────`):** aparecem na grade com edição inline e acompanham o Chrome Sync.
* **Tema Claro e Escuro automático:** acompanha o tema atual do navegador (`prefers-color-scheme`) com alternância manual opcional.
* **Bilíngue (`pt-BR` / `en-US`):** altere o idioma instantaneamente nas Configurações.

### Capturas de tela

**Tema Escuro (Grade):**

![Bookmarks Manager — Tema Escuro (Grade)](docs/images/dark-grid.png)

**Tema Claro (Grade):**

![Bookmarks Manager — Tema Claro (Grade)](docs/images/light-grid.png)

| Modo Lista | Configurações |
| :---: | :---: |
| ![Modo Lista](docs/images/dark-list.png) | ![Configurações](docs/images/dark-settings.png) |

| Novo favorito | Sem preview |
| :---: | :---: |
| ![Novo favorito](docs/images/light-new-bookmark.png) | ![Sem preview](docs/images/dark-no-preview.png) |

| Links quebrados | Confirmar exclusão |
| :---: | :---: |
| ![Links quebrados](docs/images/light-broken-links.png) | ![Confirmar exclusão](docs/images/light-delete-modal.png) |

### Como instalar no Chrome (a partir do GitHub)

1. Baixe o pacote da última versão na aba **Releases** *(ou clique em **Code → Download ZIP**)* e **descompacte** em uma pasta fixa no seu computador (não apague essa pasta depois).
2. Abra o Google Chrome e acesse `chrome://extensions`.
3. Ative a opção **Modo do desenvolvedor** no canto superior direito.
4. Clique em **Carregar sem compactação** e selecione a pasta descompactada (a que contém o arquivo `manifest.json`).
5. Clique no ícone de extensões na barra do Chrome e fixe o **Bookmarks Manager**. Ao clicar no ícone, o gerenciador abre em uma aba dedicada.

*(Compatível também com Edge, Brave, Opera e Vivaldi.)*

### Privacidade e permissões

* **100% local por padrão para dados pessoais:** favoritos, pastas, preferências e o cache de miniaturas (`IndexedDB`) ficam armazenados exclusivamente no seu navegador.
* **Proteção para links privados:** URLs internas (`chrome://`, `localhost`, `*.local`, `127.*`, `192.168.*`, `10.*`, `172.16–31.*`) **nunca** são enviadas a serviços externos de screenshot.
* Caso prefira não enviar nem URLs públicas para serviços externos de screenshot, basta desativar **Serviço silencioso de screenshot** nas Configurações.

### Estrutura do projeto e testes

```text
├── manifest.json
├── DESIGN_SYSTEM.md
├── assets/icons/
├── src/
│   ├── background/service-worker.js
│   ├── components/
│   ├── pages/manager/
│   ├── services/
│   ├── styles/
│   └── utils/
├── docs/testes/
└── tests/
```

Para executar os testes unitários localmente (requer Node.js 20+):

```bash
node --test tests/core-utils.test.mjs
```

---

## English

Chrome Extension (Manifest V3) for visually organizing your browser bookmarks in a paginated grid with cached page previews, real Chrome folder sync, section separators, and automatic Light/Dark mode.

### Key features

* **Paginated Grid & List views:** display **10**, **25**, or **50** bookmarks per page and switch between **Grid** and **List** views.
* **Configurable card sizes:** **Compact (`S`)**, **Medium (`M`)**, and **Large (`L`)** previews, scaling responsively up to **7 columns** on screens wider than `1980px`.
* **Silent preview generation (no flashing windows):**
  * **Silent screenshot cascade** for public websites (`mShots`, `Thum.io`, `Microlink`) plus local `og:image` fallback.
  * **Sequential missing-preview scanner:** one-by-one background scanner from the sidebar.
  * **Passive capture on visit:** visiting any bookmarked page in Chrome (including logged-in or `localhost` pages) automatically saves its preview to local `IndexedDB`.
* **Full Chrome sync:** real-time CRUD for bookmarks, folders, Drag & Drop reordering/moving, and Chrome-compatible section separators (`──── Section ────`).
* **Auto Light/Dark theme & bilingual UI:** follows your browser theme (`prefers-color-scheme`) and switches between **Português (Brasil)** and **English** in Settings.

> See the [Screenshots](#capturas-de-tela) above for Dark/Light grid, list view, settings, filters, and modals.

### Installation from GitHub

1. Download the latest release ZIP *(or **Code → Download ZIP**)* and **extract** it to a permanent folder on your computer.
2. Open `chrome://extensions` in Google Chrome.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
5. Pin **Bookmarks Manager** in the toolbar and click its icon to open the manager tab.

### Privacy & tests

* Private/local URLs (`localhost`, `127.*`, `192.168.*`, `10.*`, `172.16–31.*`, `*.local`, `chrome://`) are **never** sent to external screenshot services.
* You can disable the remote screenshot service anytime in **Settings**.
* Run unit tests with Node.js 20+:

```bash
node --test tests/core-utils.test.mjs
```
