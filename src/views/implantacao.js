// Aba Implantação: terreno natural (topografia), platôs de terraplenagem, prédio,
// fundações e volumes de corte e aterro, mais as etapas que aparecem no 3D,
// no Perfil 2D e na prancha.
import { contexto } from '../geo/contexto.js';
import {
  implantacaoPadrao, ETAPAS, TIPOS_FUNDACAO, REFERENCIAS_COTA, areaPoligono, alturaPredio, cotaFundoSubsolo,
  furoMaisProximo, camadasAtravessadas, reduzirPontos,
} from '../geo/implantacao.js';
import { pontosTopografiaDXF, pontosTopografiaTabela } from '../io/lerDXF.js';
import { gerarDXFLocacao, lerFundacoesDXF } from '../io/dxfImplantacao.js';
import { lerCSV } from '../io/csv.js';
import { baixar, lerTexto, lerXLSX, nomeArquivo } from '../io/arquivos.js';
import { solo, secLabel } from '../model/catalogo.js';
import { uid } from '../model/projeto.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const f2 = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '—');
const m3 = (v) => (Number.isFinite(v) ? `${Math.round(v).toLocaleString('pt-BR')} m³` : '—');
const nr = (v) => { const t = String(v ?? '').trim().replace(',', '.'); return t === '' || !Number.isFinite(+t) ? null : +t; };
const val = (v) => (v === null || v === undefined ? '' : String(v));

