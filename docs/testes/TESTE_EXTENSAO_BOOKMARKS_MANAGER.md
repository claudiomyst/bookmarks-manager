# Roteiro de Teste Manual — Bookmarks Manager (Extensão Chrome MV3)

## Pré-requisitos
- Google Chrome instalado no computador.
- Pasta do projeto: `c:\Users\claud\OneDrive\Área de Trabalho\bookmarks manager`.

---

## 1. Carregar a extensão no Chrome
1. Abra o Google Chrome e acesse `chrome://extensions`.
2. Ative a chave **Modo do desenvolvedor** no canto superior direito.
3. Clique em **Carregar sem compactação**.
4. Selecione a pasta raiz `bookmarks manager` (onde está o arquivo `manifest.json`).
5. **Esperado:** A extensão **Bookmarks Manager** (`v0.1.0`) aparece na lista sem erros e com o ícone azul de grade + marcador. Fixe o ícone na barra de ferramentas se desejar acesso rápido.

## 2. Abertura dedicada e sincronização real com pastas
1. Clique no ícone do **Bookmarks Manager** na barra do Chrome.
2. **Esperado:** Uma nova aba dedicada é aberta (estilo configurações do Chrome), exibindo seus filtros rápidos (*Todos os favoritos*, *Sem preview*, *Links quebrados*), suas pastas reais do Chrome (*Barra de favoritos*, *Outros favoritos*, etc.) e o selo verde **Sincronizado com o Chrome**.
3. Clique novamente no ícone da extensão a partir de outra aba.
4. **Esperado:** O Chrome foca a aba do Bookmarks Manager já aberta em vez de duplicá-la.

## 3. Tema Automático (Claro/Escuro acompanhando o navegador)
1. Com a opção padrão **Tema: Automático**, observe se o Bookmarks Manager acompanha o tema atual do seu Chrome/Windows (Claro ou Escuro).
2. Alterne o tema do Chrome/Windows ou clique no botão **Tema: Automático** no topo para ciclar entre **Automático → Claro → Escuro**.
3. Recarregue a aba (`F5`).
4. **Esperado:** A preferência escolhida persiste após recarregar e todo o contraste de textos, cards, sidebar e botões permanece legível.

## 4. Paginação (10 / 25 / 50), Grade/Lista e Busca (`Ctrl + K`)
1. Escolha uma pasta com mais de 25 favoritos e confirme a exibição de **10 / pág**.
2. Alterne para **25 / pág** e **50 / pág** e verifique a atualização da contagem no rodapé (`Mostrando 1–25 de ...` / `1–50`) e dos botões de paginação.
3. Alterne entre **Grade** e **Lista** e confira a exibição compacta em linhas.
4. Pressione `Ctrl + K` (ou `/`), digite parte de um título, pasta ou URL e pressione `Esc` para limpar.
5. **Esperado:** A busca filtra instantaneamente sem recarregar a página.

## 5. Captura silenciosa de previews (sem janelas piscando) e cache IndexedDB
1. Em um card com estado **Preview não capturado**, clique em **Capturar agora**.
2. **Esperado:** O card exibe o estado de carregamento e salva o preview silenciosamente em segundo plano (nenhuma janela abre ou pisca na tela), atualizando o contador **Cache de previews** no rodapé da barra lateral.
3. Clique em **Capturar página (10)** (ou 25/50) na barra da pasta.
4. **Esperado:** Aparece a barra de progresso com o botão **Cancelar**, capturando os favoritos visíveis em paralelo sem abrir janelas. Ao recarregar a aba (`F5`), os previews continuam carregando instantaneamente do cache local.
5. Abra um favorito (ou `localhost`) em outra aba normal do Chrome; aguarde 1 segundo e volte para a aba do Bookmarks Manager.
6. **Esperado:** A captura passiva salva automaticamente a imagem real da página visitada no cache local.

## 6. CRUD de Favoritos, Pastas, Separadores (`──── Seção ────`) e Drag & Drop
1. Clique em **+ Novo favorito**, tente enviar vazio ou com `javascript:alert(1)` para validar as mensagens de erro inline, depois salve uma URL válida (`https://...`).
2. Passe o mouse sobre um card e teste as ações rápidas: **Abrir**, **Recapturar**, **Editar** (tente mover para outra pasta pelo seletor do modal) e **Excluir**.
3. Clique em **+ Separador**, informe um nome (ex.: `Referências`) e confirme no gerenciador nativo do Chrome (`Ctrl+Shift+O`) que o marcador aparece como `──── Referências ────`.
4. Dê duplo clique ou clique no ícone de lápis no separador para renomeá-lo inline; teste arrastar um card para reordenar ou soltá-lo sobre outra pasta na barra lateral.
5. **Esperado:** Todas as alterações refletem imediatamente nos favoritos reais do Chrome.

## 7. Responsividade e Acessibilidade
1. Pelo DevTools (`F12` → Toggle Device Toolbar), inspecione a tela em `1440px` (5 colunas), `768px` (3 colunas + menu lateral retrátil) e `375px` (1 coluna + menu drawer + botões com área de toque >= 44px).
2. Navegue usando apenas `Tab`, `Shift+Tab`, `Enter` e `Esc`.
3. **Esperado:** Nenhuma barra horizontal indesejada, foco sempre visível e todos os modais fecham com `Esc`.
