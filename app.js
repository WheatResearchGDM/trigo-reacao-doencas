/* Interface estática. Dados de usuário permanecem no navegador. */
(() => {
  'use strict';
  const C = window.WheatCore, Charts = window.WheatCharts, X = window.WheatExcel;
  const $ = selector => document.querySelector(selector), $$ = selector => [...document.querySelectorAll(selector)], esc = Charts.esc;
  const fixedMode = new URLSearchParams(window.location.search).get('lista') !== 'local';
  let state = null, saveTimer, toastTimer, editingId = null, diseaseTab = 'matrix', pendingImport = null, pendingConfirmation = null;
  let startupError = null, storageProtected = false, accessAttempt = 0;
  function loadLocalState() {
    startupError = null;
    storageProtected = false;
    try {
      const raw = localStorage.getItem(C.STORAGE_KEY);
      return raw ? C.validateState(JSON.parse(raw)) : C.createState();
    } catch (error) {
      storageProtected = true;
      startupError = 'Não foi possível restaurar a sessão: ' + error.message + ' Os dados anteriores não serão sobrescritos. Use Backup → Restaurar para carregar um backup válido; você também pode exportar a sessão atual.';
      return C.createState();
    }
  }
  function toast(message, error = false) {
    const element = $('#toast'); clearTimeout(toastTimer);
    element.textContent = message; element.classList.toggle('error', error); element.hidden = false;
    toastTimer = setTimeout(() => { element.hidden = true; }, error ? 10000 : 5500);
  }
  function writeStorage() {
    clearTimeout(saveTimer);
    if (!state || fixedMode || storageProtected) return;
    try {
      localStorage.setItem(C.STORAGE_KEY, JSON.stringify(state));
      $('#save-status').textContent = 'Salvo neste navegador'; $('#save-status').classList.remove('failed');
      $('#storage-warning').hidden = true;
    } catch (error) {
      $('#save-status').textContent = 'Não foi possível salvar'; $('#save-status').classList.add('failed');
      $('#storage-warning').textContent = 'O navegador não conseguiu salvar os dados (armazenamento indisponível ou cheio). Sua sessão continua aberta; baixe um backup JSON antes de sair.';
      $('#storage-warning').hidden = false;
    }
  }
  function save() {
    if (!state || fixedMode || storageProtected) return;
    clearTimeout(saveTimer); $('#save-status').textContent = 'Salvando…';
    saveTimer = setTimeout(writeStorage, 180);
  }
  function changed(full = true) { save(); if (full) render(); else { renderStats(); renderCharts(); } }
  function applyTheme() {
    const theme = C.THEMES[state.theme];
    for (const key of ['accent', 'secondary', 'tertiary', 'background', 'card', 'text', 'muted', 'border', 'grid']) document.documentElement.style.setProperty('--' + key, theme[key]);
    document.documentElement.dataset.theme = state.theme;
    $('#theme').value = state.theme;
    $$('[data-scale]').forEach(button => button.setAttribute('aria-pressed', button.dataset.scale === state.scale));
    $('#scale-direction').textContent = C.direction(state.scale);
    $('#compare').checked = state.compare;
  }
  function renderStats() {
    const diseases = C.activeDiseases(state), total = diseases.length * state.genotypes.length;
    const filled = state.genotypes.reduce((sum, g) => sum + diseases.filter(d => C.getNote(g, d.id) !== null).length, 0);
    $('#stats').innerHTML = `<span><strong>${state.genotypes.length}</strong> genótipos</span><span><strong>${diseases.length}</strong> doenças ativas</span><span><strong>${total ? Math.round(filled / total * 100) : 0}%</strong> preenchido</span>`;
    $('#example-banner').hidden = !state.genotypes.some(g => g.example);
  }
  function renderRadarChoices() {
    const search = $('#radar-search').value, genotypes = C.visibleGenotypes(state, search);
    $('#radar-count').textContent = state.radarIds.length + ' / 3';
    $('#radar-clear-btn').disabled = state.radarIds.length === 0;
    $('#radar-choices').innerHTML = genotypes.length ? genotypes.map(g => {
      const selected = state.radarIds.includes(g.id), style = Charts.styleFor(g, C.THEMES[state.theme]);
      return `<label class="radar-choice ${selected ? 'selected' : ''}"><input type="checkbox" data-radar-id="${esc(g.id)}" ${selected ? 'checked' : ''}><span class="series-symbol" style="color:${style.color}" aria-hidden="true">${['●', '◉', '○'][g.style % 3]}</span><span><strong>${esc(g.name)}</strong><small>${g.example ? 'Exemplo fictício' : g.kind ? esc(g.kind) : 'Material cadastrado'}</small></span></label>`;
    }).join('') : '<p class="helper">Nenhum genótipo encontrado.</p>';
  }
  function renderPicker(index) {
    const genotype = state.genotypes.find(g => g.id === state.barIds[index]);
    $(`#bar-picker-${index}`).innerHTML = `<button type="button" class="picker-button" data-picker-open="${index}" aria-expanded="false" aria-controls="picker-panel-${index}" aria-label="Selecionar genótipo do gráfico de barras ${index + 1}"><span class="picker-name"><span class="picker-label">GENÓTIPO ${index + 1}</span>${esc(genotype?.name || 'Selecionar genótipo')}</span><span class="chevron" aria-hidden="true">⌄</span></button><div id="picker-panel-${index}" class="picker-panel" hidden><label class="sr-only" for="picker-search-${index}">Buscar genótipo para barras ${index + 1}</label><input id="picker-search-${index}" type="search" data-picker-search="${index}" placeholder="Ex.: Aurora, Vale" aria-describedby="genotype-search-help" autocomplete="off"><div id="picker-options-${index}" class="picker-options" role="listbox" aria-label="Genótipos para barras ${index + 1}"></div></div>`;
    renderPickerOptions(index, '');
  }
  function renderPickerOptions(index, search) {
    const genotypes = C.visibleGenotypes(state, search);
    $(`#picker-options-${index}`).innerHTML = genotypes.length ? genotypes.map(g => `<button role="option" type="button" data-bar-select="${index}" data-genotype="${esc(g.id)}" aria-selected="${state.barIds[index] === g.id}">${esc(g.name)}</button>`).join('') : '<p class="helper">Nenhum material encontrado.</p>';
  }
  function renderCharts() {
    const result = Charts.radar(state);
    const radarStatus = state.radarIds.length ? 'Dados insuficientes para o radar' : 'Nenhum genótipo selecionado';
    $('#radar-chart').innerHTML = result.svg || `<div class="empty-chart"><strong>${radarStatus}</strong><p>${esc(result.reason)}</p></div>`;
    $$('[data-export="radar"]').forEach(button => { button.disabled = !result.svg; });
    $('#bars-section').classList.toggle('comparing', state.compare);
    $('#second-bar').hidden = !state.compare;
    $('#bars-disease-count').textContent = `${C.barDiseases(state).length} de ${C.activeDiseases(state).length} doenças selecionadas`;
    [0, 1].forEach(index => {
      const svg = Charts.bars(state, state.barIds[index], String(index));
      $(`#bar-chart-${index}`).innerHTML = svg || '<div class="empty-chart"><strong>Nenhum gráfico para exibir</strong><p>Selecione um genótipo e use “Escolher e ordenar doenças” para incluir ao menos uma doença ativa.</p></div>';
      $$(`[data-export="bar${index}"]`).forEach(button => { button.disabled = !svg; });
    });
  }
  const icons = {
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m15 4 5 5M4 20l5-1L20 8a3.5 3.5 0 0 0-5-5L4 14Z"/></svg>',
    delete: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/></svg>'
  };
  function renderMatrix() {
    const genotypes = C.visibleGenotypes(state, $('#matrix-search').value), diseases = C.activeDiseases(state);
    $('#matrix-count').textContent = `${genotypes.length} de ${state.genotypes.length} materiais`;
    $('#matrix').style.minWidth = (395 + diseases.length * 95) + 'px';
    $('#matrix').innerHTML = `<caption class="sr-only">Matriz de notas na escala ${C.scaleName(state.scale)}. ${C.direction(state.scale)}. Ordem manual dos genótipos.</caption><thead><tr><th scope="col">GENÓTIPO</th>${diseases.map(d => `<th scope="col">${esc(d.name)}</th>`).join('')}<th scope="col" class="actions-heading">AÇÕES</th></tr></thead><tbody>${genotypes.length ? genotypes.map((g, row) => `<tr data-row-id="${esc(g.id)}"><th scope="row"><span class="genotype-cell-name">${esc(g.name)}</span><span class="genotype-cell-kind">${g.kind ? g.kind === 'cultivar' ? 'Cultivar' : 'Linhagem' : 'Tipo não informado'}${g.example ? ' · exemplo fictício' : ''}</span></th>${diseases.map(d => {
      const note = C.getNote(g, d.id), shown = C.toDisplay(note, state.scale);
      const title = `${g.name} · ${d.name} · ${note === null ? C.classification(note) : `Nota ${shown} · ${C.classification(note)}`} · ${C.scaleName(state.scale)}`;
      return `<td class="note-cell" style="background:${C.heatColor(note)}"><input class="note-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" data-g="${esc(g.id)}" data-d="${esc(d.id)}" value="${shown ?? ''}" placeholder="—" aria-label="${esc(g.name + ', ' + d.name + ', escala ' + C.scaleName(state.scale))}" title="${esc(title)}"></td>`;
    }).join('')}<td><div class="row-actions"><button class="icon-button" data-move="-1" data-genotype="${esc(g.id)}" ${row === 0 ? 'disabled' : ''} title="Subir ${esc(g.name)} uma posição visível" aria-label="Subir ${esc(g.name)}">↑</button><button class="icon-button" data-move="1" data-genotype="${esc(g.id)}" ${row === genotypes.length - 1 ? 'disabled' : ''} title="Descer ${esc(g.name)} uma posição visível" aria-label="Descer ${esc(g.name)}">↓</button><button class="icon-button" data-edit="${esc(g.id)}" title="Editar ${esc(g.name)}" aria-label="Editar ${esc(g.name)}">${icons.edit}</button><button class="icon-button delete" data-delete="${esc(g.id)}" title="Excluir ${esc(g.name)}" aria-label="Excluir ${esc(g.name)}">${icons.delete}</button></div></td></tr>`).join('') : `<tr><td class="empty-row" colspan="${diseases.length + 2}">Nenhum genótipo encontrado. Inclua um material ou ajuste a busca.</td></tr>`}</tbody>`;
    if (fixedMode) {
      $('#matrix .actions-heading').remove();
      $$('#matrix .row-actions').forEach(actions => actions.closest('td').remove());
      $$('#matrix .note-input').forEach(input => { input.readOnly = true; });
      const empty = $('#matrix .empty-row');
      if (empty) {
        empty.colSpan = diseases.length + 1;
        empty.textContent = 'Nenhum genótipo encontrado. Ajuste a busca.';
      }
    }
    $('#cell-error').hidden = true;
    $('#heat-legend').innerHTML = `<div class="heat-cells">${C.HEAT.map((color, i) => `<span style="background:${color}" title="Nota ${C.toDisplay(i + 1, state.scale)} · ${C.CLASSES[i]} · ${C.CLASS_NAMES[i]} · ${C.scaleName(state.scale)}">${C.toDisplay(i + 1, state.scale)}</span>`).join('')}</div><div class="heat-labels"><span>Pior reação · AS</span><span>Melhor reação · AR</span></div>`;
  }
  function render() { applyTheme(); renderStats(); renderRadarChoices(); [0, 1].forEach(renderPicker); renderCharts(); renderMatrix(); }
  function lockAccess(focus = true) {
    accessAttempt++;
    $('#app-content').hidden = true;
    $('.skip-link').hidden = true;
    $('#fixed-access').hidden = false;
    $('#fixed-password').value = '';
    $('#fixed-submit').disabled = false;
    $('#fixed-error').textContent = '';
    $('#save-status').textContent = fixedMode ? 'Lista fixa bloqueada' : 'Base local bloqueada';
    $('#save-status').classList.remove('failed');
    if (state) {
      state = null;
      pendingImport = null;
      pendingConfirmation = null;
      editingId = null;
      $$('dialog[open]').forEach(dialog => dialog.close());
      ['matrix', 'radar-choices', 'radar-chart', 'bar-picker-0', 'bar-picker-1', 'bar-chart-0',
        'bar-chart-1', 'bar-diseases-list', 'disease-list', 'import-report', 'import-file-name',
        'confirm-message', 'cell-error', 'editor-error', 'storage-warning', 'toast'
      ].forEach(id => $('#' + id).replaceChildren());
      ['matrix-search', 'radar-search', 'genotype-name', 'new-disease', 'excel-file', 'backup-file']
        .forEach(id => { $('#' + id).value = ''; });
      $('#storage-warning').hidden = true;
      $('#toast').hidden = true;
    }
    if (focus) $('#fixed-password').focus();
  }

  async function unlockAccess(event) {
    event.preventDefault();
    const submit = $('#fixed-submit');
    if (state || submit.disabled) return;
    const input = $('#fixed-password');
    const password = input.value;
    input.value = '';
    const attempt = ++accessAttempt;
    submit.disabled = true;
    $('#fixed-error').textContent = '';
    $('#save-status').textContent = fixedMode ? 'Abrindo lista fixa…' : 'Abrindo base local…';
    try {
      if (!window.crypto?.subtle) throw new Error('Abra a lista por HTTPS em um navegador compatível.');
      const response = await fetch('lista-fixa.enc.json', { cache: 'no-store', redirect: 'error' });
      if (!response.ok) throw new Error('Não foi possível carregar a lista fixa.');
      const payload = await response.json();
      const opened = await window.WheatFixedList.open(payload, password);
      if (attempt !== accessAttempt) return;
      state = fixedMode ? C.validateState(opened) : loadLocalState();
      render();
      $('#fixed-access').hidden = true;
      $('#app-content').hidden = false;
      $('.skip-link').hidden = false;
      if (fixedMode) $('#save-status').textContent = 'Lista fixa · somente leitura';
      else if (startupError) {
        $('#storage-warning').textContent = startupError;
        $('#storage-warning').hidden = false;
        $('#save-status').textContent = 'Sessão não restaurada';
      } else writeStorage();
      if (!fixedMode) {
        try { X.check(); } catch (error) { toast(error.message, true); }
      }
      $('#fixed-lock').focus();
    } catch (error) {
      if (attempt !== accessAttempt) return;
      lockAccess();
      $('#fixed-error').textContent = error.message;
    } finally {
      if (attempt === accessAttempt) submit.disabled = false;
    }
  }
  function openEditor(id = null) {
    editingId = id;
    const genotype = state.genotypes.find(g => g.id === id);
    $('#editor-title').textContent = genotype ? 'Editar genótipo' : 'Incluir genótipo';
    $('#genotype-name').value = genotype?.name || ''; $('#genotype-kind').value = genotype?.kind || ''; $('#editor-error').textContent = '';
    $('#editor-dialog').showModal(); $('#genotype-name').focus();
  }
  function focusCell(id, diseaseId = null) {
    const row = $(`[data-row-id="${id}"]`);
    if (!row) return;
    row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const target = diseaseId ? row.querySelector(`[data-d="${diseaseId}"]`) : row.querySelector('input,button');
    target?.focus(); target?.select?.();
  }
  function confirmAction(title, message, callback) {
    $('#confirm-title').textContent = title; $('#confirm-message').textContent = message;
    $('#confirm-action').textContent = title; pendingConfirmation = callback;
    $('#confirm-dialog').showModal();
  }
  function closePickers() { $$('.picker-panel').forEach(p => { p.hidden = true; }); $$('[data-picker-open]').forEach(b => b.setAttribute('aria-expanded', 'false')); }
  function renderDiseases() {
    $$('[data-disease-tab]').forEach(button => button.setAttribute('aria-pressed', button.dataset.diseaseTab === diseaseTab));
    $('#disease-tab-help').textContent = diseaseTab === 'matrix' ? 'Esta ordem se aplica à matriz e ao Excel. Barras e teia têm suas próprias ordens.' : 'Use as setas para ordenar os vértices no sentido horário. A primeira doença incluída e com notas em comum fica no topo da teia. Desativadas, desmarcadas e sem notas em comum são omitidas.';
    const diseases = diseaseTab === 'matrix' ? state.diseases : state.radarOrder.map(id => state.diseases.find(d => d.id === id));
    $('#disease-list').innerHTML = diseases.map((d, i) => `<div class="disease-row"><span class="disease-index">${i + 1}</span>${diseaseTab === 'matrix' ? `<label class="sr-only" for="name-${d.id}">Nome da doença ${esc(d.name)}</label><input class="name-input" id="name-${d.id}" data-disease-name="${d.id}" value="${esc(d.name)}" maxlength="100">` : `<span class="disease-fixed-name">${esc(d.name)}${!d.active ? ' (desativada)' : ''}</span>`}<label class="check-label"><input type="checkbox" data-disease-toggle="${d.id}" ${diseaseTab === 'matrix' ? d.active ? 'checked' : '' : state.radarIncluded.includes(d.id) ? 'checked' : ''} ${diseaseTab === 'radar' && !d.active ? 'disabled' : ''}>${diseaseTab === 'matrix' ? 'Ativa' : 'Incluir'}</label><button class="icon-button" data-disease-move="-1" data-disease-id="${d.id}" ${i === 0 ? 'disabled' : ''} title="Subir ${esc(d.name)}" aria-label="Subir ${esc(d.name)}">↑</button><button class="icon-button" data-disease-move="1" data-disease-id="${d.id}" ${i === diseases.length - 1 ? 'disabled' : ''} title="Descer ${esc(d.name)}" aria-label="Descer ${esc(d.name)}">↓</button></div>`).join('');
    $('#add-disease-form').hidden = diseaseTab !== 'matrix';
  }
  function openDiseases(tab) { diseaseTab = tab; $('#disease-error').textContent = ''; renderDiseases(); $('#diseases-dialog').showModal(); }
  function renderBarDiseases() {
    const diseases = C.orderedBarDiseases(state), genotypes = C.barGenotypes(state);
    $('#bar-diseases-help').textContent = state.compare
      ? 'Use as setas para ordenar de cima para baixo. A seleção e a ordem valem para os dois gráficos. “Somente com nota” seleciona doenças avaliadas nos dois genótipos atuais.'
      : 'Use as setas para ordenar de cima para baixo. “Somente com nota” seleciona doenças avaliadas no genótipo atual.';
    $('#bar-diseases-list').innerHTML = diseases.length ? diseases.map((d, index) => {
      const missing = genotypes.filter(g => C.getNote(g, d.id) === null);
      const status = !genotypes.length ? 'Nenhum genótipo selecionado' : missing.length ? `Sem nota em ${missing.length} de ${genotypes.length} material(is)` : 'Com nota';
      return `<div class="bar-disease-row" data-bar-order-id="${esc(d.id)}"><span class="disease-index">${index + 1}</span><label class="bar-disease-choice"><input type="checkbox" data-bar-disease="${esc(d.id)}" ${state.barIncluded.includes(d.id) ? 'checked' : ''}><span><strong>${esc(d.name)}</strong><small class="${missing.length ? 'missing-note' : ''}" title="${esc(missing.map(g => g.name).join(', '))}">${status}</small></span></label><div class="disease-order-actions"><button type="button" class="icon-button" data-bar-disease-move="-1" data-disease-id="${esc(d.id)}" ${index === 0 ? 'disabled' : ''} title="Subir ${esc(d.name)} nas barras" aria-label="Subir ${esc(d.name)} nas barras">↑</button><button type="button" class="icon-button" data-bar-disease-move="1" data-disease-id="${esc(d.id)}" ${index === diseases.length - 1 ? 'disabled' : ''} title="Descer ${esc(d.name)} nas barras" aria-label="Descer ${esc(d.name)} nas barras">↓</button></div></div>`;
    }).join('') : '<p class="helper">Nenhuma doença ativa. Cadastre ou reative doenças em “Gerenciar doenças”.</p>';
  }
  function download(blob, name) {
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = name; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  const dateTag = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
  const fileName = name => name.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-').slice(0, 100);
  async function exportExcel(template) {
    if (!state || fixedMode) return;
    const attempt = accessAttempt;
    const button = template ? $('#template-btn') : $('#export-excel-btn');
    button.disabled = true;
    try {
      const workbook = await X.createWorkbook(state, template), buffer = await workbook.xlsx.writeBuffer();
      if (attempt !== accessAttempt) return;
      download(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${template ? 'template' : 'notas'}-trigo-${C.scaleName(state.scale).toLowerCase()}-${dateTag()}.xlsx`);
      toast(template ? 'Template Excel pronto. Confira a escala na aba Instruções.' : 'Excel exportado na ordem manual e na escala atual.');
    } catch (error) { if (attempt === accessAttempt) toast('Falha ao gerar Excel: ' + error.message, true); }
    finally { button.disabled = false; }
  }
  async function readExcel(file) {
    if (!file || !state || fixedMode) return;
    const attempt = accessAttempt;
    try {
      if (!/\.xlsx$/i.test(file.name)) throw new Error('Escolha um arquivo .xlsx.');
      if (file.size > 20 * 1024 * 1024) throw new Error('O limite por arquivo é de 20 MB.');
      toast('Lendo arquivo Excel…');
      const data = await X.readWorkbook(await file.arrayBuffer());
      if (attempt !== accessAttempt) return;
      pendingImport = { ...data, name: file.name, report: null };
      $('#import-file-name').textContent = file.name;
      $('#import-detected').textContent = data.detected ? `O arquivo declara escala “${data.detected}”. Confirme a escala abaixo antes de importar.` : 'O arquivo não declara uma escala reconhecida. Confirme a escala de origem abaixo.';
      $('#import-scale').value = ''; $('#import-mode').value = 'merge';
      ['clear-empty', 'replace-confirm', 'valid-only'].forEach(id => { $('#' + id).checked = false; });
      renderImport(); if (!$('#import-dialog').open) $('#import-dialog').showModal();
    } catch (error) { if (attempt === accessAttempt) toast('Não foi possível abrir o Excel: ' + error.message, true); }
  }
  function rawText(value) { return typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? ''); }
  function renderImport() {
    if (!pendingImport) return;
    const scale = $('#import-scale').value, mode = $('#import-mode').value;
    const report = C.validateImport(state, pendingImport.rows, scale);
    pendingImport.report = report;
    $('#clear-empty-label').hidden = mode !== 'merge'; $('#replace-confirm-label').hidden = mode !== 'replace';
    $('#valid-only-label').hidden = !report.errors.length || report.structuralError;
    const header = pendingImport.rows[0] || [], sample = pendingImport.rows.slice(1, 16);
    const previewColumns = header.map((name, index) => ({ name, index })).filter(column => !report.gidColumns.includes(column.index));
    let html = `<p class="import-summary">${report.records.length} registro(s) válido(s) · ${report.errors.length} erro(s)</p>`;
    html += report.warnings.map(warning => `<p class="alert">${esc(warning)}</p>`).join('');
    if (report.errors.length) html += `<details open><summary class="danger-text">Erros de validação — revise linha, coluna e valor</summary><div class="preview-scroll"><table class="preview-table error-table"><thead><tr><th>Linha</th><th>Coluna</th><th>Valor</th><th>Motivo</th></tr></thead><tbody>${report.errors.map(error => `<tr><td>${error.row}</td><td>${esc(error.column)}</td><td>${esc(error.value)}</td><td>${esc(error.reason)}</td></tr>`).join('')}</tbody></table></div></details>`;
    html += `<p class="helper" style="margin-top:16px">Prévia do arquivo original · primeiras ${sample.length} linhas · valores na escala de origem ${scale ? C.scaleName(scale) : '(a confirmar)'}</p><div class="preview-scroll"><table class="preview-table"><thead><tr>${previewColumns.map(({ name }) => `<th>${esc(rawText(name))}</th>`).join('')}</tr></thead><tbody>${sample.map(row => `<tr>${previewColumns.map(({ index }) => `<td>${esc(rawText(row[index])) || '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    $('#import-report').innerHTML = html;
    $('#confirm-import').disabled = !scale || report.structuralError || !report.records.length || (report.errors.length > 0 && !$('#valid-only').checked) || (mode === 'replace' && !$('#replace-confirm').checked);
  }
  async function exportChart(key, format, button) {
    if (!state) return;
    const attempt = accessAttempt;
    button.disabled = true;
    let objectUrl;
    try {
      let svg = key === 'radar' ? Charts.radar(state).svg : Charts.bars(state, state.barIds[Number(key.slice(-1))], 'export');
      if (!svg) throw new Error('Não há gráfico disponível para exportar.');
      svg = Charts.withEmbeddedFont(svg);
      const genotype = key === 'radar' ? null : state.genotypes.find(g => g.id === state.barIds[Number(key.slice(-1))]);
      const name = fileName((genotype ? genotype.name : 'comparacao-radar') + '-' + C.scaleName(state.scale) + '-' + C.THEMES[state.theme].name);
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      if (format === 'svg') download(blob, name + '.svg');
      else {
        const image = new Image(); objectUrl = URL.createObjectURL(blob);
        await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('Falha ao converter o gráfico em imagem. Use a exportação SVG.')); image.src = objectUrl; });
        if (attempt !== accessAttempt) return;
        const factor = Math.max(3, 3000 / image.width), canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * factor); canvas.height = Math.round(image.height * factor);
        if (canvas.height > 16000 || canvas.width * canvas.height > 45000000) throw new Error('O gráfico tem muitas linhas para PNG. Use SVG para preservar todas as doenças.');
        const context = canvas.getContext('2d'); context.fillStyle = C.THEMES[state.theme].card; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (attempt !== accessAttempt) return;
        if (!png) throw new Error('O navegador não gerou a imagem. Use SVG.');
        download(png, name + '.png');
      }
      toast(`Gráfico exportado em ${format.toUpperCase()}, com título, escala e fundo opaco.`);
    } catch (error) { if (attempt === accessAttempt) toast(error.message, true); }
    finally { if (objectUrl) URL.revokeObjectURL(objectUrl); button.disabled = false; }
  }
  function handleNoteInput(input) {
    if (fixedMode) return;
    const result = C.parseNote(input.value), g = state.genotypes.find(g => g.id === input.dataset.g), d = state.diseases.find(d => d.id === input.dataset.d);
    if (!g || !d) return;
    input.parentElement.classList.toggle('invalid', !result.valid);
    input.setAttribute('aria-invalid', String(!result.valid));
    if (!result.valid) {
      input.setAttribute('aria-describedby', 'cell-error');
      $('#cell-error').textContent = `${g.name} / ${d.name}: “${input.value}”. ${result.reason} O valor anterior foi preservado.`;
      $('#cell-error').hidden = false; return;
    }
    input.removeAttribute('aria-describedby');
    g.notes[d.id] = C.toCommercial(result.value, state.scale);
    input.parentElement.style.background = C.heatColor(g.notes[d.id]);
    input.title = `${g.name} · ${d.name} · ${result.value === null ? C.classification(null) : `Nota ${result.value} · ${C.classification(g.notes[d.id])}`} · ${C.scaleName(state.scale)}`;
    if (!$('#matrix .invalid')) $('#cell-error').hidden = true;
    changed(false);
  }
  document.addEventListener('click', event => {
    const close = event.target.closest('[data-close]');
    if (close) { close.closest('dialog').close(); return; }
    const scale = event.target.closest('[data-scale]');
    if (scale) { state.scale = scale.dataset.scale; changed(); return; }
    const move = event.target.closest('[data-move]');
    if (move) {
      if (C.moveGenotype(state, move.dataset.genotype, Number(move.dataset.move), $('#matrix-search').value)) {
        changed(); const row = $(`[data-row-id="${move.dataset.genotype}"]`); row?.querySelector(`[data-move="${move.dataset.move}"]:not(:disabled)`)?.focus();
      } return;
    }
    const edit = event.target.closest('[data-edit]'); if (edit) { openEditor(edit.dataset.edit); return; }
    const remove = event.target.closest('[data-delete]');
    if (remove) {
      const g = state.genotypes.find(g => g.id === remove.dataset.delete);
      confirmAction('Excluir genótipo', `Excluir “${g.name}” e todas as suas notas? Os gráficos serão atualizados.`, () => { C.removeGenotype(state, g.id); changed(); toast('Genótipo excluído.'); }); return;
    }
    const picker = event.target.closest('[data-picker-open]');
    if (picker) {
      const index = picker.dataset.pickerOpen, panel = $(`#picker-panel-${index}`), open = panel.hidden;
      closePickers(); panel.hidden = !open; picker.setAttribute('aria-expanded', String(open));
      if (open) $(`#picker-search-${index}`).focus(); return;
    }
    const option = event.target.closest('[data-bar-select]');
    if (option) { const index = Number(option.dataset.barSelect); state.barIds[index] = option.dataset.genotype; save(); renderPicker(index); renderCharts(); $(`[data-picker-open="${index}"]`).focus(); return; }
    if (!event.target.closest('.genotype-picker')) closePickers();
    const tab = event.target.closest('[data-disease-tab]'); if (tab) { diseaseTab = tab.dataset.diseaseTab; $('#disease-error').textContent = ''; renderDiseases(); return; }
    const barDiseaseMove = event.target.closest('[data-bar-disease-move]');
    if (barDiseaseMove) {
      const id = barDiseaseMove.dataset.diseaseId, delta = barDiseaseMove.dataset.barDiseaseMove;
      if (C.moveDisease(state, id, Number(delta), 'bar')) {
        save(); renderCharts(); renderBarDiseases();
        $(`[data-disease-id="${id}"][data-bar-disease-move="${delta}"]:not(:disabled)`)?.focus();
      }
      return;
    }
    const diseaseMove = event.target.closest('[data-disease-move]');
    if (diseaseMove) {
      const id = diseaseMove.dataset.diseaseId, delta = diseaseMove.dataset.diseaseMove;
      if (C.moveDisease(state, id, Number(delta), diseaseTab)) {
        changed(); renderDiseases();
        $(`[data-disease-id="${id}"][data-disease-move="${delta}"]:not(:disabled)`)?.focus();
      }
      return;
    }
    const exporter = event.target.closest('[data-export]'); if (exporter) exportChart(exporter.dataset.export, exporter.dataset.format, exporter);
  });
  document.addEventListener('input', event => {
    const input = event.target;
    if (input.matches('.note-input')) handleNoteInput(input);
    else if (input.id === 'matrix-search') renderMatrix();
    else if (input.id === 'radar-search') renderRadarChoices();
    else if (input.matches('[data-picker-search]')) renderPickerOptions(Number(input.dataset.pickerSearch), input.value);
  });
  document.addEventListener('change', event => {
    const input = event.target;
    if (input.id === 'theme') { state.theme = input.value; changed(); }
    else if (input.id === 'compare') { state.compare = input.checked; save(); renderCharts(); }
    else if (input.matches('[data-radar-id]')) {
      try { C.selectRadar(state, input.dataset.radarId, input.checked); save(); renderCharts(); } catch (error) { toast(error.message, true); }
      renderRadarChoices();
    } else if (input.matches('[data-bar-disease]')) {
      const id = input.dataset.barDisease;
      state.barIncluded = input.checked ? [...new Set([...state.barIncluded, id])] : state.barIncluded.filter(item => item !== id);
      save(); renderCharts();
    } else if (input.matches('[data-disease-name]')) {
      const d = state.diseases.find(d => d.id === input.dataset.diseaseName);
      try { d.name = C.validateName(input.value, state.diseases, d.id); $('#disease-error').textContent = ''; changed(); input.value = d.name; } catch (error) { $('#disease-error').textContent = error.message; input.value = d.name; input.focus(); }
    } else if (input.matches('[data-disease-toggle]')) {
      const id = input.dataset.diseaseToggle;
      if (diseaseTab === 'matrix') state.diseases.find(d => d.id === id).active = input.checked;
      else state.radarIncluded = input.checked ? [...state.radarIncluded, id] : state.radarIncluded.filter(item => item !== id);
      changed(); renderDiseases();
    } else if (['import-scale', 'import-mode', 'clear-empty', 'replace-confirm', 'valid-only'].includes(input.id)) {
      if (input.id === 'import-scale') $('#valid-only').checked = false;
      if (input.id === 'import-mode') $('#replace-confirm').checked = false;
      renderImport();
    }
  });
  $('#matrix').addEventListener('keydown', event => {
    if (!event.target.matches('.note-input')) return;
    const input = event.target;
    if (event.key === 'Escape') { input.value = C.toDisplay(C.getNote(state.genotypes.find(g => g.id === input.dataset.g), input.dataset.d), state.scale) ?? ''; handleNoteInput(input); input.select(); }
    if (event.key === 'Enter') {
      event.preventDefault(); if (input.getAttribute('aria-invalid') === 'true') return;
      const rows = C.visibleGenotypes(state, $('#matrix-search').value), index = rows.findIndex(g => g.id === input.dataset.g), next = rows[index + (event.shiftKey ? -1 : 1)];
      if (next) focusCell(next.id, input.dataset.d);
    }
  });
  $('#matrix').addEventListener('paste', event => {
    if (fixedMode) return;
    if (!event.target.matches('.note-input')) return;
    const text = event.clipboardData.getData('text/plain');
    if (!/[\t\r\n]/.test(text)) return;
    event.preventDefault(); const { g, d } = event.target.dataset;
    try { const count = C.applyPaste(state, g, d, text, $('#matrix-search').value); changed(); focusCell(g, d); toast(`${count} notas atualizadas na escala ${C.scaleName(state.scale)}.`); }
    catch (error) { $('#cell-error').textContent = error.message; $('#cell-error').hidden = false; toast('Bloco não aplicado. Confira o erro acima da matriz.', true); }
  });
  $('#editor-form').addEventListener('submit', event => {
    event.preventDefault();
    try {
      let genotype;
      if (editingId) {
        genotype = state.genotypes.find(g => g.id === editingId);
        genotype.name = C.validateName($('#genotype-name').value, state.genotypes, genotype.id); genotype.kind = $('#genotype-kind').value;
      } else {
        if (state.genotypes.length >= 5000) throw new Error('Limite de 5.000 genótipos atingido.');
        genotype = C.addGenotype(state, $('#genotype-name').value, $('#genotype-kind').value);
        $('#matrix-search').value = '';
      }
      $('#editor-dialog').close(); changed(); focusCell(genotype.id); toast(editingId ? 'Genótipo atualizado.' : 'Genótipo incluído no final da lista.');
    } catch (error) { $('#editor-error').textContent = error.message; }
  });
  $('#add-disease-form').addEventListener('submit', event => {
    event.preventDefault();
    try {
      if (state.diseases.length >= 200) throw new Error('Limite de 200 doenças atingido.');
      const disease = { id: C.uid('d'), name: C.validateName($('#new-disease').value, state.diseases), active: true };
      state.diseases.push(disease); state.radarOrder.push(disease.id); state.radarIncluded.push(disease.id); state.barOrder.push(disease.id); state.barIncluded.push(disease.id);
      $('#new-disease').value = ''; $('#disease-error').textContent = ''; changed(); renderDiseases();
    } catch (error) { $('#disease-error').textContent = error.message; }
  });
  $('#confirm-action').addEventListener('click', () => { const action = pendingConfirmation; pendingConfirmation = null; $('#confirm-dialog').close(); action?.(); });
  $('#confirm-dialog').addEventListener('close', () => { pendingConfirmation = null; });
  $('#add-genotype-btn').addEventListener('click', () => openEditor());
  $('#diseases-btn').addEventListener('click', () => openDiseases('matrix'));
  $('#radar-config-btn').addEventListener('click', () => openDiseases('radar'));
  $('#radar-clear-btn').addEventListener('click', () => {
    state.radarIds = [];
    save();
    renderRadarChoices();
    renderCharts();
    $('#radar-search').focus();
  });
  $('#bar-diseases-btn').addEventListener('click', () => { renderBarDiseases(); $('#bar-diseases-dialog').showModal(); });
  $('#bar-diseases-all').addEventListener('click', () => { state.barIncluded = state.diseases.map(d => d.id); save(); renderCharts(); renderBarDiseases(); });
  $('#bar-diseases-noted').addEventListener('click', () => { C.selectBarDiseasesWithNotes(state); save(); renderCharts(); renderBarDiseases(); });
  $('#bar-diseases-none').addEventListener('click', () => { state.barIncluded = []; save(); renderCharts(); renderBarDiseases(); });
  $('#help-btn').addEventListener('click', () => { $('.more-menu').open = false; $('#help-dialog').showModal(); });
  $('#template-btn').addEventListener('click', () => exportExcel(true));
  $('#export-excel-btn').addEventListener('click', () => exportExcel(false));
  const chooseExcel = () => { $('#excel-file').value = ''; $('#excel-file').click(); };
  $('#import-btn').addEventListener('click', chooseExcel); $('#choose-another-file').addEventListener('click', chooseExcel);
  $('#excel-file').addEventListener('change', event => readExcel(event.target.files[0]));
  $('#confirm-import').addEventListener('click', () => {
    try {
      const next = C.validateState(state);
      const count = C.applyImport(next, pendingImport.report, { mode: $('#import-mode').value, clearEmpty: $('#clear-empty').checked, validOnly: $('#valid-only').checked, replaceConfirmed: $('#replace-confirm').checked });
      state = C.validateState(next); $('#matrix-search').value = ''; $('#import-dialog').close(); pendingImport = null; changed(); toast(`${count} genótipo(s) importado(s). Notas convertidas para a base comercial.`);
    } catch (error) { toast(error.message, true); }
  });
  $('#backup-btn').addEventListener('click', () => {
    download(new Blob([JSON.stringify({ application: 'Wheat Research — Reação a doenças', exportedAt: new Date().toISOString(), ...state }, null, 2)], { type: 'application/json' }), 'backup-trigo-' + dateTag() + '.json');
    $('.more-menu').open = false; toast('Backup completo exportado.');
  });
  $('#restore-btn').addEventListener('click', () => { $('.more-menu').open = false; $('#backup-file').value = ''; $('#backup-file').click(); });
  $('#backup-file').addEventListener('change', async event => {
    const file = event.target.files[0]; if (!file || !state || fixedMode) return;
    const attempt = accessAttempt;
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('Arquivo maior que 20 MB.');
      const restored = C.validateState(JSON.parse(await file.text()));
      if (attempt !== accessAttempt) return;
      confirmAction('Restaurar backup', `Restaurar “${file.name}” com ${restored.genotypes.length} genótipos e ${restored.diseases.length} doenças? A sessão atual será substituída, incluindo notas, ordem e configurações.`, () => { state = restored; storageProtected = false; $('#matrix-search').value = ''; $('#radar-search').value = ''; changed(); toast('Backup restaurado com sucesso.'); });
    } catch (error) { if (attempt === accessAttempt) toast('Não foi possível restaurar: ' + error.message, true); }
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closePickers(); });
  $('#fixed-form').addEventListener('submit', unlockAccess);
  $('#fixed-lock').addEventListener('click', () => {
    writeStorage();
    lockAccess();
  });
  window.addEventListener('pagehide', () => {
    writeStorage();
    lockAccess(false);
  });
  window.addEventListener('storage', event => {
    if (state && !fixedMode && event.key === C.STORAGE_KEY) { storageProtected = true; $('#storage-warning').textContent = 'Esta base mudou em outra aba. Para evitar sobrescritas, o salvamento desta aba foi pausado. Exporte seu backup se necessário e recarregue para usar a versão mais recente.'; $('#storage-warning').hidden = false; $('#save-status').textContent = 'Salvamento pausado'; }
  });
  if (fixedMode) {
    ['template-btn', 'import-btn', 'export-excel-btn', 'diseases-btn', 'add-genotype-btn']
      .forEach(id => { $('#' + id).hidden = true; });
    $('.more-menu').hidden = true;
    $('.matrix-card .card-heading .helper').textContent = 'Consulte as avaliações da lista publicada.';
    $('.page-footer > span:last-child').textContent = 'Lista fixa para consulta.';
    $('.order-label').hidden = true;
    $('#matrix-scroll').setAttribute('aria-label', 'Matriz da lista fixa');
  } else {
    $('#fixed-title').textContent = 'Base local de genótipos';
    $('#fixed-submit').textContent = 'Abrir base local';
    [$('#fixed-alt'), $('#fixed-view-link')].forEach(link => {
      link.href = './';
      link.textContent = 'Lista fixa';
    });
  }
  lockAccess();
})();