/** Texto "x; y" por linha ↔ lista de vértices. */
export const verticesParaTexto = (pts) => pts.map(([x, y]) => `${+x.toFixed(3)}; ${+y.toFixed(3)}`).join('\n');
export function textoParaVertices(txt) {
  return String(txt).split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const p = l.split(/[;\t]|\s{1,}/).map((s) => s.trim()).filter(Boolean).map((s) => +s.replace(',', '.'));
    return p.length >= 2 && p.slice(0, 2).every(Number.isFinite) ? [p[0], p[1]] : null;
  }).filter(Boolean);
}
/** Retângulo por origem (canto), largura (x), comprimento (y) e rotação (graus, anti-horário). */
export function retangulo(x0, y0, larg, comp, rot = 0) {
  const a = (rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [[0, 0], [larg, 0], [larg, comp], [0, comp]].map(([u, v]) => [+(x0 + u * c - v * s).toFixed(3), +(y0 + u * s + v * c).toFixed(3)]);
}

export function criarImplantacao(app) {
  const raiz = document.getElementById('implConteudo');
  const doc = () => app.store.doc;
  const commitImpl = (fn) => app.store.commit((d) => { const i = implantacaoPadrao(d.implantacao || {}); fn(i, d); d.implantacao = i; });

  function render() {
    if (app.ui.view !== 'implantacao') return;
    const d = doc(), ctx = contexto(d), impl = ctx.impl;
    const v = ctx.temImplantacao ? ctx.volumes() : null;
    raiz.innerHTML = `
      <div class="impl-grade">
        ${cartaoTerreno(ctx)}
        ${cartaoEtapas(impl)}
        ${cartaoPlatos(impl)}
        ${cartaoPredio(impl, ctx)}
        ${cartaoVolumes(v, impl)}
        ${cartaoFundacoes(impl, ctx, d)}
      </div>`;
  }

  // ── cartões ──
  function cartaoTerreno(ctx) {
    const t = ctx.impl.topografia;
    const fonte = t.pontos.length >= 3
      ? `<b>Topografia</b>: ${t.pontos.length.toLocaleString('pt-BR')} pontos${t.origem ? ` (${esc(t.origem)})` : ''}. As camadas acompanham a superfície pelas espessuras dos furos.`
      : '<b>Pelos furos</b>: superfície interpolada pelas cotas das bocas. Para volumes confiáveis, importe a topografia.';
    return `<section class="impl-card">
      <h3>Terreno natural</h3>
      <p class="impl-nota">${fonte}</p>
      <div class="impl-botoes">
        <button class="t-btn" data-ia="importarTopo" title="CSV ou XLSX com colunas x, y, z (ou este, norte, cota); DXF com pontos cotados, curvas de nível com elevação ou polilinhas 3D">Importar topografia (CSV, XLSX ou DXF)</button>
        ${t.pontos.length ? '<button class="t-btn" data-ia="removerTopo">Remover topografia</button>' : ''}
      </div>
      <input type="file" id="implTopoFile" accept=".csv,.txt,.xlsx,.dxf" hidden />
    </section>`;
  }

  function cartaoEtapas(impl) {
    return `<section class="impl-card">
      <h3>Etapas</h3>
      <p class="impl-nota">O que estiver ligado aparece no 3D, no Perfil 2D e na prancha.</p>
      <div class="impl-etapas">${ETAPAS.map((e) => `<label class="mchk"><input type="checkbox" data-etapa="${e.id}" ${impl.etapas[e.id] ? 'checked' : ''}/> ${e.nome}</label>`).join('')}</div>
    </section>`;
  }

  function cartaoPlatos(impl) {
    const linhas = impl.plataformas.map((p) => `<tr data-pl="${p.id}">
        <td><input data-k="nome" value="${esc(p.nome)}" /></td>
        <td><input data-k="cota" value="${val(p.cota)}" inputmode="decimal" /></td>
        <td><input data-k="taludeCorte" value="${val(p.taludeCorte)}" inputmode="decimal" title="H por 1 V" /></td>
        <td><input data-k="taludeAterro" value="${val(p.taludeAterro)}" inputmode="decimal" title="H por 1 V" /></td>
        <td class="num">${p.pontos.length}</td><td class="num">${f2(areaPoligono(p.pontos), 0)}</td>
        <td class="acoes"><button class="t-btn" data-ia="desenharPlato" data-id="${p.id}" title="Redesenhar o contorno na planta">✎ Planta</button>
          <button class="t-btn" data-ia="verticesPlato" data-id="${p.id}" title="Editar os vértices por coordenadas">x; y</button>
          <button class="t-btn" data-ia="removerPlato" data-id="${p.id}" title="Remover">✕</button></td></tr>`).join('');
    return `<section class="impl-card largo">
      <h3>Terraplenagem: platôs</h3>
      <p class="impl-nota">Cada platô é um polígono com cota de projeto. Fora dele, o corte sobe pelo talude de corte e o aterro desce pelo talude de aterro, até encontrar o terreno natural. Taludes em H por 1 V (1,5 = 1V:1,5H).</p>
      ${impl.plataformas.length ? `<table class="impl-tab"><thead><tr><th>Nome</th><th>Cota (m)</th><th>Talude corte</th><th>Talude aterro</th><th>Vértices</th><th>Área (m²)</th><th></th></tr></thead><tbody>${linhas}</tbody></table>` : ''}
      <div class="impl-botoes">
        <button class="t-btn" data-ia="desenharPlato">+ Desenhar platô na planta</button>
        <button class="t-btn" data-ia="platoCoord">+ Platô por coordenadas</button>
      </div>
    </section>`;
  }

  function cartaoPredio(impl, ctx) {
    const p = impl.predio;
    if (!p) {
      return `<section class="impl-card">
        <h3>Prédio</h3>
        <p class="impl-nota">Projeção do prédio e cota do térreo. No 3D o prédio aparece como um volume padrão, pelo número de andares ou pela altura total.</p>
        <div class="impl-botoes"><button class="t-btn" data-ia="desenharPredio">+ Desenhar na planta</button><button class="t-btn" data-ia="predioRetangulo">+ Retângulo por coordenadas</button></div>
      </section>`;
    }
    const campo = (k, rot, t = '') => `<div class="mfield"><label>${rot}</label><input data-pr="${k}" value="${val(p[k])}" inputmode="decimal" ${t ? `title="${t}"` : ''}/></div>`;
    return `<section class="impl-card">
      <h3>Prédio</h3>
      <div class="impl-form">
        ${campo('cotaTerreo', 'Cota do térreo (m)')}
        ${campo('andares', 'Andares')}
        ${campo('peDireito', 'Pé-direito (m)')}
        ${campo('altura', 'Altura total (m)', 'Opcional: se preenchida, vale no lugar de andares × pé-direito')}
        ${campo('subsolos', 'Subsolos')}
        ${campo('peDireitoSubsolo', 'Pé-direito do subsolo (m)')}
      </div>
      <p class="impl-nota">Altura: ${f2(alturaPredio(p), 1)} m · projeção ${f2(areaPoligono(p.pontos), 0)} m²${p.subsolos ? ` · piso do último subsolo na cota ${f2(cotaFundoSubsolo(p))}` : ''}.</p>
      <div class="impl-botoes"><button class="t-btn" data-ia="desenharPredio">✎ Redesenhar na planta</button><button class="t-btn" data-ia="verticesPredio">x; y</button><button class="t-btn" data-ia="removerPredio">Remover prédio</button></div>
    </section>`;
  }

  function cartaoVolumes(v, impl) {
    if (!v || (!impl.plataformas.length && !(impl.predio?.subsolos))) {
      return `<section class="impl-card"><h3>Volumes</h3><p class="impl-nota">Lance um platô (ou um prédio com subsolo) para calcular corte e aterro.</p></section>`;
    }
    const camadas = v.porCamada.map((c) => {
      const nome = c.codigo === '—' ? 'Abaixo da profundidade investigada' : c.codigo.startsWith('H:') ? solo(c.codigo).label : `${c.codigo} — ${solo(c.codigo).label.split('—').pop().trim()}`;
      return `<tr><td><span class="impl-cor" style="background:${c.codigo === '—' ? '#ccc' : solo(c.codigo).fill}"></span>${esc(nome)}</td><td class="num">${m3(c.volume)}</td></tr>`;
    }).join('');
    return `<section class="impl-card">
      <h3>Volumes</h3>
      <div class="impl-vols">
        <div><span>Corte</span><b class="corte">${m3(v.corte)}</b></div>
        <div><span>Aterro</span><b class="aterro">${m3(v.aterro)}</b></div>
        ${v.subsolo ? `<div><span>Escavação do subsolo</span><b class="corte">${m3(v.subsolo)}</b></div>` : ''}
        <div><span>Saldo (escavado − aterro)</span><b>${m3(v.saldo)}</b></div>
      </div>
      <p class="impl-nota">Volumes geométricos (sem empolamento nem contração), na malha de ${f2(v.passo, 2)} m. Área em corte ${f2(v.areaCorte, 0)} m², em aterro ${f2(v.areaAterro, 0)} m².</p>
      ${camadas ? `<table class="impl-tab"><thead><tr><th>Material escavado</th><th>Volume</th></tr></thead><tbody>${camadas}</tbody></table>` : ''}
      <label class="mchk"><input type="checkbox" data-ia="mapaCA" ${app.ui.planta.mapaCA ? 'checked' : ''}/> Mostrar o mapa de corte e aterro na planta</label>
      <div class="impl-botoes"><button class="t-btn" data-ia="exportarVolumes">Exportar volumes (CSV)</button></div>
    </section>`;
  }

  function cartaoFundacoes(impl, ctx, d) {
    const linhas = impl.fundacoes.map((f) => {
      const c = ctx.cotasFundacao(f), pf = furoMaisProximo(f, d.furos);
      let travessia = '';
      if (pf) {
        const r = camadasAtravessadas(pf.furo, c.topo, c.base);
        travessia = `${esc(pf.furo.nome)} a ${f2(pf.dist, 1)} m · ${r.camadas.map((q) => esc(q.codigo + (q.origem && q.origem !== '-' ? `/${secLabel(q.origem)}` : ''))).join(' → ') || '—'}${r.nBase !== null ? ` · N na base ${r.nBase}` : ''}${r.alemDoFuro ? ' · <span class="aviso">passa do fundo do furo</span>' : ''}`;
      }
      const sel = (k, ops) => `<select data-k="${k}">${ops.map((o) => `<option value="${o.value}"${f[k] === o.value ? ' selected' : ''}>${o.label}</option>`).join('')}</select>`;
      const inp = (k, t = '') => `<input data-k="${k}" value="${val(f[k])}" inputmode="decimal" ${t ? `title="${t}"` : ''}/>`;
      const sap = f.tipo === 'sapata';
      return `<tr data-fd="${f.id}">
        <td><input data-k="nome" value="${esc(f.nome)}" /></td>
        <td>${sel('tipo', TIPOS_FUNDACAO)}</td>
        <td>${inp('x')}</td><td>${inp('y')}</td>
        <td>${sap ? inp('B', 'B (m)') : inp('d', 'Diâmetro do fuste (m)')}</td>
        <td>${sap ? inp('L', 'L (m)') : f.tipo === 'tubulao' ? inp('db', 'Diâmetro da base (m)') : '<span class="muted">—</span>'}</td>
        <td>${sap ? inp('h', 'Altura da sapata (m)') : inp('comp', 'Comprimento (m); ou preencha a cota da ponta')}</td>
        <td>${sap ? inp('rot', 'Rotação (graus)') : inp('cotaPonta', 'Cota da ponta (m); vale no lugar do comprimento')}</td>
        <td>${sel('ref', REFERENCIAS_COTA.map((r) => ({ value: r.value, label: { absoluta: 'Cota absoluta', natural: 'Prof. terreno natural', projeto: 'Prof. terreno de projeto' }[r.value] })))}</td>
        <td>${inp('nivel', sap ? 'Assentamento: cota (absoluta) ou profundidade (m)' : 'Arrasamento: cota (absoluta) ou profundidade (m)')}</td>
        <td class="num">${f2(c.topo)}</td><td class="num">${f2(c.base)}</td>
        <td class="impl-trav">${travessia}</td>
        <td><button class="t-btn" data-ia="removerFund" data-id="${f.id}" title="Remover">✕</button></td>
      </tr>`;
    }).join('');
    return `<section class="impl-card largo">
      <h3>Fundações</h3>
      <p class="impl-nota">Lance por tabela, clique na planta ou faça a ida e volta pelo CAD: baixe o DXF de locação (planta em coordenadas reais com uma biblioteca de blocos de estacas, sapatas e tubulões), copie os blocos para o lugar de cada fundação, preencha os atributos e importe o DXF de volta. O nível é a cota absoluta ou a profundidade a partir do terreno natural ou de projeto.</p>
      ${impl.fundacoes.length ? `<div class="impl-rolar"><table class="impl-tab fund"><thead><tr><th>Nome</th><th>Tipo</th><th>X</th><th>Y</th><th>Ø ou B</th><th>Base ou L</th><th>Comp. ou h</th><th>Cota ponta ou rot.</th><th>Referência</th><th>Nível</th><th>Topo</th><th>Base</th><th>Furo mais próximo e camadas atravessadas</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>` : ''}
      <div class="impl-botoes">
        <button class="t-btn" data-ia="novaFund">+ Fundação</button>
        <button class="t-btn" data-ia="posicionarFund">+ Clicar na planta</button>
        <button class="t-btn" data-ia="dxfLocacao">Baixar DXF de locação (com biblioteca)</button>
        <button class="t-btn" data-ia="importarDXFFund">Importar DXF das fundações</button>
        <button class="t-btn" data-ia="importarPlanFund" title="Colunas: nome, tipo, x, y, d, db, B, L, h, rot, ref, nivel, comp, cota_ponta">Importar planilha</button>
        ${impl.fundacoes.length ? '<button class="t-btn" data-ia="exportarFund" title="Fundações com o furo mais próximo e as camadas atravessadas, para os apps de sapatas e tubulão">Exportar JSON (apps de fundações)</button>' : ''}
      </div>
      <input type="file" id="implFundDXF" accept=".dxf" hidden />
      <input type="file" id="implFundPlan" accept=".csv,.txt,.xlsx" hidden />
    </section>`;
  }

  // ── ações ──
  const acoes = {
    importarTopo: () => document.getElementById('implTopoFile').click(),
    removerTopo: () => { commitImpl((i) => { i.topografia = { pontos: [], origem: '' }; }); app.toast('Topografia removida. Ctrl+Z desfaz.'); },
    desenharPlato: (id) => app.desenharPoligono('plataforma', id || null),
    platoCoord: () => editarVertices('Novo platô', [], (pts) => { const cota = cotaMedia(pts); commitImpl((i) => {
      i.plataformas.push({ id: uid('pl'), nome: `Platô ${i.plataformas.length + 1}`, pontos: pts, cota, taludeCorte: 1, taludeAterro: 1.5 });
    }); }),
    verticesPlato: (id) => {
      const p = implantacaoPadrao(doc().implantacao).plataformas.find((q) => q.id === id);
      if (p) editarVertices(p.nome, p.pontos, (pts) => commitImpl((i) => { i.plataformas.find((q) => q.id === id).pontos = pts; }));
    },
    removerPlato: (id) => commitImpl((i) => { i.plataformas = i.plataformas.filter((q) => q.id !== id); }),
    desenharPredio: () => app.desenharPoligono('predio'),
    predioRetangulo: () => {
      const z = doc().furos[0];
      const txt = prompt('Retângulo do prédio: X do canto; Y do canto; largura (m); comprimento (m); rotação (graus)', z ? `${Math.round(z.x)}; ${Math.round(z.y)}; 20; 30; 0` : '0; 0; 20; 30; 0');
      if (!txt) return;
      const [x0, y0, l, c, r = 0] = txt.split(';').map((s) => +s.trim().replace(',', '.'));
      if (![x0, y0, l, c, r].every(Number.isFinite) || l <= 0 || c <= 0) { app.toast('Use: X; Y; largura; comprimento; rotação'); return; }
      definirPredio(retangulo(x0, y0, l, c, r));
    },
    verticesPredio: () => {
      const p = implantacaoPadrao(doc().implantacao).predio;
      if (p) editarVertices('Prédio', p.pontos, (pts) => commitImpl((i) => { i.predio.pontos = pts; }));
    },
    removerPredio: () => commitImpl((i) => { i.predio = null; }),
    novaFund: () => commitImpl((i) => { i.fundacoes.push(novaFundacao(i, mediaFuros())); }),
    posicionarFund: () => app.posicionarFundacoes(),
    removerFund: (id) => commitImpl((i) => { i.fundacoes = i.fundacoes.filter((f) => f.id !== id); }),
    dxfLocacao: () => { baixar(gerarDXFLocacao(doc()), nomeArquivo(`locacao_${doc().projeto.nome}`, 'dxf'), 'application/dxf'); app.toast('DXF de locação baixado: copie os blocos da biblioteca para a planta e importe de volta.', 7000); },
    importarDXFFund: () => document.getElementById('implFundDXF').click(),
    importarPlanFund: () => document.getElementById('implFundPlan').click(),
    exportarFund: () => exportarFundacoes(),
    exportarVolumes: () => exportarVolumes(),
  };

  function mediaFuros() {
    const fs = doc().furos;
    return fs.length ? [fs.reduce((s, f) => s + f.x, 0) / fs.length, fs.reduce((s, f) => s + f.y, 0) / fs.length] : [0, 0];
  }
  /** Nova fundação copiando o tipo e as cotas da última (para lançar várias iguais). */
  function novaFundacao(i, [x, y]) {
    const ult = i.fundacoes.at(-1);
    const base = ult ? { ...ult } : { tipo: 'estaca', d: 0.4, ref: 'projeto', nivel: 1, comp: 12, h: 0.6, B: 1.5, L: 1.5 };
    const usados = new Set(i.fundacoes.map((f) => f.nome));
    let k = i.fundacoes.length + 1, nome = `${base.tipo === 'sapata' ? 'S' : 'E'}${k}`;
    while (usados.has(nome)) nome = `${base.tipo === 'sapata' ? 'S' : 'E'}${++k}`;
    // sem sobrepor outra fundação no mesmo ponto (lançamento pela tabela)
    while (i.fundacoes.some((f) => Math.hypot(f.x - x, f.y - y) < 0.5)) x += 3;
    return { ...base, id: uid('fd'), nome, x: +x.toFixed(2), y: +y.toFixed(2) };
  }
  // (o contexto é sempre do projeto atual, nunca do rascunho dentro de um commit)
  const cotaMedia = (pts) => { const z = contexto(doc()).zNat; return Math.round((pts.reduce((s, [x, y]) => s + z(x, y), 0) / pts.length) * 100) / 100; };
  function definirPredio(pts) {
    const cota = cotaMedia(pts);
    commitImpl((i) => {
      i.predio = i.predio ? { ...i.predio, pontos: pts } : { nome: 'Prédio', pontos: pts, cotaTerreo: i.plataformas.find(() => true)?.cota ?? cota, andares: 8, peDireito: 3, altura: null, subsolos: 0, peDireitoSubsolo: 3 };
    });
  }
  function editarVertices(titulo, pts, aplicar) {
    const txt = prompt(`${titulo}: um vértice por linha, "x; y" (mínimo 3). Separe as linhas com Enter ao colar.`, verticesParaTexto(pts));
    if (txt === null) return;
    const novos = textoParaVertices(txt.includes('\n') ? txt : txt.replace(/\s*\|\s*/g, '\n'));
    if (novos.length < 3) { app.toast('São necessários pelo menos 3 vértices "x; y".'); return; }
    aplicar(novos);
  }

  async function importarTopografia(file) {
    try {
      const nome = file.name.toLowerCase();
      let pontos = [], aviso = '';
      if (nome.endsWith('.dxf')) {
        const r = pontosTopografiaDXF(await lerTexto(file));
        pontos = r.pontos;
        if (r.semCota) aviso = ` ${r.semCota} entidade(s) sem cota foram ignoradas.`;
      } else {
        const tabelas = nome.endsWith('.xlsx') ? (await lerXLSX(file)).map((a) => a.data) : [lerCSV(await lerTexto(file))];
        tabelas.forEach((t) => { const r = pontosTopografiaTabela(t); pontos.push(...r.pontos); if (r.ignoradas) aviso += ` ${r.ignoradas} linha(s) ignoradas.`; });
      }
      if (pontos.length < 3) { app.toast(`Não encontrei pontos com cota em ${file.name}. No DXF, use pontos cotados, curvas de nível com elevação ou polilinhas 3D; na planilha, colunas x, y e z.`, 9000); return; }
      const reduzidos = reduzirPontos(pontos, 20000);
      commitImpl((i) => { i.topografia = { pontos: reduzidos.map((p) => p.map((v) => +v.toFixed(3))), origem: file.name }; });
      app.toast(`Topografia: ${reduzidos.length.toLocaleString('pt-BR')} pontos de ${file.name}${reduzidos.length < pontos.length ? ` (reduzidos de ${pontos.length.toLocaleString('pt-BR')})` : ''}.${aviso}`, 8000);
    } catch (e) { app.toast('Erro ao ler a topografia: ' + e.message, 8000); }
  }

  async function importarFundacoesDXF(file) {
    try {
      const { fundacoes, ignorados, semNome } = lerFundacoesDXF(await lerTexto(file));
      if (!fundacoes.length) { app.toast('Nenhum bloco de fundação (ESTACA_…, SAPATA_…, TUBULAO_…) fora da biblioteca foi encontrado no DXF.', 8000); return; }
      const res = mesclarFundacoes(fundacoes);
      app.toast(`DXF: ${res.novas} fundação(ões) nova(s), ${res.atualizadas} atualizada(s)${semNome ? `, ${semNome} sem nome (numeradas)` : ''}${ignorados ? `; ${ignorados} bloco(s) da biblioteca ou de outro tipo ignorados` : ''}.`, 8000);
    } catch (e) { app.toast('Erro ao ler o DXF: ' + e.message, 8000); }
  }

  async function importarFundacoesPlanilha(file) {
    try {
      const nome = file.name.toLowerCase();
      const tabelas = nome.endsWith('.xlsx') ? (await lerXLSX(file)).map((a) => a.data) : [lerCSV(await lerTexto(file))];
      const lista = tabelas.flatMap(lerTabelaFundacoes);
      if (!lista.length) { app.toast('A planilha precisa das colunas nome, tipo, x e y (e as dimensões e cotas).', 8000); return; }
      const res = mesclarFundacoes(lista);
      app.toast(`Planilha: ${res.novas} fundação(ões) nova(s), ${res.atualizadas} atualizada(s).`);
    } catch (e) { app.toast('Erro ao ler a planilha: ' + e.message, 8000); }
  }

  /** Atualiza pelo nome e acrescenta as novas. */
  function mesclarFundacoes(lista) {
    let novas = 0, atualizadas = 0;
    commitImpl((i) => {
      lista.forEach((f) => {
        const ex = i.fundacoes.find((q) => q.nome === f.nome);
        if (ex) { Object.assign(ex, f, { id: ex.id }); atualizadas++; } else { i.fundacoes.push({ ...f, id: uid('fd') }); novas++; }
      });
    });
    return { novas, atualizadas };
  }

  function exportarFundacoes() {
    const d = doc(), ctx = contexto(d);
    const dados = ctx.impl.fundacoes.map((f) => {
      const c = ctx.cotasFundacao(f), pf = furoMaisProximo(f, d.furos);
      const r = pf ? camadasAtravessadas(pf.furo, c.topo, c.base) : null;
      return {
        nome: f.nome, tipo: f.tipo, x: f.x, y: f.y,
        dimensoes: f.tipo === 'sapata' ? { B: f.B, L: f.L ?? f.B, h: f.h, rot: f.rot } : { d: f.d, ...(f.tipo === 'tubulao' ? { db: f.db } : {}) },
        cotaTopo: +c.topo.toFixed(3), cotaBase: +c.base.toFixed(3), terrenoNatural: +ctx.zNat(f.x, f.y).toFixed(3), terrenoProjeto: +ctx.zProj(f.x, f.y).toFixed(3),
        furo: pf ? { nome: pf.furo.nome, distancia: +pf.dist.toFixed(2), cota: pf.furo.cota, na: pf.furo.na || null } : null,
        camadas: r ? r.camadas.map((q) => ({ codigo: q.codigo, origem: q.origem, descricao: q.desc, cotaTopo: +q.cTopo.toFixed(3), cotaBase: +q.cBase.toFixed(3), nsptMedio: q.nMedio === null ? null : +q.nMedio.toFixed(1) })) : [],
        nsptBase: r?.nBase ?? null, alemDoFuro: r?.alemDoFuro ?? null,
      };
    });
    baixar(JSON.stringify({ projeto: d.projeto.nome, gerado: new Date().toISOString(), fundacoes: dados }, null, 2), nomeArquivo(`fundacoes_${d.projeto.nome}`, 'json'), 'application/json');
  }

  function exportarVolumes() {
    const v = contexto(doc()).volumes();
    const l = [['item', 'volume_m3'], ['corte', v.corte.toFixed(1)], ['aterro', v.aterro.toFixed(1)], ['escavacao_subsolo', v.subsolo.toFixed(1)], ['saldo', v.saldo.toFixed(1)],
      ...v.porCamada.map((c) => [`corte_${c.codigo}`, c.volume.toFixed(1)])];
    baixar(l.map((r) => r.join(';')).join('\n'), nomeArquivo(`volumes_${doc().projeto.nome}`, 'csv'), 'text/csv');
  }

  // ── eventos (delegação dentro da aba) ──
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ia]');
    if (!b || b.tagName === 'INPUT') return;
    acoes[b.dataset.ia]?.(b.dataset.id);
  });
  raiz.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'implTopoFile' && t.files[0]) { const f = t.files[0]; t.value = ''; importarTopografia(f); return; }
    if (t.id === 'implFundDXF' && t.files[0]) { const f = t.files[0]; t.value = ''; importarFundacoesDXF(f); return; }
    if (t.id === 'implFundPlan' && t.files[0]) { const f = t.files[0]; t.value = ''; importarFundacoesPlanilha(f); return; }
    if (t.dataset.ia === 'mapaCA') { app.ui.planta.mapaCA = t.checked; return; }
    if (t.dataset.etapa) { commitImpl((i) => { i.etapas[t.dataset.etapa] = t.checked; }); return; }
    const pl = t.closest('[data-pl]'), fd = t.closest('[data-fd]');
    if (pl) {
      const k = t.dataset.k, v = k === 'nome' ? t.value.trim() : nr(t.value);
      if (k !== 'nome' && (v === null || ((k === 'taludeCorte' || k === 'taludeAterro') && v <= 0))) { app.toast('Valor inválido.'); render(); return; }
      commitImpl((i) => { i.plataformas.find((q) => q.id === pl.dataset.pl)[k] = v; });
    } else if (fd) {
      const k = t.dataset.k, texto = ['nome', 'tipo', 'ref'].includes(k);
      const v = texto ? t.value.trim() : nr(t.value);
      if (!texto && v === null && !['comp', 'cotaPonta', 'db', 'L'].includes(k)) { app.toast('Valor inválido.'); render(); return; }
      commitImpl((i) => {
        const f = i.fundacoes.find((q) => q.id === fd.dataset.fd);
        f[k] = v;
        if (k === 'comp' && v !== null) f.cotaPonta = null;
        if (k === 'cotaPonta' && v !== null) f.comp = null;
      });
    } else if (t.dataset.pr) {
      const k = t.dataset.pr, v = nr(t.value);
      if (v === null && k !== 'altura') { app.toast('Valor inválido.'); render(); return; }
      commitImpl((i) => { i.predio[k] = v; });
    }
  });

  return {
    render,
    /** Polígono desenhado na planta: novo platô, contorno de platô existente ou prédio. */
    poligonoPronto(alvo, id, pts) {
      if (alvo === 'predio') { definirPredio(pts); return; }
      const cota = cotaMedia(pts);
      commitImpl((i) => {
        const ex = id && i.plataformas.find((q) => q.id === id);
        if (ex) { ex.pontos = pts; return; }
        i.plataformas.push({ id: uid('pl'), nome: `Platô ${i.plataformas.length + 1}`, pontos: pts, cota, taludeCorte: 1, taludeAterro: 1.5 });
      });
    },
    fundacaoNaPlanta(x, y) { let nome; commitImpl((i) => { const f = novaFundacao(i, [x, y]); nome = f.nome; i.fundacoes.push(f); }); return nome; },
  };
}

