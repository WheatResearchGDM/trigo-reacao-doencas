const test = require('node:test');
const FixedList = require('../fixed-list.js');
const assert = require('node:assert/strict');
const C = require('../core.js');
const Charts = require('../charts.js');
const X = require('../excel.js');

test('comercial 8 → pesquisa 2 → comercial 8 preserva classe R, cor e base interna', () => {
  const s = C.createState(), original = JSON.stringify(s.genotypes), color = C.heatColor(8);
  for (let i = 0; i < 100; i++) {
    s.scale = 'research'; assert.equal(C.toDisplay(8, s.scale), 2);
    assert.equal(C.heatColor(C.toCommercial(2, s.scale)), color);
    assert.equal(C.classification(C.toCommercial(2, s.scale)), 'R');
    s.scale = 'commercial'; assert.equal(C.toDisplay(8, s.scale), 8);
  }
  assert.equal(JSON.stringify(s.genotypes), original);
});
test('as nove classes e ambas as escalas são reversíveis; ausências permanecem nulas', () => {
  for (let i = 1; i <= 9; i++) assert.equal(C.toCommercial(C.toDisplay(i, 'research'), 'research'), i);
  assert.equal(C.toDisplay(null, 'research'), null); assert.equal(C.toCommercial(null, 'research'), null);
  assert.equal(C.getNote({ notes: {} }, 'd0'), null);
  assert.deepEqual(C.CLASSES, ['AS', 'S', 'MS/S', 'MS', 'INT', 'MR', 'MR/R', 'R', 'AR']);
});
test('heatmap tem nove tons distintos e independe do tema', () => {
  assert.equal(new Set(C.HEAT).size, 9);
  const s = C.createState(), colors = Array.from({ length: 9 }, (_, i) => C.heatColor(i + 1));
  s.theme = 'biotrigo'; assert.deepEqual(colors, Array.from({ length: 9 }, (_, i) => C.heatColor(i + 1)));
});
test('validação rejeita zeros, decimais, textos, fórmulas e valores fora da escala', () => {
  for (const value of ['0', 0, -1, 10, '3.2', 3.2, '3,0', 'NaN', '—', '1e0', '=1+1', true, { formula: '1+1', result: 2 }, Infinity]) assert.equal(C.parseNote(value).valid, false, String(value));
  for (const value of ['', '  ', null, undefined]) assert.deepEqual(C.parseNote(value), { valid: true, value: null });
  assert.equal(C.parseNote(' 8 ').value, 8);
});
test('inclusão usa ID estável, notas vazias e posição final; nomes duplicados são rejeitados', () => {
  const s = C.createState(), g = C.addGenotype(s, '  LIN  004 ', 'linhagem');
  assert.equal(g.name, 'LIN 004'); assert.equal(s.genotypes.at(-1).id, g.id); assert.equal(C.getNote(g, 'd0'), null);
  assert.throws(() => C.addGenotype(s, 'lin 004'), /já/); assert.throws(() => C.addGenotype(s, '  '), /nome/);
  const id = g.id; g.name = C.validateName('Novo nome', s.genotypes, id); assert.equal(g.id, id);
});
test('setas movem linha inteira, mantêm notas, seleções e identidade visual', () => {
  const s = C.createState(), before = JSON.stringify(s.genotypes[0]), radar = [...s.radarIds], bars = [...s.barIds];
  assert.equal(C.moveGenotype(s, 'g0', -1), false); assert.equal(C.moveGenotype(s, 'g2', 1), false);
  assert.equal(C.moveGenotype(s, 'g0', 1), true); assert.equal(JSON.stringify(s.genotypes[1]), before);
  assert.deepEqual(s.radarIds, radar); assert.deepEqual(s.barIds, bars);
  const roundtrip = C.validateState(JSON.parse(JSON.stringify(s))); assert.deepEqual(roundtrip.genotypes.map(g => g.id), ['g1', 'g0', 'g2']);
});
test('busca por vários termos move apenas as posições visíveis', () => {
  const s = C.createState(); s.genotypes[0].name = 'A Visível'; s.genotypes[2].name = 'C Visível';
  const hidden = s.genotypes[1], ids = [...s.barIds];
  const search = ' C VIS, , a visível, C VIS, ';
  assert.deepEqual(C.visibleGenotypes(s, search).map(g => g.id), ['g0', 'g2']);
  assert.equal(C.visibleGenotypes(s, ' , , ').length, 3);
  assert.equal(C.moveGenotype(s, 'g0', -1, search), false);
  assert.equal(C.moveGenotype(s, 'g0', 1, search), true);
  assert.deepEqual(s.genotypes.map(g => g.id), ['g2', 'g1', 'g0']); assert.equal(s.genotypes[1], hidden); assert.deepEqual(s.barIds, ids);
  assert.equal(C.moveGenotype(s, 'g0', 1, search), false);
});
test('exclusão remove referências inválidas e aceita base vazia', () => {
  const s = C.createState(); C.removeGenotype(s, 'g0');
  assert.ok(!s.radarIds.includes('g0')); assert.ok(!s.barIds.includes('g0'));
  C.removeGenotype(s, 'g1'); C.removeGenotype(s, 'g2'); assert.deepEqual(s.radarIds, []); assert.deepEqual(s.barIds, [null, null]);
  assert.doesNotThrow(() => C.validateState(s));
});
test('radar permite seleção vazia, preserva essa escolha e bloqueia o quarto material', () => {
  const s = C.createState(); C.selectRadar(s, 'g1', false); assert.equal(s.radarIds.length, 1);
  C.selectRadar(s, 'g0', false);
  assert.deepEqual(C.validateState(s).radarIds, []);
  const g = C.addGenotype(s, 'QUARTO');
  assert.deepEqual(s.radarIds, []);
  C.selectRadar(s, 'g0', true); C.selectRadar(s, 'g1', true); C.selectRadar(s, 'g2', true);
  assert.throws(() => C.selectRadar(s, g.id, true), /máximo 3/); assert.equal(s.radarIds.length, 3);
});
test('radar omite ausências e exige três doenças; Brusone F. e E. continuam distintas', () => {
  const s = C.createState(), data = C.radarData(s);
  assert.equal(data.diseases.length, 9); assert.equal(data.omitted[0].name, 'Brusone F.');
  assert.ok(data.diseases.some(d => d.name === 'Brusone E.'));
  s.radarIncluded = ['d0', 'd1']; assert.equal(Charts.radar(s).svg, null);
});
test('ordens independentes e desativação preservam todas as notas', () => {
  const s = C.createState(), radar = [...s.radarOrder], before = JSON.stringify(s.genotypes);
  s.diseases.reverse(); assert.deepEqual(s.radarOrder, radar);
  s.diseases[0].active = false; assert.equal(C.activeDiseases(s).length, 9); assert.equal(JSON.stringify(s.genotypes), before);
});
test('colagem converte pesquisa e mantém vazios; bloco inválido é atômico', () => {
  const s = C.createState(); s.scale = 'research';
  assert.equal(C.applyPaste(s, 'g0', 'd0', '2\t\r\n3\t4'), 4);
  assert.equal(s.genotypes[0].notes.d0, 8); assert.equal(s.genotypes[0].notes.d1, null); assert.equal(s.genotypes[1].notes.d1, 6);
  const before = JSON.stringify(s.genotypes);
  assert.throws(() => C.applyPaste(s, 'g0', 'd0', '8\t0'), /Nenhuma/); assert.equal(JSON.stringify(s.genotypes), before);
  assert.throws(() => C.applyPaste(s, 'g2', 'd9', '1\t2'), /ultrapassa/);
});
test('validação Excel detecta duplicatas, vazios, valores inválidos e linhas exatas', () => {
  const s = C.createState(), report = C.validateImport(s, [['Genótipo', 'Mosaico'], ['DUP', 2], [' dup ', 3], ['', 4], ['Válido', 8], ['Inválido', 0]], 'commercial');
  assert.deepEqual(report.records.map(r => r.name), ['Válido']);
  assert.ok(report.errors.some(e => e.row === 6 && e.column === 'Mosaico' && e.value === '0'));
  assert.ok(report.errors.some(e => e.row === 4 && e.column === 'Genótipo'));
  assert.ok(report.warnings[0].includes('ausentes'));
});
test('cabeçalhos normalizam espaços e caixa sem apagar pontuação nem unir Brusones', () => {
  const s = C.createState(), valid = C.validateImport(s, [[' genótipo ', ' BRUSONE F. ', 'brusone e.'], ['Teste', 6, 8]], 'commercial');
  assert.equal(valid.structuralError, false); assert.equal(valid.records[0].notes.d8, 6); assert.equal(valid.records[0].notes.d9, 8);
  const invalid = C.validateImport(s, [['Genótipo', 'Brusone F'], ['Teste', 8]], 'commercial'); assert.equal(invalid.structuralError, true);
  const duplicate = C.validateImport(s, [['Genótipo', 'Mosaico', ' mosaico '], ['Teste', 2, 3]], 'commercial'); assert.equal(duplicate.structuralError, true);
});
test('origem exige confirmação explícita e notas de pesquisa são armazenadas em comercial', () => {
  const s = C.createState(), rows = [['Genótipo', 'Mosaico'], ['Novo', 2]];
  assert.equal(C.validateImport(s, rows, '').structuralError, true);
  const report = C.validateImport(s, rows, 'research'); C.applyImport(s, report); assert.equal(s.genotypes.at(-1).notes.d0, 8);
});
test('mesclagem preserva ordem e vazios; novos entram na ordem do arquivo', () => {
  const s = C.createState(), oldNote = s.genotypes[0].notes.d0;
  const report = C.validateImport(s, [['Genótipo', 'Mosaico'], ['Novo B', 6], [' exemplo  aurora ', null], ['Novo A', 7]], 'commercial');
  C.applyImport(s, report); assert.equal(s.genotypes[0].notes.d0, oldNote);
  assert.deepEqual(s.genotypes.map(g => g.name), ['EXEMPLO AURORA', 'EXEMPLO HORIZONTE', 'EXEMPLO VALE', 'Novo B', 'Novo A']);
  C.applyImport(s, report, { clearEmpty: true }); assert.equal(s.genotypes[0].notes.d0, null);
});
test('importação de válidos e substituição exigem confirmação; substituição adota ordem do arquivo', () => {
  const s = C.createState(), report = C.validateImport(s, [['Genótipo', 'Mosaico'], ['EXEMPLO VALE', 2], ['Novo', 5], ['Inválido', 0]], 'commercial');
  assert.throws(() => C.applyImport(s, report), /explicitamente/);
  assert.throws(() => C.applyImport(s, report, { mode: 'replace', validOnly: true }), /substituição/);
  C.applyImport(s, report, { mode: 'replace', validOnly: true, replaceConfirmed: true });
  assert.deepEqual(s.genotypes.map(g => g.name), ['EXEMPLO VALE', 'Novo']); assert.equal(s.genotypes[0].id, 'g2');
  assert.equal(C.getNote(s.genotypes[0], 'd1'), null);
});
test('backup restaura IDs, notas, ordens, tema, escala e seleções sem perda', () => {
  const s = C.createState(); s.theme = 'biotrigo'; s.scale = 'research'; s.genotypes.reverse(); s.radarOrder.reverse(); s.compare = false;
  assert.deepEqual(C.validateState(JSON.parse(JSON.stringify(s))), s);
});
test('backup rejeita versões, notas e referências inválidas sem reparo silencioso', () => {
  for (const mutate of [s => s.version = 4, s => s.genotypes[0].notes.d0 = 0, s => s.radarIds.push('missing'), s => s.genotypes[1].id = 'g0', s => s.diseases[0].id = '__proto__', s => s.nextStyle = -1, s => s.diseases[1].name = 'Mosaico']) {
    const s = C.createState(); mutate(s); assert.throws(() => C.validateState(s), /Backup inválido/);
  }
});
test('gráficos escapam nomes como texto e mantêm identidade durante seleção e reordenação', () => {
  const s = C.createState(); s.genotypes[0].name = '<img src=x onerror=alert(1)>';
  const before = Charts.styleFor(s.genotypes[0], C.THEMES.blue);
  C.moveGenotype(s, 'g0', 1); s.radarIds.reverse();
  assert.deepEqual(Charts.styleFor(s.genotypes[1], C.THEMES.blue), before);
  const svg = Charts.radar(s).svg; assert.ok(svg.includes('&lt;img')); assert.ok(!svg.includes('<img'));
});
test('barras têm legenda completa e S.I.; radar não tem rodapé', () => {
  const s = C.createState(); s.theme = 'biotrigo';
  for (const scale of ['commercial', 'research']) {
    s.scale = scale;
    const radar = Charts.radar(s).svg, bars = Charts.bars(s, 'g1');
    assert.match(radar, /fill="#FBF8EF"/);
    assert.doesNotMatch(radar, /em direção (ao centro|à borda)|Sem nota em todos|Todas as doenças selecionadas|bar-class-legend/);
    assert.doesNotMatch(radar, />Escala (Pesquisa|Comercial) ·/);
    assert.doesNotMatch(bars, />Escala (Pesquisa|Comercial) ·/);
    assert.match(bars, />S\.I\.<\/text>/);
    const legend = bars.match(/<text [^>]*class="bar-class-legend"[^>]*>(.*?)<\/text>/)[1];
    C.CLASSES.forEach((code, i) => assert.ok(legend.includes(`${code} - ${C.CLASS_NAMES[i].toLowerCase()}`)));
    assert.match(legend, /S\.I\. = sem informação/);
    assert.match(bars, /EXEMPLO HORIZONTE/);
    assert.equal(bars.indexOf('>AR</text>') < bars.indexOf('>AS</text>'), scale === 'research');
    if (scale === 'research') assert.doesNotMatch(bars, /Nota 2 \| MR\/R/);
  }
});
test('Excel real exporta ordem manual, aba de escala, nove cores e validação inteira', async () => {
  const s = C.createState(); C.moveGenotype(s, 'g2', -1); s.scale = 'research';
  const wb = await X.createWorkbook(s), sheet = wb.getWorksheet('Notas');
  assert.equal(sheet.getCell('A3').value, 'EXEMPLO VALE');
  assert.equal(sheet.getCell('F2').value, 2); assert.equal(wb.getWorksheet('Instruções').getCell('B2').value, 'Pesquisa');
  assert.equal(sheet.dataValidations.model['C2:C501'].type, 'whole');
  assert.equal(sheet.dataValidations.model['B2:B501'], undefined);
  assert.equal(sheet.getCell('F2').fill.fgColor.argb, 'FF' + C.HEAT[7].slice(1));
});
test('roundtrip XLSX nas duas escalas preserva notas, vazios e GID com zeros à esquerda', async () => {
  for (const scale of ['commercial', 'research']) {
    const source = C.createState(); source.scale = scale; source.genotypes.reverse();
    source.genotypes[0].gid = '000123';
    const workbook = await X.createWorkbook(source), bytes = await workbook.xlsx.writeBuffer(), read = await X.readWorkbook(bytes);
    assert.equal(read.detected, C.scaleName(scale));
    const target = C.createState(), report = C.validateImport(target, read.rows, scale);
    assert.equal(report.errors.length, 0); C.applyImport(target, report, { mode: 'replace', replaceConfirmed: true });
    const data = ({ name, notes, gid }) => ({ name, notes, gid });
    assert.deepEqual(target.genotypes.map(data), source.genotypes.map(data));
  }
});
test('template real contém doenças na ordem atual, validação, nomes e notas vazias', async () => {
  const s = C.createState(); s.diseases.reverse(); s.diseases[0].active = false;
  const wb = await X.createWorkbook(s, true), sheet = wb.getWorksheet('Notas');
  assert.equal(sheet.getCell('B1').value, 'GID'); assert.equal(sheet.getCell('B2').value, null);
  assert.equal(sheet.getColumn(2).numFmt, '@');
  assert.equal(sheet.getCell('C1').value, 'Brusone F.'); assert.equal(sheet.getCell('C2').value, null);
  assert.equal(sheet.getCell('A2').value, 'EXEMPLO AURORA');
  assert.ok(wb.getWorksheet('Instruções'));
});

