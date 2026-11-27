# Reação a doenças · Wheat Research

Aplicação estática em português para cadastrar, comparar e exportar notas de reação a doenças de cultivares e linhagens de trigo. Usa HTML, CSS e JavaScript, sem backend, sem etapa de compilação e sem dependências de CDN.

Os três materiais iniciais (**EXEMPLO AURORA, EXEMPLO HORIZONTE e EXEMPLO VALE**) e todas as suas notas são fictícios. Não representam avaliações de cultivares reais.

## Abrir

- **GitHub Pages:** acesse o endereço publicado do repositório.
- **No computador:** baixe o ZIP do repositório, extraia a pasta inteira e abra `index.html` no Edge, Chrome ou Firefox atualizado. Mantenha a pasta `vendor` junto dos demais arquivos.
- **Servidor local opcional:** com Node.js 20 ou superior, execute `node server.cjs` nesta pasta e abra `http://127.0.0.1:4173`. Interrompa o servidor com Ctrl+C.

A versão extraída funciona sem internet, inclusive para ler e gerar Excel e exportar gráficos. Para acessar a versão hospedada é necessária conexão; não há service worker nem garantia de acesso offline à URL hospedada. Alguns navegadores restringem o armazenamento de páginas abertas por `file://`; use o servidor local ou o GitHub Pages se aparecer um aviso de salvamento.

## Preencher e organizar

1. Use **+ Incluir genótipo** acima da matriz. Informe um nome único e, opcionalmente, cultivar ou linhagem. O material entra no fim da lista, com notas vazias.
2. Digite **inteiros de 1 a 9** nas células. Apague o conteúdo para indicar ausência de informação. O traço é somente uma indicação visual, nunca um valor armazenado.
3. Cada edição válida atualiza os gráficos imediatamente. Valores inválidos ficam destacados; a última nota válida é preservada. **Escape** desfaz o texto inválido; **Tab** avança entre campos; **Enter** vai à próxima linha; **Shift+Enter**, à anterior.
4. Cole blocos de notas do Excel usando Ctrl+V. O bloco precisa caber nas linhas e colunas disponíveis. Se qualquer célula for inválida, o bloco inteiro é rejeitado, com indicação do erro.
5. Use as **setas** para mover o genótipo com todas as suas notas. Com busca ativa, as setas trocam posições somente com o resultado visível anterior ou seguinte, mantendo as posições relativas dos demais materiais. Os seletores e o Excel respeitam a ordem manual.
6. O **lápis** permite renomear e alterar o tipo. A **lixeira** pede confirmação pelo nome antes de excluir.

Na matriz, na teia e nos seletores das barras, separe os nomes por vírgula para buscar vários genótipos de uma vez. Por exemplo, `Aurora, Vale` mostra os materiais cujo nome contém qualquer um desses termos, na ordem atual.

Os genótipos e as doenças têm identificadores estáveis. Renomear ou reordenar não troca notas nem seleções entre materiais.

## Escalas e resistência

| Comercial | Pesquisa | Classe |
| --- | --- | --- |
| 1 | 9 | AS |
| 2 | 8 | S |
| 3 | 7 | MS/S |
| 4 | 6 | MS |
| 5 | 5 | INT |
| 6 | 4 | MR |
| 7 | 3 | MR/R |
| 8 | 2 | R |
| 9 | 1 | AR |

A base interna usa exclusivamente a escala comercial. A conversão é **Pesquisa = 10 − Comercial**. Ao editar ou importar na escala de pesquisa, a conversão acontece uma única vez, antes de armazenar.

**Comercial 8 e pesquisa 2 têm a mesma classe R e exatamente a mesma cor.** O heatmap usa nove tons suaves, do vermelho ao amarelo e ao verde. Células vazias permanecem vazias em qualquer escala. Tema e escala não alteram o significado biológico das cores.

Os comprimentos das barras e os raios do radar representam a **nota da escala ativa**. Portanto, na pesquisa, maior resistência fica mais perto do centro do radar e em barras mais curtas. A direção aparece junto ao seletor de escala.

## Comparar materiais e configurar doenças

