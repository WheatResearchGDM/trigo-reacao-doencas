(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'), require('./vendor/exceljs-4.4.0.min.js'));
  else root.WheatExcel = factory(root.WheatCore, root.ExcelJS);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, ExcelJS) {
  'use strict';
  function check() { if (!ExcelJS?.Workbook) throw new Error('A biblioteca Excel não carregou. Confira se a pasta vendor está junto do index.html e recarregue a página.'); }
  async function createWorkbook(state, template = false) {
    check();
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Wheat Research';
    workbook.created = new Date();
    const sheet = workbook.addWorksheet('Notas'), diseases = C.activeDiseases(state);
    const firstDiseaseColumn = 3;
    const lastColumn = firstDiseaseColumn + diseases.length - 1;
    sheet.addRow(['Genótipo', 'GID', ...diseases.map(d => d.name)]);
    state.genotypes.forEach(g => {
      const notes = diseases.map(d => template ? null : C.toDisplay(C.getNote(g, d.id), state.scale));
      sheet.addRow([g.name, g.gid ?? null, ...notes]);
    });
    const lastRow = Math.max(501, state.genotypes.length + 101);
    sheet.columns.forEach((column, i) => { column.width = i ? 18 : 32; });
    sheet.getColumn(2).numFmt = '@';
    sheet.getRow(1).height = 30;
    sheet.getRow(1).eachCell(cell => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D3B5F' } }; cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }; cell.alignment = { vertical: 'middle', horizontal: 'center' }; });
    for (let col = firstDiseaseColumn; col <= lastColumn; col++) {
      const letter = sheet.getColumn(col).letter;
      sheet.dataValidations.add(`${letter}2:${letter}${lastRow}`, { type: 'whole', operator: 'between', allowBlank: true, formulae: [1, 9], showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Nota inválida', error: 'Digite um inteiro de 1 a 9 ou deixe vazio.', showInputMessage: true, promptTitle: `Escala ${C.scaleName(state.scale)}`, prompt: C.direction(state.scale) });
    }
    if (!template) state.genotypes.forEach((g, r) => diseases.forEach((d, c) => {
      const cell = sheet.getCell(r + 2, c + firstDiseaseColumn), note = C.getNote(g, d.id);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + C.heatColor(note).slice(1) } };
      cell.alignment = { horizontal: 'center' }; cell.font = { color: { argb: 'FF24342F' } };
    }));
    sheet.views = [{ state: 'frozen', xSplit: 1, ySplit: 1 }];
    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, sheet.rowCount), column: lastColumn } };
    const instructions = workbook.addWorksheet('Instruções');
    const classHeader = ['Comercial', 'Pesquisa', 'Classe', 'Descrição'];
    [
      ['WHEAT RESEARCH — NOTAS DE REAÇÃO A DOENÇAS'],
      ['Escala', C.scaleName(state.scale)],
      ['Direção', C.direction(state.scale)],
      ['Preenchimento', 'Uma linha por genótipo. Notas inteiras de 1 a 9; vazio significa sem informação.'],
      ['GID', 'Identificador opcional de controle interno. Preencha como texto para manter zeros à esquerda. Um GID vazio preserva o identificador já cadastrado para o mesmo genótipo.'],
      ['Importação', 'Confirme a escala de origem no aplicativo. Não altere os cabeçalhos da aba Notas.'],
      ['Mesclagem', 'Vazios preservam notas existentes, salvo opção explícita de apagamento.'],
      ['Conversão', 'Pesquisa = 10 − Comercial. Exemplo: Comercial 8 = Pesquisa 2 = classe R.'],
      ['Doenças', 'Brusone F. e Brusone E. são variáveis distintas.'],
      ['Modelo', template ? 'Template com nomes atuais e notas vazias. Edite os nomes e preencha as avaliações na aba Notas.' : 'Exportação na ordem manual atual; os tipos dos materiais e as configurações ficam no backup JSON.'],
      ['Demonstração', 'Materiais com EXEMPLO no nome são fictícios; não usar suas notas como avaliação real.'],
      [], classHeader,
      ...C.CLASSES.map((value, i) => [i + 1, 9 - i, value, C.CLASS_NAMES[i]])
    ].forEach(row => {
      const added = instructions.addRow(row);
      if (row === classHeader) added.font = { bold: true };
    });
    instructions.columns = [{ width: 24 }, { width: 96 }, { width: 16 }, { width: 52 }];
    instructions.eachRow(row => { row.alignment = { wrapText: true, vertical: 'top' }; row.height = 32; });
    instructions.getRow(1).font = { bold: true, size: 16, color: { argb: 'FF1D3B5F' } };
    return workbook;
  }
  function cellValue(value) {
    if (value == null) return null;
    if (typeof value === 'object') {
      if (value.richText) return value.richText.map(part => part.text).join('');
      // Fórmulas são rejeitadas: resultados em cache podem estar desatualizados.
      return value;
    }
    return value;
  }
  async function readWorkbook(buffer) {
    check();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.getWorksheet('Notas');
    if (!sheet) throw new Error('A aba “Notas” não foi encontrada. Use o template da aplicação.');
    if (sheet.rowCount > 5001 || sheet.columnCount > 202) throw new Error('Arquivo acima do limite: 5.000 genótipos e 200 doenças. Divida o arquivo antes de importar.');
    let width = 0;
    sheet.getRow(1).eachCell({ includeEmpty: false }, (_, col) => { width = Math.max(width, col); });
    if (!width) throw new Error('A aba Notas está vazia.');
    const rows = [];
    for (let r = 1; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r), n = r === 1 ? width : Math.max(width, row.actualCellCount ? row.cellCount : 0);
      rows.push(Array.from({ length: n }, (_, i) => cellValue(row.getCell(i + 1).value)));
    }
    const instructions = workbook.getWorksheet('Instruções');
    const detected = instructions?.getCell('A2').text === 'Escala' ? instructions.getCell('B2').text : null;
    return { rows, detected };
  }
  return { check, createWorkbook, readWorkbook };
});
