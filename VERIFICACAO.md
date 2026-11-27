# Verificação da entrega

Verificação realizada em 26/11/2026. Node.js 24.22.3 no Windows.

## Executado

Comando: `node --test tests/core.test.cjs`.

**34 testes passaram, sem falhas.** Incluem arquivos `.xlsx` reais gerados e lidos novamente pela biblioteca incluída.

| Grupo | Casos verificados |
| --- | --- |
| Integridade das escalas | Comercial 8 → pesquisa 2 → comercial 8, classe R, mesma cor, 100 alternâncias sem alterar a base interna, reversibilidade de todas as notas |
| Ausências e validação | Nulos permanecem nulos; zero, decimais, fórmulas, texto e valores fora de 1–9 são rejeitados |
| Heatmap | Nove cores distintas; paleta de resistência independente do tema |
| Cadastro | Inclusão com notas vazias no final, nomes duplicados/vazios rejeitados, renomeação preservando ID |
| Ordenação | Linha inteira e notas preservadas, limites das setas, busca com itens ocultos, seleções e identidade visual mantidas, ordem após serialização e restauração |
| Exclusão | Remoção de referências inválidas; exclusão de todos os materiais aceita sem referências órfãs |
| Radar | Seleção de zero a três materiais; quarto bloqueado; doenças com ausência omitidas; mínimo de três eixos; Brusone F. e E. separadas |
| Doenças | Ordem independente do radar; desativação sem perda das notas |
| Colagem | Blocos com tabulações e quebras de linha; conversão da pesquisa; vazios; rejeição atômica de blocos inválidos ou fora dos limites |
| Importação | Confirmação de origem; duplicatas e nomes vazios; linha/coluna/valor dos erros; normalização de caixa/espaços sem remover pontuação; cabeçalhos desconhecidos/duplicados |
| Mesclagem | Ordem existente preservada, novos na ordem do arquivo, vazios preservados por padrão e apagamento explícito |
| Substituição | Confirmação obrigatória, confirmação de válidos, adoção da ordem do arquivo, manutenção de IDs de materiais reconhecidos |
| Backup | Restauração de dados e todas as configurações; rejeição de versões, notas, IDs e referências inválidas |
| Excel | Ordem manual, escala declarada, validação inteira, cores, template com doenças ativas e notas vazias, exportação/reimportação nas duas escalas sem perda semântica |
| SVG | Títulos, escala, classes, fundo opaco, ausência de dados e direção da resistência; nomes tratados como texto escapado |

Todos os scripts passaram em `node --check`. O servidor local retornou HTTP 200 para a aplicação.

Também passaram **24 verificações da interface em DOM simulado (Happy DOM 20.8.4)**: inicialização dos três gráficos, atualização imediata após edição, preservação de cor entre escalas, rejeição de nota inválida, recuperação com Escape, conversão de edição na pesquisa, ausências, tema, inclusão e foco, bloqueio do quarto material, seletores de barras independentes, busca/setas, renomeação, desativação/reativação de doenças, confirmação de exclusão e recarga da sessão. Incluem o botão de doenças, os atalhos de seleção, atualização simultânea das duas barras, preservação da matriz/radar, fonte nas exportações, importação com GID oculto e limpeza da seleção da teia com busca ativa e recarga. A lista fixa e a base local foram testadas com senha incorreta, abertura, bloqueio e saída da página. Os testes verificam que os nomes de genótipos salvos na base local ficam fora da interface até a abertura com senha. São verificações de eventos e elementos, sem renderização visual de navegador. Os diálogos e a rolagem são simulados no teste.

Os testes de domínio adicionais verificam migração dos backups antigos, seleção vazia, IDs inválidos, ordem das doenças, renomeação, desativação/reativação sem perda de notas, filtro com um ou dois materiais e inclusão exata dos três arquivos Montserrat nas exportações SVG.

Para reproduzi-las: `npm ci` e `npm run test:ui`. O código está em `tests/ui-check.mjs`.

## Inspeção visual e testes interativos

A prévia integrada do Codex não conseguiu anexar o navegador. A tentativa de inspeção pelo Edge foi interrompida pelo Computer Use porque a ferramenta não conseguiu identificar com segurança a URL ativa. Não há aprovação visual de desktop/tablet nem confirmação de download PNG pelo navegador nesta execução.

Os SVGs são calculados pelo mesmo módulo usado na interface e na exportação. Foram rasterizados com resvg 2.6.2 em imagens de 3.000 px de largura. O radar azul/comercial e as barras Biotrigo/pesquisa foram inspecionados: títulos, legendas e rótulos íntegros, fundos opacos, gradientes e classes corretos. Essa inspeção dos gráficos não substitui a verificação do layout completo em navegador ou tablet físico.

Após a alteração de fonte, o radar e as barras filtradas do tema Biotrigo foram novamente rasterizados e inspecionados, em 1.800 px de largura, usando os mesmos arquivos Montserrat da aplicação (pesos 400/600/700 convertidos de WOFF2 para TTF apenas no ambiente de verificação). Títulos e rótulos ficaram íntegros e legíveis; as barras omitiram a doença sem nota selecionada pelo filtro. O download PNG pelo navegador continua sem verificação visual automatizada.

O layout tem pontos de adaptação em 1.100 px e 760 px: barras empilhadas, controles redistribuídos, matriz com rolagem horizontal, cabeçalho e identificação fixos. Essa adaptação está implementada, mas não foi certificada em tablet físico.

## Reproduzir

1. Execute `node --test tests/core.test.cjs`.
2. Execute `node server.cjs` e abra o endereço exibido.
3. Edite uma nota, confira os gráficos, troque escalas e temas.
4. Inclua um material, use as setas com e sem busca, recarregue e confira a ordem.
5. Use seleções independentes de barras e até três materiais no radar.
6. Exporte Excel em ambas as escalas e reimporte, confirmando a origem correta.
7. Baixe/restaure um backup JSON e compare as configurações.
8. Exporte SVG/PNG, confira os rótulos e teste em uma janela com cerca de 800 px de largura.

## Ordenação independente dos gráficos

Foram verificados os controles de subir/descer das barras e da teia, limites de primeira/última posição, doenças desativadas, independência das ordens da matriz, preservação de notas e seleções, atualização dos SVGs dos dois gráficos de barras, sequência horária do radar, salvamento/recarga, migração de backups sem barOrder e inclusão de novas doenças no fim de cada ordem. Os 32 testes de domínio e as 20 verificações de DOM passaram.