- Selecione **até 3 genótipos** na teia. Use **Desmarcar todos** para zerar a seleção, inclusive dos materiais fora do filtro atual. Um quarto material é bloqueado com mensagem.
- Por padrão, entram apenas doenças com notas para todos os selecionados. As omitidas são listadas. Com menos de três doenças em comum, uma mensagem substitui o radar.
- **Ordenar vértices**, no card da teia, permite escolher as doenças e usar as setas para definir a sequência no sentido horário. A primeira doença incluída e com notas em comum ocupa o topo. Essa ordem é independente das barras e da matriz.
- Cada gráfico de barras tem um seletor com busca. A chave **Comparar dois genótipos** mostra ou oculta o segundo gráfico. Suas escolhas independem do radar.
- **Escolher e ordenar doenças**, acima das barras, permite marcar quais doenças aparecem e usar as setas para ordenar a lista de cima para baixo. A mesma seleção e ordem valem para os dois materiais e para as imagens exportadas. Só as doenças marcadas aparecem nos gráficos. Matriz, Excel e teia mantêm suas próprias ordens. A ordem é salva no navegador e no backup JSON; sessões antigas começam com a ordem que já usavam.
- Dentro desse botão, **Somente com nota** seleciona as doenças avaliadas no material atual; com dois gráficos, exige nota nos dois genótipos. É um atalho aplicado às seleções atuais: use-o novamente depois de trocar materiais, se necessário. **Selecionar todas** recupera a lista completa e **Limpar seleção** remove todas das barras. A escolha é salva no navegador e no backup JSON. Backups anteriores continuam compatíveis e começam com todas as doenças selecionadas.
- **Gerenciar doenças** permite adicionar, renomear, ordenar na matriz/Excel e desativar doenças. Desativar oculta a doença sem apagar as notas; reativar recupera sua exibição.
- **Brusone F. e Brusone E. são campos distintos.** A aplicação nunca os une automaticamente.
- O tema **Azul** ou **Biotrigo** pode ser trocado no cabeçalho. As cores aproximadas das referências, o heatmap e os estilos das séries ficam centralizados em `core.js`. As cores Biotrigo não são apresentadas como códigos oficiais certificados.

## Excel

### Template

**Baixar template Excel** gera `.xlsx` com:

- Aba **Notas**, com **Genótipo** na coluna A, **GID** opcional na B e as doenças ativas a partir da C, na ordem atual. Os nomes e GIDs já cadastrados são preenchidos; as notas ficam vazias.
- Aba **Instruções**, com a escala escolhida, regras, classes e exemplo de conversão.
- Validação de notas inteiras de 1 a 9, com vazios permitidos, até pelo menos a linha 501. O importador valida todas as linhas do arquivo, mesmo além dessa faixa.

Você pode editar os nomes, incluir novas linhas e preencher as notas. Não renomeie cabeçalhos sem cadastrar ou renomear a doença correspondente na aplicação.

O GID é um identificador de controle interno, armazenado como texto no navegador e preservado no Excel e no backup JSON. Arquivos antigos sem essa coluna continuam compatíveis. Para o mesmo genótipo, um GID preenchido atualiza o valor anterior, e um campo vazio o preserva. A importação continua associando registros pelo nome do genótipo.

### Importação

1. Escolha **Importar Excel** e um `.xlsx` com a aba **Notas**.
2. **Confirme explicitamente a escala de origem**, mesmo quando o arquivo já declara uma escala. A escala atual da interface não é presumida como origem.
3. Revise a prévia e os erros, que indicam linha, coluna, valor e motivo. A prévia mostra as primeiras 15 linhas; a validação considera o arquivo inteiro.
4. Escolha **Mesclar** ou **Substituir toda a base**.
5. Confirme a importação. A substituição exige uma confirmação adicional dentro da janela.

Na **mesclagem**, materiais existentes mantêm sua posição; novos são acrescentados na ordem do arquivo. Vazios preservam as notas existentes, salvo se você marcar a opção explícita para apagá-las. Colunas ausentes sempre preservam suas notas na mesclagem. Na **substituição**, vale a ordem do arquivo e doenças ausentes ficam sem nota.

Espaços extras e caixa são normalizados para comparação de nomes. A pontuação é preservada. Duplicatas no arquivo são rejeitadas em todas as suas ocorrências. Cabeçalhos desconhecidos ou duplicados precisam ser corrigidos antes da importação. Erros de registros podem ser corrigidos no arquivo ou excluídos da importação mediante confirmação explícita de **apenas registros válidos**. Nada inválido é importado silenciosamente.

Fórmulas do Excel não são executadas nem aceitas como notas, mesmo com resultado em cache. Converta-as em valores antes de importar.

### Exportação

**Exportar dados Excel** usa a escala ativa e a ordem manual, registrando a escala na aba Instruções. Permite reimportação sem alterar o significado das notas. Exporta as **doenças ativas**. Tipos dos materiais, doenças desativadas, IDs e configurações completas são preservados pelo backup JSON.

## Gráficos e backup

- **SVG:** arquivo vetorial individual com título e fundo opaco. As barras incluem a legenda das classes e de **S.I.** (sem informação), e a teia inclui a legenda dos genótipos. Pode ser redimensionado para apresentações sem perda de nitidez.
- **PNG:** arquivo individual com pelo menos 3.000 pixels de largura, fundo branco no tema azul e creme no Biotrigo. Seletores e botões não aparecem na imagem.
- **Backup → Baixar backup JSON:** inclui todos os genótipos, notas, tipos, IDs, doenças (inclusive desativadas), ordens, tema, escala, seleções e estado da comparação.
- **Restaurar backup JSON:** valida o arquivo e solicita confirmação antes de substituir a sessão.

Os dados são salvos automaticamente em `localStorage`. O indicador de salvamento mostra o estado; se houver falha, a aplicação avisa para baixar um backup. Uma sessão corrompida não é sobrescrita automaticamente. Se outra aba alterar a mesma base, o salvamento desta aba é pausado para evitar sobrescrever as alterações: faça backup e recarregue.

