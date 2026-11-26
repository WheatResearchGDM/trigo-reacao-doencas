(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'), require('./vendor/fonts/montserrat.js'));
  else root.WheatCharts = factory(root.WheatCore, root.WheatFont);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, font) {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char]));
  function wrap(text, limit) {
    const words = String(text).split(/\s+/), lines = [];
    let line = '';
    for (let word of words) {
      if (line && line.length + word.length + 1 > limit) { lines.push(line); line = ''; }
      while (word.length > limit) { if (line) { lines.push(line); line = ''; } lines.push(word.slice(0, limit)); word = word.slice(limit); }
      if (word) line += (line ? ' ' : '') + word;
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }
  const text = (x, y, content, attrs = '') => `<text x="${x}" y="${y}" ${attrs}>${esc(content)}</text>`;
  function multiline(x, y, lines, attrs = '', lineHeight = 20) {
    return `<text x="${x}" y="${y}" ${attrs}>${lines.map((line, i) => `<tspan x="${x}" dy="${i ? lineHeight : 0}">${esc(line)}</tspan>`).join('')}</text>`;
  }
  const styleFor = (g, theme) => ({ color: theme.series[g.style % 3], dash: ['', '7 4', '2 4', '10 3 2 3', '14 4', '4 3'][g.style % 6] });
  const openSvg = (w, h, theme, title, description) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title + '. ' + description)}" font-family="Montserrat, Segoe UI, Arial, sans-serif" fill="${theme.text}"><title>${esc(title)}</title><desc>${esc(description)}</desc><rect width="${w}" height="${h}" fill="${theme.card}"/>`;
  function withEmbeddedFont(svg) {
    if (!font?.faces?.length) throw new Error('A fonte Montserrat não carregou. Confira a pasta vendor/fonts e recarregue a página.');
    const styles = font.faces.map(face => `@font-face{font-family:Montserrat;font-style:normal;font-weight:${face.weight};src:url("${face.dataUrl}") format("woff2");}`).join('');
    return svg.replace('</desc>', `</desc><defs><style type="text/css"><![CDATA[${styles}]]></style></defs>`);
  }
  function radar(state) {
    const { genotypes, diseases, omitted } = C.radarData(state), theme = C.THEMES[state.theme];
    if (!genotypes.length || diseases.length < 3) return { svg: null, reason: genotypes.length ? `Há ${diseases.length} doença(s) com notas em comum. Selecione ao menos três doenças com notas em todos os genótipos para formar o radar.` : 'Inclua um genótipo e selecione-o para visualizar o radar.', omitted };
    const w = 940, legend = [];
    let y = 58;
    genotypes.forEach(g => {
      const lines = wrap(g.name + (g.example ? ' · exemplo fictício' : ''), 76), style = styleFor(g, theme);
      legend.push(`<line x1="30" y1="${y - 5}" x2="61" y2="${y - 5}" stroke="${style.color}" stroke-width="3" stroke-dasharray="${style.dash}"/><circle cx="45" cy="${y - 5}" r="4" fill="${style.color}" stroke="${theme.markerStroke}" stroke-width="1.5"/>${multiline(73, y, lines, 'font-size="15" font-weight="600"', 18)}`);
      y += lines.length * 18 + 9;
    });
    const radius = 184, cx = w / 2, cy = y + radius + 39, footerY = cy + radius + 70, footerLines = wrap(omitted.length ? 'Sem nota em todos os selecionados: ' + omitted.map(d => d.name).join(', ') : 'Todas as doenças selecionadas têm notas em comum.', 105);
    const h = footerY + 60 + footerLines.length * 18;
    let svg = openSvg(w, h, theme, 'Perfil de resistência', `Escala ${C.scaleName(state.scale)}. ${C.direction(state.scale)}. ${diseases.length} doenças em comum.`);
    svg += text(30, 29, 'PERFIL DE RESISTÊNCIA', 'font-size="13" font-weight="700" letter-spacing="1.4"') + legend.join('');
    const point = (i, value) => { const angle = -Math.PI / 2 + i * Math.PI * 2 / diseases.length; return [cx + Math.cos(angle) * radius * value / 9, cy + Math.sin(angle) * radius * value / 9]; };
    for (let ring = 1; ring <= 9; ring++) svg += `<polygon points="${diseases.map((_, i) => point(i, ring).join(',')).join(' ')}" fill="none" stroke="${theme.grid}" stroke-width="${ring === 9 ? 1.4 : 1}"/>`;
    diseases.forEach((d, i) => {
      const [x, py] = point(i, 9), angle = -Math.PI / 2 + i * Math.PI * 2 / diseases.length;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const lx = cx + cos * (radius + 23), ly = cy + sin * (radius + 23);
      const lines = wrap(d.name, 23), anchor = cos > .2 ? 'start' : cos < -.2 ? 'end' : 'middle';
      svg += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${py}" stroke="${theme.grid}"/>`;
      svg += multiline(lx, ly + 5 - (lines.length - 1) * 8, lines, `font-size="16" font-weight="600" text-anchor="${anchor}"`, 18);
    });
    genotypes.forEach(g => {
      const style = styleFor(g, theme), points = diseases.map((d, i) => point(i, C.toDisplay(C.getNote(g, d.id), state.scale)));
      svg += `<polygon points="${points.map(p => p.join(',')).join(' ')}" fill="${style.color}" fill-opacity="0.13" stroke="${style.color}" stroke-width="2.7" stroke-dasharray="${style.dash}" stroke-linejoin="round"/>`;
      points.forEach(([x, py], i) => {
        const d = diseases[i], note = C.getNote(g, d.id), tooltip = `${g.name} | ${d.name} | Nota ${C.toDisplay(note, state.scale)} | ${C.classification(note)} | Escala ${C.scaleName(state.scale)}`;
        svg += `<g tabindex="0" aria-label="${esc(tooltip)}"><title>${esc(tooltip)}</title><circle cx="${x}" cy="${py}" r="5.4" fill="${style.color}" stroke="${theme.markerStroke}" stroke-width="1.8"/><circle cx="${x}" cy="${py}" r="10" fill="transparent"/></g>`;
      });
    });
    for (let ring = 1; ring <= 9; ring++) svg += text(cx + radius * ring / 9, cy + 5, ring, `font-size="12" text-anchor="middle" fill="${theme.muted}" stroke="${theme.card}" stroke-width="3" paint-order="stroke"`);
    svg += text(w / 2, footerY, `Escala ${C.scaleName(state.scale)} · ${C.direction(state.scale)}`, 'font-size="15" text-anchor="middle" font-weight="600"');
    svg += text(w / 2, footerY + 21, state.scale === 'research' ? 'Maior resistência em direção ao centro · notas de 1 a 9' : 'Maior resistência em direção à borda · notas de 1 a 9', `font-size="13" text-anchor="middle" fill="${theme.muted}"`);
    svg += multiline(w / 2, footerY + 44, footerLines, `font-size="12" text-anchor="middle" fill="${theme.muted}"`, 18) + '</svg>';
    return { svg, omitted };
  }
  function bars(state, genotypeId, suffix = '0') {
    const g = state.genotypes.find(item => item.id === genotypeId), theme = C.THEMES[state.theme], diseases = C.barDiseases(state);
    if (!g || !diseases.length) return null;
    const w = 760, left = 190, right = 740, span = right - left, col = span / 9;
    const titleLines = wrap(g.name, 43);
    const top = 31 + titleLines.length * 24 + (g.example ? 16 : 0), rowsTop = top + 64;
    let rowY = rowsTop;
    const rows = diseases.map(d => { const lines = wrap(d.name, 19), height = Math.max(35, lines.length * 18 + 12), item = { d, lines, y: rowY, height }; rowY += height; return item; });
    const h = rowY + 75;
    let svg = openSvg(w, h, theme, g.name, `Notas por doença. Escala ${C.scaleName(state.scale)}. ${C.direction(state.scale)}.`);
    svg += `<defs><linearGradient id="bar-gradient-${suffix}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${theme.barStart}"/><stop offset="1" stop-color="${theme.barEnd}"/></linearGradient></defs>`;
    svg += multiline(w / 2, 29, titleLines, 'text-anchor="middle" font-size="22" font-weight="700"', 24);
    if (g.example) svg += text(w / 2, top - 8, 'DADOS FICTÍCIOS DE DEMONSTRAÇÃO', `text-anchor="middle" font-size="10" letter-spacing="1" fill="${theme.muted}"`);
    svg += `<rect x="20" y="${top}" width="${left - 20}" height="36" fill="${theme.diseaseHeader}"/>` + text((left + 20) / 2, top + 24, 'DOENÇAS', 'text-anchor="middle" font-size="14" font-weight="700"');
    for (let i = 0; i < 9; i++) {
      const commercial = C.toCommercial(i + 1, state.scale);
      svg += `<rect x="${left + col * i}" y="${top}" width="${col}" height="36" fill="${theme.header}" stroke="${theme.card}" stroke-width="1"/>`;
      svg += text(left + col * (i + .5), top + 24, C.classification(commercial), 'text-anchor="middle" font-size="15" font-weight="700" fill="#FFFFFF"');
      svg += text(left + col * (i + .5), top + 55, i + 1, `text-anchor="middle" font-size="15" fill="${theme.muted}"`);
    }
    rows.forEach(({ d, lines, y, height }, index) => {
      const note = C.getNote(g, d.id), shown = C.toDisplay(note, state.scale), center = y + height / 2;
      svg += `<rect x="20" y="${y}" width="${w - 40}" height="${height}" fill="${theme.background}" fill-opacity="${index % 2 ? .48 : 1}"/>`;
      svg += multiline(left - 12, center + 5 - (lines.length - 1) * 9, lines, 'text-anchor="end" font-size="15" font-weight="600"', 18);
      if (note === null) svg += text(left + 12, center + 5, 'Sem dado', `font-size="14" fill="${theme.muted}"`);
      else {
        const width = span * shown / 9, bh = 24, r = 11, xEnd = left + width, yTop = center - bh / 2;
        const tooltip = `${g.name} | ${d.name} | Nota ${shown} | ${C.classification(note)} | Escala ${C.scaleName(state.scale)}`;
        svg += `<g tabindex="0" aria-label="${esc(tooltip)}"><title>${esc(tooltip)}</title><path d="M ${left} ${yTop} H ${xEnd - r} Q ${xEnd} ${yTop} ${xEnd} ${yTop + r} V ${yTop + bh - r} Q ${xEnd} ${yTop + bh} ${xEnd - r} ${yTop + bh} H ${left} Z" fill="url(#bar-gradient-${suffix})"/></g>`;
      }
      svg += `<line x1="20" y1="${y + height}" x2="${right}" y2="${y + height}" stroke="${theme.card}" stroke-width="1"/>`;
    });
    for (let i = 0; i <= 9; i++) svg += `<line x1="${left + col * i}" y1="${rowsTop}" x2="${left + col * i}" y2="${rowY}" stroke="${theme.card}" stroke-width="1" opacity="0.7"/>`;
    svg += text(w / 2, rowY + 29, `Escala ${C.scaleName(state.scale)} · ${C.direction(state.scale)}`, 'font-size="14" font-weight="600" text-anchor="middle"');
    svg += text(w / 2, rowY + 51, 'AS: altamente suscetível · INT: intermediário · AR: altamente resistente', `font-size="11" text-anchor="middle" fill="${theme.muted}"`) + '</svg>';
    return svg;
  }
  return { esc, wrap, styleFor, radar, bars, withEmbeddedFont };
});