/** Linhas de uma planilha de fundações (com cabeçalho). */
export function lerTabelaFundacoes(linhas) {
  if (!linhas.length) return [];
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const cab = linhas[0].map(norm);
  const ALIAS = { nome: ['nome', 'pilar', 'elemento', 'id'], tipo: ['tipo'], x: ['x', 'e', 'este'], y: ['y', 'n', 'norte'], d: ['d', 'diametro', 'diametro_m', 'fuste'], db: ['db', 'base', 'diametro_base'], B: ['b', 'largura'], L: ['l', 'comprimento_sapata'], h: ['h', 'altura'], rot: ['rot', 'rotacao', 'angulo'], ref: ['ref', 'referencia'], nivel: ['nivel', 'cota', 'profundidade', 'cota_topo', 'cota_arrasamento', 'cota_assentamento'], comp: ['comp', 'comprimento'], cotaPonta: ['cota_ponta', 'ponta'] };
  // B e L em maiúsculas viram "b" e "l"; "l" também pode ser comprimento da sapata
  const idx = Object.fromEntries(Object.entries(ALIAS).map(([k, al]) => [k, cab.findIndex((c) => al.includes(c))]));
  if (idx.nome < 0 || idx.x < 0 || idx.y < 0) return [];
  const nr = (v) => { const t = String(v ?? '').trim().replace(',', '.'); return t === '' || !Number.isFinite(+t) ? null : +t; };
  const tipoDe = (s) => { const t = norm(s); return t.startsWith('sap') ? 'sapata' : t.startsWith('tub') ? 'tubulao' : 'estaca'; };
  const refDe = (s) => { const t = norm(s); return t.startsWith('abs') ? 'absoluta' : t.startsWith('nat') ? 'natural' : 'projeto'; };
  return linhas.slice(1).filter((l) => String(l[idx.nome] ?? '').trim() && nr(l[idx.x]) !== null && nr(l[idx.y]) !== null).map((l) => {
    const g = (k) => (idx[k] >= 0 ? l[idx[k]] : '');
    const f = { nome: String(g('nome')).trim(), tipo: tipoDe(g('tipo')), x: nr(g('x')), y: nr(g('y')), ref: refDe(g('ref')) };
    [['d'], ['db'], ['B'], ['L'], ['h'], ['rot'], ['nivel'], ['comp'], ['cotaPonta']].forEach(([k]) => { const v = nr(g(k)); if (v !== null) f[k] = v; });
    if (f.d && f.d > 5) f.d /= 100; // diâmetro em cm
    if (f.db && f.db > 8) f.db /= 100;
    return f;
  });
}
