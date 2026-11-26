/* Regras de domínio compartilhadas pela interface, Excel e testes. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WheatCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const VERSION = 1;
  const STORAGE_KEY = 'wheat-reaction-v1';
  const CLASSES = ['AS', 'S', 'MS/S', 'MS', 'INT', 'MR', 'MR/R', 'R', 'AR'];
  const CLASS_NAMES = ['Altamente suscetível', 'Suscetível', 'Moderadamente suscetível / suscetível', 'Moderadamente suscetível', 'Intermediário', 'Moderadamente resistente', 'Moderadamente resistente / resistente', 'Resistente', 'Altamente resistente'];
  const HEAT = ['#E9A3A3', '#EDB7A5', '#F1CBA8', '#F5DFAE', '#F7EDB7', '#E1E8B5', '#C8DEB5', '#AED3B5', '#91C7B1'];
  const THEMES = {
    blue: { name: 'Azul', accent: '#1D3B5F', secondary: '#7FA9D1', tertiary: '#467F88', background: '#F0F4F8', card: '#FFFFFF', text: '#1D3047', muted: '#53657A', border: '#CFDCE7', grid: '#DFE6ED', barStart: '#7FA9D1', barEnd: '#1D3B5F', header: '#1D3B5F', diseaseHeader: '#7FA9D1', markerStroke: '#FFFFFF', series: ['#1D3B5F', '#7FA9D1', '#467F88'] },
    biotrigo: { name: 'Biotrigo', accent: '#FF6B00', secondary: '#C49460', tertiary: '#805332', background: '#FBF8EF', card: '#FBF8EF', text: '#171717', muted: '#665646', border: '#BE986F', grid: '#DED9CE', barStart: '#C49460', barEnd: '#FF6B00', header: '#FF6B00', diseaseHeader: '#C49460', markerStroke: '#38271B', series: ['#FF6B00', '#C49460', '#805332'] }
  };
  const DISEASE_NAMES = ['Mosaico', 'Mancha A.', 'Oídio', 'Ferrugem F.', 'Queima Bact.', 'Estria Bact.', 'Giberela', 'VNAC', 'Brusone F.', 'Brusone E.'];
  const normalize = value => String(value ?? '').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('pt-BR');
  const displayName = value => String(value ?? '').trim().replace(/\s+/gu, ' ');
  const uid = prefix => prefix + '-' + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2));
  const isNote = value => value === null || (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 9);
  const convert = (value, scale) => value == null ? null : scale === 'research' ? 10 - value : value;
  const toDisplay = convert;
  const toCommercial = convert;
  const classification = value => value == null ? 'S.I.' : CLASSES[value - 1];
  const heatColor = value => value == null ? '#EDF0F2' : HEAT[value - 1];
  const scaleName = scale => scale === 'research' ? 'Pesquisa' : 'Comercial';
  const direction = scale => scale === 'research' ? 'Menor nota = maior resistência' : 'Maior nota = maior resistência';
  const activeDiseases = state => state.diseases.filter(d => d.active);
  function visibleGenotypes(state, search = '') {
    const terms = String(search ?? '').split(',').map(normalize).filter(Boolean);
    if (!terms.length) return state.genotypes.slice();
    return state.genotypes.filter(genotype => {
      const name = normalize(genotype.name);
      return terms.some(term => name.includes(term));
    });
  }
  const getNote = (genotype, diseaseId) => genotype?.notes[diseaseId] ?? null;
  const orderedBarDiseases = state => state.barOrder.map(id => state.diseases.find(d => d.id === id)).filter(d => d?.active);
  const barDiseases = state => orderedBarDiseases(state).filter(d => state.barIncluded.includes(d.id));
  const barGenotypes = state => state.barIds.slice(0, state.compare ? 2 : 1).map(id => state.genotypes.find(g => g.id === id)).filter(Boolean);
  function selectBarDiseasesWithNotes(state) {
    const genotypes = barGenotypes(state);
    state.barIncluded = state.diseases.filter(d => d.active
      ? genotypes.length > 0 && genotypes.every(g => getNote(g, d.id) !== null)
      : state.barIncluded.includes(d.id)).map(d => d.id);
  }
  function moveDisease(state, id, delta, scope) {
    if (![-1, 1].includes(delta) || !['matrix', 'bar', 'radar'].includes(scope)) return false;
    const order = scope === 'matrix' ? state.diseases.map(d => d.id) : state[scope === 'bar' ? 'barOrder' : 'radarOrder'];
    const visible = scope === 'bar' ? orderedBarDiseases(state).map(d => d.id) : order;
    const position = visible.indexOf(id), neighbor = visible[position + delta];
    if (position < 0 || neighbor === undefined) return false;
    const a = order.indexOf(id), b = order.indexOf(neighbor);
    const items = scope === 'matrix' ? state.diseases : order;
    [items[a], items[b]] = [items[b], items[a]];
    return true;
  }
  function parseNote(raw) {
    if (raw == null || (typeof raw === 'string' && raw.trim() === '')) return { valid: true, value: null };
    if (typeof raw !== 'number' && typeof raw !== 'string') return { valid: false, reason: 'Use um número inteiro de 1 a 9 ou deixe vazio.' };
    if (typeof raw === 'string' && !/^[1-9]$/.test(raw.trim())) return { valid: false, reason: 'Use um número inteiro de 1 a 9 ou deixe vazio.' };
    const value = Number(raw);
    return isNote(value) ? { valid: true, value } : { valid: false, reason: 'Use um número inteiro de 1 a 9 ou deixe vazio.' };
  }
  function createState() {
    const diseases = DISEASE_NAMES.map((name, i) => ({ id: 'd' + i, name, active: true }));
    const values = [[7, 5, 7, 8, 5, 7, 5, 5, 6, 7], [7, 4, 5, 7, 6, 6, 4, 5, null, 7], [8, 6, 6, 8, null, 7, 6, 6, 5, null]];
    const genotypes = ['EXEMPLO AURORA', 'EXEMPLO HORIZONTE', 'EXEMPLO VALE'].map((name, i) => ({ id: 'g' + i, name, kind: i === 2 ? 'linhagem' : 'cultivar', example: true, style: i, notes: Object.fromEntries(diseases.map((d, j) => [d.id, values[i][j]])) }));
    const radarOrder = [6, 9, 8, 2, 1, 3, 5, 4, 0, 7].map(i => 'd' + i);
    return { version: VERSION, diseases, genotypes, radarOrder, radarIncluded: [...radarOrder], barOrder: diseases.map(d => d.id), barIncluded: diseases.map(d => d.id), nextStyle: 3, theme: 'blue', scale: 'commercial', radarIds: ['g0', 'g1'], barIds: ['g0', 'g1'], compare: true };
  }
  function validateName(name, items, exceptId) {
    const clean = displayName(name);
    if (!clean) throw new Error('Informe um nome.');
    if (clean.length > 100) throw new Error('Use no máximo 100 caracteres.');
    if (items.some(item => item.id !== exceptId && normalize(item.name) === normalize(clean))) throw new Error('Esse nome já está cadastrado.');
    return clean;
  }
  function addGenotype(state, name, kind = '') {
    const genotype = { id: uid('g'), name: validateName(name, state.genotypes), kind, example: false, style: state.nextStyle++, notes: {} };
    state.genotypes.push(genotype);
    cleanSelections(state);
    return genotype;
  }
  function cleanSelections(state) {
    const ids = new Set(state.genotypes.map(g => g.id));
    state.radarIds = state.radarIds.filter(id => ids.has(id)).slice(0, 3);
    if (!state.radarIds.length && state.genotypes.length) state.radarIds = [state.genotypes[0].id];
    state.barIds = [0, 1].map(i => ids.has(state.barIds[i]) ? state.barIds[i] : state.genotypes[i]?.id || state.genotypes[0]?.id || null);
  }
  function removeGenotype(state, id) {
    state.genotypes = state.genotypes.filter(g => g.id !== id);
    cleanSelections(state);
  }
  function moveGenotype(state, id, delta, search = '') {
    const visible = visibleGenotypes(state, search);
    const position = visible.findIndex(g => g.id === id);
    const neighbor = visible[position + delta];
    if (position < 0 || !neighbor) return false;
    const a = state.genotypes.findIndex(g => g.id === id), b = state.genotypes.findIndex(g => g.id === neighbor.id);
    [state.genotypes[a], state.genotypes[b]] = [state.genotypes[b], state.genotypes[a]];
    return true;
  }
  function selectRadar(state, id, selected) {
    if (selected && !state.radarIds.includes(id)) {
      if (state.radarIds.length >= 3) throw new Error('Selecione no máximo 3 genótipos no radar.');
      state.radarIds.push(id);
    } else if (!selected) {
      if (state.radarIds.length === 1 && state.radarIds[0] === id) throw new Error('Mantenha pelo menos 1 genótipo no radar.');
      state.radarIds = state.radarIds.filter(item => item !== id);
    }
  }
  function radarData(state) {
    const genotypes = state.radarIds.map(id => state.genotypes.find(g => g.id === id)).filter(Boolean);
    const candidates = state.radarOrder.map(id => state.diseases.find(d => d.id === id)).filter(d => d?.active && state.radarIncluded.includes(d.id));
    const diseases = candidates.filter(d => genotypes.length && genotypes.every(g => getNote(g, d.id) !== null));
    const omitted = candidates.filter(d => !diseases.includes(d));
    return { genotypes, diseases, omitted };
  }
  function applyPaste(state, genotypeId, diseaseId, text, search = '') {
    const genotypes = visibleGenotypes(state, search), diseases = activeDiseases(state);
    const rowStart = genotypes.findIndex(g => g.id === genotypeId), colStart = diseases.findIndex(d => d.id === diseaseId);
    const normalized = text.replace(/\r\n?/g, '\n').replace(/\n$/, '');
    const rows = normalized.split('\n').map(row => row.split('\t'));
    if (rowStart < 0 || colStart < 0 || rowStart + rows.length > genotypes.length || rows.some(row => colStart + row.length > diseases.length)) throw new Error('O bloco ultrapassa as linhas ou colunas disponíveis. Inclua os genótipos antes de colar.');
    const changes = [];
    rows.forEach((row, r) => row.forEach((raw, c) => {
      const note = parseNote(raw), g = genotypes[rowStart + r], d = diseases[colStart + c];
      if (!note.valid) throw new Error(`${g.name} / ${d.name}: “${raw}”. ${note.reason} Nenhuma célula do bloco foi alterada.`);
      changes.push({ g, d, value: toCommercial(note.value, state.scale) });
    }));
    changes.forEach(({ g, d, value }) => { g.notes[d.id] = value; });
    return changes.length;
  }
  function validateImport(state, rows, sourceScale) {
    const errors = [], warnings = [], records = [];
    const header = rows[0] || [], mapped = new Map(), seenHeaders = new Set();
    const gidColumns = [];
    let structuralError = false;
    function issue(row, column, value, reason, structural = false) {
      errors.push({ row, column, value: typeof value === 'object' ? JSON.stringify(value) : String(value ?? ''), reason });
      if (structural) structuralError = true;
    }
    if (!['commercial', 'research'].includes(sourceScale)) issue(1, 'Escala', sourceScale, 'Confirme a escala de origem.', true);
    if (normalize(header[0]) !== normalize('Genótipo')) issue(1, 'A', header[0], 'A primeira coluna deve se chamar Genótipo.', true);
    header.slice(1).forEach((name, index) => {
      const col = index + 1, key = normalize(name);
      if (seenHeaders.has(key)) issue(1, col + 1, name, 'Cabeçalho duplicado.', true);
      seenHeaders.add(key);
      if (key === 'gid') {
        gidColumns.push(col);
        return;
      }
      const disease = state.diseases.find(d => normalize(d.name) === key);
      if (!disease) issue(1, col + 1, name, 'Doença desconhecida. Cadastre-a ou corrija o cabeçalho.', true);
      else mapped.set(col, disease.id);
    });
    const [gidColumn] = gidColumns;
    const missing = activeDiseases(state).filter(d => ![...mapped.values()].includes(d.id));
    if (missing.length) warnings.push('Doenças ausentes no arquivo: ' + missing.map(d => d.name).join(', ') + '. Na mesclagem, suas notas são preservadas; na substituição, ficam vazias.');
    const nameCounts = new Map();
    rows.slice(1).forEach(row => {
      if (row.some(cell => cell !== '' && cell != null)) {
        const name = normalize(row[0]);
        nameCounts.set(name, (nameCounts.get(name) || 0) + 1);
      }
    });
    rows.slice(1).forEach((row, index) => {
      if (!row.some(cell => cell !== '' && cell != null)) return;
      const line = index + 2, before = errors.length;
      const name = typeof row[0] === 'string' || typeof row[0] === 'number' ? displayName(row[0]) : '';
      if (!name) issue(line, 'Genótipo', row[0], 'Nome vazio ou não textual.');
      if (name.length > 100) issue(line, 'Genótipo', name, 'Nome acima de 100 caracteres.');
      if (nameCounts.get(normalize(row[0])) > 1) issue(line, 'Genótipo', row[0], 'Nome duplicado no arquivo; todas as ocorrências foram rejeitadas.');
      if (row.slice(header.length).some(value => value != null && value !== '')) issue(line, header.length + 1, '', 'Há dados em coluna sem cabeçalho.');
      const rawGid = gidColumn === undefined ? null : row[gidColumn];
      let gid;
      if (typeof rawGid === 'string') gid = rawGid.trim() || undefined;
      else if (typeof rawGid === 'number' && Number.isFinite(rawGid)) gid = String(rawGid);
      else if (rawGid != null) issue(line, gidColumn + 1, '', 'Use texto ou número para o identificador interno.');
      const notes = {};
      mapped.forEach((diseaseId, col) => {
        const result = parseNote(row[col]);
        if (!result.valid) issue(line, header[col], row[col], result.reason);
        else notes[diseaseId] = toCommercial(result.value, sourceScale);
      });
      if (errors.length === before) records.push({ name, notes, line, gid });
    });
    if (!records.length) warnings.push('Não há registros válidos disponíveis para importação.');
    return { records, errors, warnings, structuralError, mappedIds: [...mapped.values()], sourceScale, gidColumns };
  }
  function applyImport(state, report, { mode = 'merge', clearEmpty = false, validOnly = false, replaceConfirmed = false } = {}) {
    if (report.structuralError) throw new Error('Corrija os cabeçalhos e confirme a escala antes de importar.');
    if (!report.records.length) throw new Error('Nenhum registro válido para importar.');
    if (report.errors.length && !validOnly) throw new Error('Confirme explicitamente a importação apenas dos registros válidos.');
    if (mode === 'replace' && !replaceConfirmed) throw new Error('Confirme a substituição de toda a base.');
    const previous = state.genotypes;
    const created = [];
    report.records.forEach(record => {
      const existing = previous.find(g => normalize(g.name) === normalize(record.name));
      let genotype;
      if (mode === 'replace') {
        genotype = { id: existing?.id || uid('g'), name: existing?.name || record.name, kind: existing?.kind || '', style: existing?.style ?? state.nextStyle++, example: false, notes: { ...record.notes } };
        created.push(genotype);
      } else {
        genotype = existing || addGenotype(state, record.name);
        genotype.example = false;
        Object.entries(record.notes).forEach(([id, value]) => { if (value !== null || clearEmpty || !existing) genotype.notes[id] = value; });
      }
      const gid = record.gid ?? existing?.gid;
      if (gid !== undefined) genotype.gid = gid;
    });
    if (mode === 'replace') state.genotypes = created;
    cleanSelections(state);
    return report.records.length;
  }
  function validateState(input) {
    const fail = message => { throw new Error('Backup inválido: ' + message); };
    if (!input || input.version !== VERSION || !Array.isArray(input.genotypes) || !Array.isArray(input.diseases)) fail('formato ou versão incompatível.');
    if (input.genotypes.length > 5000 || input.diseases.length > 200) fail('limite de 5.000 genótipos e 200 doenças excedido.');
    const checkItems = (items, type) => {
      const ids = new Set(), names = new Set();
      items.forEach(item => {
        if (!item || typeof item.id !== 'string' || !/^[\w-]{1,100}$/.test(item.id) || ['__proto__', 'constructor', 'prototype'].includes(item.id) || ids.has(item.id)) fail(`identificador de ${type} inválido ou duplicado.`);
        if (typeof item.name !== 'string' || !normalize(item.name) || item.name.length > 100 || names.has(normalize(item.name))) fail(`nome de ${type} inválido ou duplicado.`);
        ids.add(item.id); names.add(normalize(item.name));
      });
      return ids;
    };
    const diseaseIds = checkItems(input.diseases, 'doença'), genotypeIds = checkItems(input.genotypes, 'genótipo');
    input.diseases.forEach(d => { if (typeof d.active !== 'boolean') fail('estado da doença inválido.'); });
    input.genotypes.forEach(g => {
      if (!g.notes || typeof g.notes !== 'object' || Array.isArray(g.notes) || !Number.isSafeInteger(g.style) || g.style < 0 || !['', 'cultivar', 'linhagem'].includes(g.kind)) fail('cadastro de genótipo inválido.');
      if (g.gid !== undefined && (typeof g.gid !== 'string' || !g.gid.trim())) fail('identificador interno do genótipo inválido.');
      Object.entries(g.notes).forEach(([id, note]) => { if (!diseaseIds.has(id) || !isNote(note)) fail('nota ou referência de doença inválida.'); });
    });
    if (!Object.hasOwn(THEMES, input.theme) || !['commercial', 'research'].includes(input.scale) || typeof input.compare !== 'boolean') fail('tema, escala ou comparação inválidos.');
    for (const key of ['radarOrder', 'radarIncluded', 'radarIds']) {
      const ids = key === 'radarIds' ? genotypeIds : diseaseIds;
      if (!Array.isArray(input[key]) || new Set(input[key]).size !== input[key].length || input[key].some(id => !ids.has(id))) fail(`seleção inválida: ${key}.`);
    }
    if (input.radarOrder.length !== diseaseIds.size || input.radarIds.length > 3 || !Array.isArray(input.barIds) || input.barIds.length !== 2 || input.barIds.some(id => id !== null && !genotypeIds.has(id))) fail('ordem ou seleções incompletas.');
    if (!Number.isSafeInteger(input.nextStyle) || input.nextStyle < 0 || input.genotypes.some(g => g.style >= input.nextStyle)) fail('identidade visual inválida.');
    // Migração aditiva: sessões e backups anteriores exibiam todas as doenças.
    const barIncluded = input.barIncluded === undefined ? [...diseaseIds] : input.barIncluded;
    if (!Array.isArray(barIncluded) || new Set(barIncluded).size !== barIncluded.length || barIncluded.some(id => !diseaseIds.has(id))) fail('seleção inválida: barIncluded.');
    // Preserva a ordem que as barras já utilizavam nas sessões anteriores.
    const barOrder = input.barOrder === undefined ? [...diseaseIds] : input.barOrder;
    if (!Array.isArray(barOrder) || barOrder.length !== diseaseIds.size || new Set(barOrder).size !== barOrder.length || barOrder.some(id => !diseaseIds.has(id))) fail('ordem inválida: barOrder.');
    const clean = {
      version: VERSION, genotypes: input.genotypes.map(g => ({
        id: g.id, name: g.name, kind: g.kind, style: g.style, example: g.example === true, notes: { ...g.notes },
        ...(g.gid === undefined ? {} : { gid: g.gid })
      })),
      diseases: input.diseases.map(d => ({ id: d.id, name: d.name, active: d.active })),
      radarOrder: [...input.radarOrder], radarIncluded: [...input.radarIncluded], barOrder: [...barOrder], barIncluded: [...barIncluded], radarIds: [...input.radarIds], barIds: [...input.barIds],
      nextStyle: input.nextStyle, theme: input.theme, scale: input.scale, compare: input.compare
    };
    cleanSelections(clean);
    return clean;
  }
  return { VERSION, STORAGE_KEY, CLASSES, CLASS_NAMES, HEAT, THEMES, normalize, displayName, uid, isNote, parseNote, toDisplay, toCommercial, classification, heatColor, scaleName, direction, activeDiseases, orderedBarDiseases, barDiseases, barGenotypes, selectBarDiseasesWithNotes, moveDisease, visibleGenotypes, getNote, createState, validateName, addGenotype, removeGenotype, moveGenotype, cleanSelections, selectRadar, radarData, applyPaste, validateImport, applyImport, validateState };
});