test('GID numérico é guardado como texto e importações sem GID preservam o identificador', () => {
  const state = C.createState(), name = state.genotypes[0].name;
  const importRows = (rows, options) => {
    const report = C.validateImport(state, rows, 'commercial');
    assert.deepEqual(report.errors, []);
    C.applyImport(state, report, options);
  };
  importRows([['Genótipo', 'GID', 'Mosaico'], [name, 123456, 6]]);
  assert.equal(C.validateState(JSON.parse(JSON.stringify(state))).genotypes[0].gid, '123456');
  importRows([['Genótipo', 'GID', 'Mosaico'], [name, '', 5]], { clearEmpty: true });
  importRows([['Genótipo', 'Mosaico'], [name, 8]], { mode: 'replace', replaceConfirmed: true });
  assert.equal(state.genotypes[0].gid, '123456');
  assert.equal(state.genotypes[0].notes.d0, 8);
});

test('sessões e backups antigos recebem seleção completa de barras sem alterar notas', () => {
  const old = C.createState(); delete old.barIncluded;
  const migrated = C.validateState(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(migrated.barIncluded, old.diseases.map(d => d.id));
  assert.deepEqual(migrated.genotypes, old.genotypes);
  migrated.barIncluded = ['d2', 'd0'];
  assert.deepEqual(C.validateState(JSON.parse(JSON.stringify(migrated))).barIncluded, ['d2', 'd0']);
  migrated.barIncluded = []; assert.deepEqual(C.validateState(migrated).barIncluded, []);
  for (const invalid of [null, ['missing'], ['d0', 'd0']]) {
    migrated.barIncluded = invalid; assert.throws(() => C.validateState(migrated), /barIncluded/);
  }
});
test('filtro das barras preserva ordem, notas, matriz, radar e seletores de materiais', () => {
  const state = C.createState(), before = JSON.stringify(state.genotypes), radar = Charts.radar(state).svg, barIds = [...state.barIds];
  state.barIncluded = ['d8', 'd0'];
  assert.deepEqual(C.barDiseases(state).map(d => d.id), ['d0', 'd8']);
  for (const id of state.barIds) {
    const svg = Charts.bars(state, id); assert.match(svg, /Mosaico/); assert.match(svg, /Brusone F\./); assert.ok(!svg.includes('Giberela'));
  }
  assert.equal(JSON.stringify(state.genotypes), before); assert.equal(Charts.radar(state).svg, radar); assert.deepEqual(state.barIds, barIds);
  assert.equal(C.activeDiseases(state).length, 10);
  state.diseases[0].name = 'Mosaico renomeado'; assert.match(Charts.bars(state, 'g0'), /Mosaico renomeado/);
  state.diseases[0].active = false; assert.deepEqual(C.barDiseases(state).map(d => d.id), ['d8']);
  state.diseases[0].active = true; assert.deepEqual(C.barDiseases(state).map(d => d.id), ['d0', 'd8']);
  state.barIncluded = []; assert.equal(Charts.bars(state, 'g0'), null);
});
test('somente com nota considera um ou dois gráficos exibidos e não confunde Brusones', () => {
  const state = C.createState();
  C.selectBarDiseasesWithNotes(state);
  assert.equal(state.barIncluded.length, 9); assert.ok(!state.barIncluded.includes('d8')); assert.ok(state.barIncluded.includes('d9'));
  state.compare = false; C.selectBarDiseasesWithNotes(state); assert.equal(state.barIncluded.length, 10);
  state.barIds[0] = 'g2'; C.selectBarDiseasesWithNotes(state);
  assert.ok(!state.barIncluded.includes('d4')); assert.ok(!state.barIncluded.includes('d9')); assert.ok(state.barIncluded.includes('d8'));
  state.genotypes = []; C.cleanSelections(state); C.selectBarDiseasesWithNotes(state); assert.deepEqual(state.barIncluded, []);
});
test('exportação SVG incorpora Montserrat local e respeita o filtro das barras', () => {
  const fs = require('node:fs'), path = require('node:path'), font = require('../vendor/fonts/montserrat.js');
  const state = C.createState(); state.barIncluded = ['d0'];
  const svg = Charts.withEmbeddedFont(Charts.bars(state, 'g0'));
  assert.match(svg, /font-family="Montserrat/); assert.match(svg, /@font-face/); assert.match(svg, /data:font\/woff2;base64,/);
  assert.ok(!svg.includes('Giberela')); assert.match(svg, /Mosaico/);
  assert.deepEqual(font.faces.map(face => face.weight), [400, 600, 700]);
  for (const face of font.faces) {
    const embedded = Buffer.from(face.dataUrl.split(',')[1], 'base64');
    assert.deepEqual(embedded, fs.readFileSync(path.join(__dirname, `../vendor/fonts/montserrat-latin-${face.weight}-normal.woff2`)));
    assert.equal(embedded.subarray(0, 4).toString(), 'wOF2');
  }
});

test('ordem das barras é independente e as setas respeitam os limites e doenças ativas', () => {
  const state = C.createState(), notes = JSON.stringify(state.genotypes), matrix = state.diseases.map(d => d.id), radar = [...state.radarOrder], selected = [...state.barIncluded], materials = [...state.barIds];
  assert.equal(C.moveDisease(state, 'd0', -1, 'bar'), false); assert.equal(C.moveDisease(state, 'd9', 1, 'bar'), false);
  assert.equal(C.moveDisease(state, 'missing', 1, 'bar'), false); assert.equal(C.moveDisease(state, 'd0', 0, 'bar'), false);
  state.diseases[1].active = false;
  assert.equal(C.moveDisease(state, 'd0', 1, 'bar'), true);
  assert.deepEqual(state.barOrder.slice(0, 3), ['d2', 'd1', 'd0']);
  assert.deepEqual(C.orderedBarDiseases(state).slice(0, 2).map(d => d.id), ['d2', 'd0']);
  state.diseases[1].active = true;
  assert.deepEqual(C.orderedBarDiseases(state).slice(0, 3).map(d => d.id), ['d2', 'd1', 'd0']);
  assert.equal(JSON.stringify(state.genotypes), notes); assert.deepEqual(state.diseases.map(d => d.id), matrix);
  assert.deepEqual(state.radarOrder, radar); assert.deepEqual(state.barIncluded, selected); assert.deepEqual(state.barIds, materials);
  for (const id of state.barIds) { const svg = Charts.bars(state, id); assert.ok(svg.indexOf('>Oídio</tspan>') < svg.indexOf('>Mosaico</tspan>')); }
  C.selectBarDiseasesWithNotes(state); assert.deepEqual(state.barOrder.slice(0, 3), ['d2', 'd1', 'd0']);
});
test('ordem dos vértices começa no topo e não altera barras, matriz ou notas', () => {
  const state = C.createState(), bars = Charts.bars(state, 'g0'), notes = JSON.stringify(state.genotypes), matrix = state.diseases.map(d => d.id);
  assert.equal(C.moveDisease(state, 'd6', -1, 'radar'), false); assert.equal(C.moveDisease(state, 'd7', 1, 'radar'), false);
  assert.equal(C.moveDisease(state, 'd9', -1, 'radar'), true);
  assert.deepEqual(C.radarData(state).diseases.slice(0, 2).map(d => d.id), ['d9', 'd6']);
  const svg = Charts.radar(state).svg;
  assert.ok(svg.indexOf('>Brusone E.</tspan>') < svg.indexOf('>Giberela</tspan>'));
  assert.equal(Charts.bars(state, 'g0'), bars); assert.equal(JSON.stringify(state.genotypes), notes); assert.deepEqual(state.diseases.map(d => d.id), matrix);
  assert.deepEqual(C.validateState(JSON.parse(JSON.stringify(state))), state);
});
test('lista fixa exige a senha e rejeita conteúdo adulterado', async () => {
  const state = C.createState();
  state.genotypes[0].name = 'MATERIAL FICTÍCIO CRIPTOGRAFADO PARA TESTE';
  state.genotypes[0].gid = '000190129';
  const password = 'uma-senha-ficticia-utilizada-no-teste';
  const payload = await FixedList.seal(state, password);
  const serialized = JSON.stringify(payload);
  assert.ok(!serialized.includes(state.genotypes[0].name));
  assert.ok(!serialized.includes(state.genotypes[0].gid));
  assert.ok(!serialized.includes(password));
  assert.deepEqual(await FixedList.open(payload, password), state);
  await assert.rejects(FixedList.open(payload, 'senha-errada'), /Senha incorreta/);
  const ciphertext = Buffer.from(payload.ciphertext, 'base64');
  ciphertext[0] ^= 1;
  await assert.rejects(FixedList.open({ ...payload, ciphertext: ciphertext.toString('base64') }, password), /arquivo da lista inválido/);
});

test('ordem da matriz também preserva as duas ordens de gráficos', () => {
  const state = C.createState(), bars = [...state.barOrder], radar = [...state.radarOrder];
  C.moveDisease(state, 'd0', 1, 'matrix'); assert.equal(state.diseases[1].id, 'd0');
  assert.deepEqual(state.barOrder, bars); assert.deepEqual(state.radarOrder, radar);
});
test('migração de ordem preserva a disposição anterior e rejeita IDs ausentes ou repetidos', () => {
  const state = C.createState(); state.diseases.reverse(); delete state.barOrder;
  state.barIncluded = ['d0', 'd6'];
  const restored = C.validateState(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(restored.barOrder, state.diseases.map(d => d.id)); assert.deepEqual(restored.barIncluded, state.barIncluded);
  assert.deepEqual(restored.genotypes, state.genotypes); assert.deepEqual(restored.radarOrder, state.radarOrder);
  C.moveDisease(restored, 'd9', 1, 'bar'); assert.deepEqual(C.validateState(JSON.parse(JSON.stringify(restored))).barOrder, restored.barOrder);
  for (const invalid of [null, [], ['d0'], restored.barOrder.map(() => 'd0'), restored.barOrder.map((id, i) => i === 0 ? 'missing' : id)]) {
    restored.barOrder = invalid; assert.throws(() => C.validateState(restored), /barOrder/);
  }
});
