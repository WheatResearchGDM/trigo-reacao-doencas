import { Window } from 'happy-dom';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('..', import.meta.url));
const C = require(path.join(root, 'core.js'));
const FixedList = require('../fixed-list.js');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<link\b[^>]*>/gi, '');
const checks = [];
const testPassword = 'uma-senha-ficticia-utilizada-no-teste';
const fixture = C.createState();
fixture.genotypes[0].name = 'MATERIAL FICTÍCIO PROTEGIDO';
const envelope = await FixedList.seal(fixture, testPassword);
function makeWindow(saved, query = '') {
  const window = new Window({ url: 'http://localhost:4173/' + query, settings: { disableCSSFileLoading: true, disableJavaScriptFileLoading: true } });
  window.document.write(html);
  window.HTMLElement.prototype.scrollIntoView = function () {};
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new window.Event('close')); };
  if (saved) window.localStorage.setItem(C.STORAGE_KEY, saved);
  window.fetch = async url => {
    assert.equal(url, 'lista-fixa.enc.json');
    return { ok: true, json: async () => envelope };
  };
  for (const file of ['vendor/fonts/montserrat.js', 'core.js', 'charts.js', 'excel.js', 'fixed-list.js', 'app.js']) window.eval(fs.readFileSync(path.join(root, file), 'utf8'));
  return window;
}
async function enterPassword(window, password = testPassword) {
  const document = window.document;
  document.querySelector('#fixed-password').value = password;
  document.querySelector('#fixed-form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  for (let tries = 0; document.querySelector('#fixed-submit').disabled && tries < 150; tries++) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.equal(document.querySelector('#fixed-submit').disabled, false, 'a abertura deve finalizar');
}
async function makeLocalWindow(saved) {
  const window = makeWindow(saved, '?lista=local');
  await enterPassword(window);
  assert.equal(window.document.querySelector('#app-content').hidden, false);
  return window;
}
let w = await makeLocalWindow();
let d = w.document;
const q = selector => d.querySelector(selector);
const fill = (selector, value, event = 'input') => { const input = q(selector); assert.ok(input, selector); input.value = value; input.dispatchEvent(new w.Event(event, { bubbles: true })); return input; };
const click = selector => { assert.ok(q(selector), selector); q(selector).click(); };
const check = async (name, callback) => { await callback(); checks.push(name); console.log('PASS ' + name); };
await check('inicialização: matriz, radar sem rodapé e duas barras com legenda', () => {
  assert.equal(d.querySelectorAll('#matrix tbody tr').length, 3);
  assert.equal(d.querySelectorAll('.chart-container svg').length, 3);
  assert.equal(q('#radar-omitted, .radar-note'), null);
  assert.equal(d.querySelectorAll('.bar-class-legend').length, 2);
  assert.match(q('.no-data-legend').textContent, /S\.I\. = sem informação/);
});
await check('edição atualiza SVG imediatamente e preserva cor 8 comercial / 2 pesquisa', () => {
  fill('[data-g="g0"][data-d="d0"]', '8'); const color = q('[data-g="g0"][data-d="d0"]').parentElement.style.background;
  assert.match(q('#bar-chart-0').innerHTML, /Mosaico \| Nota 8 \| R/);
  click('[data-scale="research"]'); assert.equal(q('[data-g="g0"][data-d="d0"]').value, '2');
  assert.equal(q('[data-g="g0"][data-d="d0"]').parentElement.style.background, color);
  assert.match(q('#bar-chart-0').innerHTML, /Mosaico \| Nota 2 \| R/);
});
await check('nota inválida informa célula e não altera a avaliação; Escape recupera nota', () => {
  const cell = fill('[data-g="g0"][data-d="d0"]', '0'); assert.equal(cell.getAttribute('aria-invalid'), 'true'); assert.equal(q('#cell-error').hidden, false);
  assert.match(q('#bar-chart-0').innerHTML, /Mosaico \| Nota 2 \| R/);
  cell.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); assert.equal(cell.value, '2');
});
await check('edição na pesquisa converte uma vez e volta corretamente ao comercial', () => {
  fill('[data-g="g0"][data-d="d0"]', '3'); click('[data-scale="commercial"]'); assert.equal(q('[data-g="g0"][data-d="d0"]').value, '7');
});
await check('célula vazia mantém ausência, sem barra zero', () => {
  const cell = fill('[data-g="g0"][data-d="d0"]', '');
  assert.match(cell.title, /S\.I\./);
  assert.match(q('#bar-chart-0').innerHTML, />S\.I\.<\/text>/);
  assert.ok(!q('#bar-chart-0').innerHTML.includes('Mosaico | Nota 0'));
  fill('[data-g="g0"][data-d="d0"]', '8');
});
await check('tema Biotrigo troca os gráficos sem trocar a cor do heatmap', () => {
  const color = q('[data-g="g0"][data-d="d0"]').parentElement.style.background;
  fill('#theme', 'biotrigo', 'change'); assert.ok(q('#radar-chart').innerHTML.includes('#FF6B00')); assert.equal(q('[data-g="g0"][data-d="d0"]').parentElement.style.background, color);
});
await check('formulário inclui genótipo, coloca no final e foca na nova linha', () => {
  click('#add-genotype-btn'); fill('#genotype-name', 'QUARTO MATERIAL'); fill('#genotype-kind', 'linhagem', 'change'); q('#editor-form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(d.querySelectorAll('#matrix tbody tr').length, 4); assert.match(q('#matrix tbody tr:last-child').textContent, /QUARTO MATERIAL/); assert.equal(d.activeElement.className, 'note-input');
});
await check('radar inclui terceiro e bloqueia quarto na interface', () => {
  const toggle = id => { const box = q(`[data-radar-id="${id}"]`); box.checked = true; box.dispatchEvent(new w.Event('change', { bubbles: true })); };
  toggle('g2'); assert.equal(q('#radar-count').textContent, '3 / 3'); const last = q('#matrix tbody tr:last-child').dataset.rowId;
  toggle(last); assert.equal(q('#radar-count').textContent, '3 / 3'); assert.equal(q(`[data-radar-id="${last}"]`).checked, false); assert.match(q('#toast').textContent, /máximo 3/);
});
await check('barras têm seleção independente e comparação pode ser desativada', () => {
  const radar = [...d.querySelectorAll('[data-radar-id]:checked')].map(e => e.dataset.radarId);
  click('[data-picker-open="1"]'); click('[data-bar-select="1"][data-genotype="g2"]');
  assert.match(q('#bar-chart-1').innerHTML, /EXEMPLO VALE/); assert.match(q('#bar-chart-0').innerHTML, /EXEMPLO AURORA/);
  assert.deepEqual([...d.querySelectorAll('[data-radar-id]:checked')].map(e => e.dataset.radarId), radar);
  q('#compare').checked = false; q('#compare').dispatchEvent(new w.Event('change', { bubbles: true })); assert.equal(q('#second-bar').hidden, true);
});
await check('busca de vários genótipos na matriz, no radar e nas barras', () => {
  const search = 'Vale, aurora';
  const listIds = (selector, dataKey) => [...d.querySelectorAll(selector)].map(item => item.dataset[dataKey]);
  fill('#radar-search', search);
  assert.deepEqual(listIds('[data-radar-id]', 'radarId'), ['g0', 'g2']);
  assert.equal(q('#radar-count').textContent, '3 / 3');
  fill('#radar-search', '');
  click('[data-picker-open="0"]');
  fill('#picker-search-0', search);
  assert.deepEqual(listIds('[data-bar-select="0"]', 'genotype'), ['g0', 'g2']);
  assert.match(q('#bar-chart-0').innerHTML, /EXEMPLO AURORA/);
  fill('#matrix-search', search);
  assert.deepEqual(listIds('#matrix tbody tr', 'rowId'), ['g0', 'g2']);
  assert.equal(q('[data-genotype="g0"][data-move="-1"]').disabled, true); assert.equal(q('[data-genotype="g2"][data-move="1"]').disabled, true);
  click('[data-genotype="g0"][data-move="1"]'); assert.equal(q('#matrix tbody tr:nth-child(2)').dataset.rowId, 'g0'); assert.equal(q('[data-g="g0"][data-d="d0"]').value, '8');
  fill('#matrix-search', 'EXEMPLO');
  assert.deepEqual(listIds('#matrix tbody tr', 'rowId'), ['g2', 'g1', 'g0']);
});
await check('renomear genótipo preserva notas e seletores', () => {
  click('[data-edit="g0"]'); fill('#genotype-name', 'EXEMPLO AURORA RENOMEADO'); q('#editor-form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(q('[data-g="g0"][data-d="d0"]').value, '8'); assert.match(q('#bar-chart-0').innerHTML, /EXEMPLO AURORA RENOMEADO/);
});
await check('gerenciar doenças renomeia, desativa e reativa sem perder notas', () => {
  click('#diseases-btn'); fill('[data-disease-name="d0"]', 'Mosaico teste', 'change'); assert.match(q('#matrix').textContent, /Mosaico teste/);
  const toggle = checked => { const box = q('[data-disease-toggle="d0"]'); box.checked = checked; box.dispatchEvent(new w.Event('change', { bubbles: true })); };
  toggle(false); assert.equal(q('[data-g="g0"][data-d="d0"]'), null); toggle(true); assert.equal(q('[data-g="g0"][data-d="d0"]').value, '8');
  q('#diseases-dialog').close();
});
await check('exclusão exige confirmação e atualiza os gráficos', () => {
  click('[data-delete="g1"]'); assert.equal(q('#confirm-dialog').open, true); assert.match(q('#confirm-message').textContent, /HORIZONTE/);
  click('#confirm-action'); assert.equal(q('[data-row-id="g1"]'), null); assert.equal(q('[data-radar-id="g1"]'), null);
});
await check('sessão salva e restaurada mantém ordem, notas, tema e seleções', async () => {
  w.dispatchEvent(new w.Event('pagehide')); const saved = w.localStorage.getItem(C.STORAGE_KEY), model = C.validateState(JSON.parse(saved));
  const previous = w; w = await makeLocalWindow(saved); d = w.document;
  assert.equal(q('#theme').value, 'biotrigo'); assert.equal(q('[data-g="g0"][data-d="d0"]').value, '8'); assert.equal(q('#compare').checked, false);
  assert.deepEqual([...d.querySelectorAll('#matrix tbody tr')].map(row => row.dataset.rowId), model.genotypes.map(g => g.id));
  previous.happyDOM.abort();
});
await check('botão de doenças filtra as duas barras, preserva matriz e radar e trata seleção vazia', async () => {
  const fresh = C.createState(), previous = w; w = await makeLocalWindow(JSON.stringify(fresh)); d = w.document; previous.happyDOM.abort();
  const matrix = q('#matrix').innerHTML, radar = q('#radar-chart').innerHTML;
  click('#bar-diseases-btn'); assert.equal(q('#bar-diseases-dialog').open, true);
  assert.equal(d.querySelectorAll('[data-bar-disease]').length, 10);
  const box = q('[data-bar-disease="d6"]'); box.checked = false; box.dispatchEvent(new w.Event('change', { bubbles: true }));
  assert.ok(!q('#bar-chart-0').innerHTML.includes('Giberela')); assert.ok(!q('#bar-chart-1').innerHTML.includes('Giberela'));
  assert.equal(q('#matrix').innerHTML, matrix); assert.equal(q('#radar-chart').innerHTML, radar);
  assert.match(q('#bars-disease-count').textContent, /9 de 10/);
  click('#bar-diseases-none'); assert.equal(q('#bar-chart-0 svg'), null); assert.equal(q('[data-export="bar0"]').disabled, true);
  assert.match(q('#bar-chart-0').textContent, /Escolher e ordenar doenças/);
  click('#bar-diseases-all'); assert.equal(d.querySelectorAll('[data-bar-disease]:checked').length, 10); assert.ok(q('#bar-chart-0 svg'));
});
await check('atalho somente com nota usa os materiais das barras e sobrevive à recarga', async () => {
  click('#bar-diseases-noted'); assert.equal(q('[data-bar-disease="d8"]').checked, false); assert.equal(q('[data-bar-disease="d9"]').checked, true);
  assert.ok(!q('#bar-chart-0').innerHTML.includes('Brusone F.')); assert.doesNotMatch(q('#bar-chart-1').innerHTML, />S\.I\.<\/text>/);
  w.dispatchEvent(new w.Event('pagehide')); const saved = w.localStorage.getItem(C.STORAGE_KEY), previous = w;
  w = await makeLocalWindow(saved); d = w.document; previous.happyDOM.abort();
  assert.match(q('#bars-disease-count').textContent, /9 de 10/); assert.ok(!q('#bar-chart-1').innerHTML.includes('Brusone F.'));
  q('#compare').checked = false; q('#compare').dispatchEvent(new w.Event('change', { bubbles: true }));
  click('#bar-diseases-btn'); click('#bar-diseases-noted'); assert.equal(q('[data-bar-disease="d8"]').checked, true);
  assert.match(q('#bars-disease-count').textContent, /10 de 10/);
});
await check('fonte local está disponível para exportação dos gráficos sem CDN', () => {
  assert.equal(w.WheatFont.family, 'Montserrat');
  const svg = w.WheatCharts.withEmbeddedFont(q('#bar-chart-0').innerHTML);
  assert.match(svg, /data:font\/woff2;base64,/); assert.match(svg, /font-family="Montserrat/);
});
await check('setas das barras ordenam os dois gráficos sem mudar matriz ou teia', async () => {
  const previous = w; w = await makeLocalWindow(JSON.stringify(C.createState())); d = w.document; previous.happyDOM.abort();
  const matrix = q('#matrix').innerHTML, radar = q('#radar-chart').innerHTML;
  click('#bar-diseases-btn');
  assert.equal(q('[data-bar-disease-move="-1"][data-disease-id="d0"]').disabled, true);
  assert.equal(q('[data-bar-disease-move="1"][data-disease-id="d9"]').disabled, true);
  click('[data-bar-disease-move="1"][data-disease-id="d0"]');
  assert.equal(q('[data-bar-order-id]').dataset.barOrderId, 'd1');
  for (const index of [0, 1]) { const svg = q(`#bar-chart-${index}`).innerHTML; assert.ok(svg.indexOf('>Mancha A.</tspan>') < svg.indexOf('>Mosaico</tspan>')); }
  assert.equal(q('#matrix').innerHTML, matrix); assert.equal(q('#radar-chart').innerHTML, radar);
  q('#bar-diseases-dialog').close();
});
await check('setas dos vértices alteram a teia e as duas ordens sobrevivem à recarga', async () => {
  const bars = q('#bar-chart-0').innerHTML;
  click('#radar-config-btn'); assert.match(q('#disease-tab-help').textContent, /sentido horário/);
  assert.equal(q('[data-disease-move="-1"][data-disease-id="d6"]').disabled, true);
  assert.equal(q('[data-disease-move="1"][data-disease-id="d7"]').disabled, true);
  click('[data-disease-move="-1"][data-disease-id="d9"]');
  assert.equal(q('#disease-list .disease-fixed-name').textContent, 'Brusone E.');
  assert.equal(q('#bar-chart-0').innerHTML, bars);
  const svg = q('#radar-chart').innerHTML; assert.ok(svg.indexOf('>Brusone E.</tspan>') < svg.indexOf('>Giberela</tspan>'));
  w.dispatchEvent(new w.Event('pagehide')); const saved = w.localStorage.getItem(C.STORAGE_KEY), previous = w;
  const model = C.validateState(JSON.parse(saved)); assert.equal(model.barOrder[0], 'd1'); assert.equal(model.radarOrder[0], 'd9');
  w = await makeLocalWindow(saved); d = w.document; previous.happyDOM.abort();
  assert.equal(q('#bar-chart-0').innerHTML, bars); assert.equal(q('#radar-chart').innerHTML, svg);
});
await check('nova doença entra no fim das ordens sem invalidar o backup', () => {
  click('#diseases-btn'); fill('#new-disease', 'Doença de teste');
  q('#add-disease-form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  w.dispatchEvent(new w.Event('pagehide')); const state = C.validateState(JSON.parse(w.localStorage.getItem(C.STORAGE_KEY)));
  const added = state.diseases.at(-1); assert.equal(added.name, 'Doença de teste');
  assert.equal(state.barOrder.at(-1), added.id); assert.equal(state.radarOrder.at(-1), added.id); assert.ok(state.barIncluded.includes(added.id));
});
const previous = w;
w = await makeLocalWindow(JSON.stringify(C.createState()));
d = w.document;
await previous.happyDOM.abort();
w.WheatExcel.readWorkbook = async () => ({
  rows: [['Genótipo', 'GID', 'Mosaico'], ['MATERIAL TESTE', '000123456', 8]],
  detected: 'Comercial'
});
const file = new w.File(['xlsx'], 'teste.xlsx');
Object.defineProperty(q('#excel-file'), 'files', { value: [file] });
q('#excel-file').dispatchEvent(new w.Event('change', { bubbles: true }));
await new Promise(resolve => setImmediate(resolve));
await check('prévia de importação e matriz ocultam o GID, que fica salvo no navegador', () => {
  fill('#import-scale', 'commercial', 'change');
  assert.deepEqual([...d.querySelectorAll('#import-report th')].map(th => th.textContent), ['Genótipo', 'Mosaico']);
  assert.doesNotMatch(q('#import-report').textContent, /000123456/);
  assert.equal(q('#confirm-import').disabled, false);
  click('#confirm-import');
  assert.match(q('#matrix').textContent, /MATERIAL TESTE/);
  assert.doesNotMatch(q('#matrix').textContent, /GID|000123456/);
  w.dispatchEvent(new w.Event('pagehide'));
  assert.equal(JSON.parse(w.localStorage.getItem(C.STORAGE_KEY)).genotypes.at(-1).gid, '000123456');
});
await check('Desmarcar todos limpa a teia mesmo com busca ativa e preserva a seleção vazia ao recarregar', async () => {
  await enterPassword(w);
  const bars = q('#bars-section').innerHTML;
  const matrix = q('#matrix').innerHTML;
  fill('#radar-search', 'Vale');
  assert.equal(d.querySelectorAll('[data-radar-id]:checked').length, 0);
  assert.equal(q('#radar-count').textContent, '2 / 3');
  assert.equal(q('#radar-clear-btn').disabled, false);
  click('#radar-clear-btn');
  assert.equal(q('#radar-count').textContent, '0 / 3');
  assert.equal(q('#radar-clear-btn').disabled, true);
  assert.equal(q('[data-export="radar"]').disabled, true);
  assert.match(q('#radar-chart').textContent, /Nenhum genótipo selecionado/);
  assert.equal(q('#bars-section').innerHTML, bars);
  assert.equal(q('#matrix').innerHTML, matrix);
  w.dispatchEvent(new w.Event('pagehide'));
  const saved = w.localStorage.getItem(C.STORAGE_KEY), beforeReload = w;
  w = await makeLocalWindow(saved); d = w.document; beforeReload.happyDOM.abort();
  assert.equal(q('#radar-count').textContent, '0 / 3');
  assert.equal(d.querySelectorAll('[data-radar-id]:checked').length, 0);
  const choice = q('[data-radar-id="g0"]');
  choice.checked = true;
  choice.dispatchEvent(new w.Event('change', { bubbles: true }));
  assert.equal(q('#radar-count').textContent, '1 / 3');
  assert.ok(q('#radar-chart svg'));
});
await w.happyDOM.abort();
{
  const localData = JSON.stringify(C.createState());
  w = makeWindow(localData);
  d = w.document;
  assert.equal(q('#app-content').hidden, true);
  await enterPassword(w, 'senha-errada');
  assert.equal(q('#app-content').hidden, true);
  assert.match(q('#fixed-error').textContent, /Senha incorreta/);
  assert.ok(!d.body.innerHTML.includes(fixture.genotypes[0].name));
  await enterPassword(w);
  assert.equal(q('#app-content').hidden, false);
  assert.match(q('#matrix').textContent, /MATERIAL FICTÍCIO PROTEGIDO/);
  assert.equal(q('.note-input').readOnly, true);
  assert.equal(w.localStorage.getItem(C.STORAGE_KEY), localData);
  click('#fixed-lock');
  assert.equal(q('#app-content').hidden, true);
  assert.equal(q('#fixed-password').value, '');
  assert.ok(!d.body.innerHTML.includes(fixture.genotypes[0].name));
  await enterPassword(w);
  assert.equal(q('#app-content').hidden, false);
  w.dispatchEvent(new w.Event('pagehide'));
  assert.equal(q('#app-content').hidden, true);
  assert.ok(!d.body.innerHTML.includes(fixture.genotypes[0].name));
  assert.equal(w.localStorage.getItem(C.STORAGE_KEY), localData);
  await w.happyDOM.abort();
  checks.push('endereço principal abre a lista fixa só com senha e não grava dados no navegador');
  console.log('PASS ' + checks.at(-1));
}
await check('genótipos da base local só aparecem após a senha e somem ao bloquear', async () => {
  const saved = C.createState();
  const marker = 'MATERIAL LOCAL FICTÍCIO E RESERVADO';
  saved.genotypes[0].name = marker;
  const localData = JSON.stringify(saved);
  for (const route of ['', '?lista=fixa', '?lista=local', '?lista=desconhecida']) {
    w = makeWindow(localData, route);
    d = w.document;
    assert.equal(q('#fixed-access').hidden, false);
    assert.equal(q('#app-content').hidden, true);
    assert.ok(!d.body.innerHTML.includes(marker));
    assert.equal(w.localStorage.getItem(C.STORAGE_KEY), localData);
    await w.happyDOM.abort();
  }
  w = makeWindow(localData, '?lista=local');
  d = w.document;
  await enterPassword(w, 'senha-errada');
  assert.equal(q('#app-content').hidden, true);
  assert.ok(!d.body.innerHTML.includes(marker));
  await enterPassword(w);
  assert.match(q('#matrix').textContent, /MATERIAL LOCAL FICTÍCIO E RESERVADO/);
  assert.equal(q('.note-input').readOnly, false);
  click('[data-edit="g0"]');
  assert.equal(q('#genotype-name').value, marker);
  w.dispatchEvent(new w.Event('pagehide'));
  assert.equal(q('#app-content').hidden, true);
  assert.equal(q('#editor-dialog').open, false);
  assert.equal(q('#genotype-name').value, '');
  assert.ok(!d.body.innerHTML.includes(marker));
  assert.equal(JSON.parse(w.localStorage.getItem(C.STORAGE_KEY)).genotypes[0].name, marker);
  await w.happyDOM.abort();
});
console.log(JSON.stringify({ checks: checks.length, result: 'passed', engine: 'Happy DOM 20.8.4; simulated DOM, not visual browser QA' }));
