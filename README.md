# Folha

[Abra o editor](https://leonardoosse.github.io/markdown-viewer/) para editar Markdown no navegador.

- **Abrir** lê um arquivo local em UTF-8. O botão de nova página cria um documento vazio.
- **Código** sincroniza a rolagem entre o texto e a prévia nos dois sentidos. Usa os títulos como referências e preserva a sintaxe digitada. As quebras de linha são normalizadas para LF.
- **Visual** reúne prévia e edição em uma página. Use **Editar diagrama** para ajustar o Mermaid e **Ocultar código** para recolher o bloco. O editor usa Tiptap. Ao editar, o conteúdo é convertido novamente para Markdown. Sintaxes personalizadas, HTML e metadados podem mudar ou se perder. Prefira Código nesses casos.
- **Mermaid** insere um fluxograma de exemplo. Edite o bloco de código para atualizar a prévia. Em telas pequenas, toque em Prévia no rodapé.
- **Salvar** (Ctrl ou Cmd + S) solicita o download de uma cópia. Confira o download antes de sair. Não há armazenamento automático.

O editor processa o documento no navegador. Na prévia, imagens HTTPS só são buscadas ao clicar em Carregar imagem. O servidor precisa permitir acesso via CORS e servir a imagem diretamente.

## Desenvolvimento

Use Node.js 22.12+ e execute `npm ci` e `npm run dev`. Para testar a versão de produção com Chrome instalado, execute `npm run build` e `npm test`. O GitHub Pages serve a pasta compilada dist publicada na raiz da branch gh-pages.

## Documentos vinculados

Use **Pasta** para escolher a pasta comum aos documentos e imagens. O navegador só dá acesso aos arquivos selecionados. O editor abre o README.md da raiz quando disponível. Use a lista para escolher outro documento.

Caminhos como `![Mapa](imagens/mapa.png)` e `[Guia](../guia.md)` são relativos ao documento atual. Clique no link para abrir o arquivo na mesma página. **Voltar** recupera o documento anterior. Os rascunhos ficam na memória enquanto a pasta estiver aberta. Salve cada arquivo alterado separadamente.