**Os dados não são enviados ao GitHub nem sincronizados entre computadores, navegadores ou colegas.** Limpar os dados do navegador remove a sessão. Acesso por `file://`, servidor local e GitHub Pages corresponde a origens de armazenamento diferentes; use backup JSON para transferir sua base.

## Publicação no GitHub Pages

A **Lista fixa com senha** abre uma base de consulta separada da base local. Somente o arquivo `lista-fixa.enc.json`, criptografado com AES-256-GCM, é publicado. A senha é usada no navegador para abrir a lista. Nomes, GIDs e notas da lista aberta ficam em memória até bloquear ou sair da página. Gráficos exportados enquanto a lista está aberta podem incluir os nomes.

Para preparar uma lista, execute localmente `node scripts/preparar-lista-fixa.cjs PLANILHA.xlsx commercial SENHA.txt` (use `research` para a escala Pesquisa). Informe um caminho de senha fora do repositório. A ferramenta gera uma senha aleatória e o arquivo criptografado. Publique apenas o arquivo `lista-fixa.enc.json` e compartilhe a senha por um canal interno. Para gerar outra versão, prepare-a em uma cópia do repositório sem o arquivo criptografado existente. Uma senha nova protege a versão nova. Cópias antigas continuam acessíveis com a senha anterior.

O projeto não precisa de build:

1. Envie estes arquivos para a branch `main` do repositório.
2. Em **Settings → Pages**, escolha **Deploy from a branch**, branch **main** e pasta **/ (root)**.
3. Salve e aguarde o deploy do GitHub Pages. O arquivo `.nojekyll` mantém a publicação estática direta.

Todos os caminhos dos assets são relativos, para funcionar em `https://<conta>.github.io/<repositorio>/`. Nenhum token ou dado de autenticação deve ser colocado no código. Publique somente os arquivos da aplicação; avaliações reais ficam no navegador ou nos backups que você baixar.

## Desenvolvimento e verificação

```sh
node --test tests/core.test.cjs
node server.cjs
```

Não é necessário instalar pacotes para rodar a aplicação, o servidor ou os 34 testes de domínio/Excel. Para reproduzir também as 23 verificações da interface em DOM simulado, execute `npm ci` e `npm run test:ui`. Happy DOM é uma dependência apenas de desenvolvimento; não é carregado pela aplicação. Veja `VERIFICACAO.md` para a cobertura e os limites de verificação desta entrega.

| Arquivo | Responsabilidade |
| --- | --- |
| `index.html`, `styles.css` | Estrutura, acessibilidade e layout responsivo |
| `core.js` | Estado, IDs, conversão, classes, paleta, ordenação, validações e importação |
| `charts.js` | Radar e barras SVG; mesmo desenho usado nas exportações |
| `excel.js` | Template, leitura e exportação de `.xlsx` |
| `app.js` | Eventos, edição, diálogos, persistência e downloads |
| `vendor/` | ExcelJS 4.4.0 e licença MIT, incluídos localmente |
| `vendor/fonts/` | Montserrat local (regular, semibold e bold), licença OFL e fontes incorporadas nas exportações |
| `server.cjs` | Servidor local opcional, limitado ao computador |
| `tests/core.test.cjs` | Verificações automatizadas sem dependências adicionais |

## Limites

- Aplicação de uso local, sem login, backend, base compartilhada ou sincronização.
- Limite de 5.000 genótipos, 200 doenças e arquivos de 20 MB. A matriz completa é renderizada no navegador; bases próximas do limite podem ficar lentas, especialmente em tablets.
- O radar exige três doenças em comum. Muitos eixos reduzem a legibilidade; selecione um conjunto de doenças relevante à comparação.
- PNGs acima de 16.000 pixels de altura ou 45 milhões de pixels são bloqueados; use SVG nesses casos.
- A biblioteca Excel é local. Se `vendor/exceljs-4.4.0.min.js` faltar, o app avisa e os recursos de Excel ficam indisponíveis.
- A inspeção visual em navegador desta entrega depende das ferramentas disponíveis e está detalhada no relatório de verificação.

## Dependência incluída

[ExcelJS 4.4.0](https://github.com/exceljs/exceljs/tree/v4.4.0), licença MIT em `vendor/EXCELJS-LICENSE.txt`. Distribuição obtida de `https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js`; esse endereço é apenas a origem do arquivo, não uma dependência em execução.

SHA-256 do bundle: `7e49da68588e250dbb8bba190d2caa8ab3787cc0284bda1d8b2f805c4df742c9`.

A interface e os gráficos usam **Montserrat**, distribuição `@fontsource/montserrat` 5.3.0, subconjunto Latin (inclui os caracteres do português), pesos 400, 600 e 700. Os arquivos WOFF2 e a licença SIL Open Font License 1.1 estão em `vendor/fonts/`. A fonte também é incorporada como dados nos SVGs usados para exportar SVG/PNG, sem depender de instalação da fonte no computador. A aplicação não consulta Google Fonts nem outros serviços de fonte durante o uso.
