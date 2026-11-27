const { randomBytes } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const Core = require('../core.js');
const Excel = require('../excel.js');
const FixedList = require('../fixed-list.js');

async function prepare() {
  const [excelPath, scale, secretPath] = process.argv.slice(2);
  if (!excelPath || !['commercial', 'research'].includes(scale) || !secretPath) {
    throw new Error('Uso: node scripts/preparar-lista-fixa.cjs PLANILHA.xlsx commercial|research SENHA.txt');
  }
  const repo = await fs.realpath(path.join(__dirname, '..'));
  const secretDirectory = await fs.realpath(path.dirname(path.resolve(secretPath)));
  const relative = path.relative(repo, secretDirectory);
  if (!path.isAbsolute(relative) && (relative === '' || relative.split(path.sep)[0] !== '..')) {
    throw new Error('Salve a senha em uma pasta local fora do repositório.');
  }
  if ((await fs.stat(excelPath)).size > 20 * 1024 * 1024) throw new Error('A planilha supera 20 MB.');
  const workbook = await Excel.readWorkbook(await fs.readFile(excelPath));
  const state = Core.createState();
  const report = Core.validateImport(state, workbook.rows, scale);
  if (report.structuralError || report.errors.length || !report.records.length) {
    throw new Error(`Planilha inválida: ${report.errors.length} erro(s). Confira a aba Notas no importador antes de preparar a lista.`);
  }
  state.genotypes = [];
  state.radarIds = [];
  state.barIds = [null, null];
  state.nextStyle = 0;
  state.scale = scale;
  Core.applyImport(state, report, { mode: 'replace', replaceConfirmed: true });
  state.radarIds = state.genotypes.slice(0, 2).map(genotype => genotype.id);

  const password = randomBytes(24).toString('base64url');
  const payload = await FixedList.seal(Core.validateState(state), password);
  const file = path.join(repo, 'lista-fixa.enc.json');
  const localSecret = path.join(secretDirectory, path.basename(secretPath));
  await fs.writeFile(localSecret, password + '\n', { flag: 'wx', mode: 0o600 });
  await fs.writeFile(file, JSON.stringify(payload) + '\n', { flag: 'wx' });
  console.log(`Lista criptografada com ${state.genotypes.length} genótipos. Senha gravada apenas no arquivo local informado.`);
}

prepare().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
