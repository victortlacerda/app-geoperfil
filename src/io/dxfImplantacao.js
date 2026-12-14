// Ida e volta pelo CAD para as fundações.
// gerarDXFLocacao: planta em coordenadas reais (m) com furos, cortes, platôs, prédio,
// fundações já lançadas e uma biblioteca de blocos padrão (estacas, sapatas e
// tubulões de vários tamanhos) com atributos. O usuário copia os blocos da
// biblioteca para a planta, preenche os atributos e reimporta.
// lerFundacoesDXF: lê de volta as inserções desses blocos (posição, rotação, atributos).
import {
  DxfWriter, point3d, Units, TextHorizontalAlignment, TextVerticalAlignment,
} from '@tarikjabiri/dxf';
import { seqendUnico } from './dxf.js';
import { insercoesDXF, polilinhasDXF } from './lerDXF.js';
import { implantacaoPadrao } from '../geo/implantacao.js';

export const ESTACAS_CM = [25, 30, 35, 40, 50, 60, 70, 80, 100];
export const SAPATAS_CM = [[100, 100], [150, 150], [200, 200], [250, 250], [300, 300], [150, 200], [200, 300], [250, 400]];
export const TUBULOES_CM = [[80, 160], [100, 200], [120, 250], [140, 300]];
const MOLDURA = 'BIBLIOTECA-MOLDURA';

/** Nome do bloco → tipo e dimensões (m). null se não for um bloco da biblioteca. */
export function blocoParaFundacao(nome) {
  const s = String(nome).toUpperCase();
  let m = /^ESTACA_D(\d+)$/.exec(s);
  if (m) return { tipo: 'estaca', d: +m[1] / 100 };
  m = /^SAPATA_(\d+)X(\d+)$/.exec(s);
  if (m) return { tipo: 'sapata', B: +m[1] / 100, L: +m[2] / 100 };
  m = /^TUBULAO_D(\d+)_B(\d+)$/.exec(s);
  if (m) return { tipo: 'tubulao', d: +m[1] / 100, db: +m[2] / 100 };
  return null;
}

/** Bloco da biblioteca para uma fundação (o tamanho mais próximo). */
export function fundacaoParaBloco(f) {
  const cm = (v) => Math.round(v * 100);
  if (f.tipo === 'sapata') return `SAPATA_${cm(f.B)}X${cm(f.L ?? f.B)}`;
  if (f.tipo === 'tubulao') return `TUBULAO_D${cm(f.d)}_B${cm(f.db ?? f.d * 2)}`;
  return `ESTACA_D${cm(f.d)}`;
}

const REF_TXT = { absoluta: 'ABSOLUTA', natural: 'NATURAL', projeto: 'PROJETO' };
const fmt = (v) => (v === null || v === undefined ? '' : String(+(+v).toFixed(3)));

/** Atributos de cada bloco: NOME (visível) e os dados de cota (invisíveis). */
function atributosPadrao(tipo) {
  const base = [['NOME', ''], ['REF', 'PROJETO'], ['NIVEL', '1']];
  return tipo === 'sapata' ? [...base, ['H', '0.6']] : [...base, ['COMP', '12'], ['COTA_PONTA', '']];
}

/** Desenho do bloco em torno da origem (m). */
function desenharBloco(blk, tipo, dim, camada) {
  const o = { layerName: camada };
  if (tipo === 'estaca') {
    const r = dim.d / 2;
    blk.addCircle(point3d(0, 0), r, o);
    blk.addLine(point3d(-r * 1.4, 0), point3d(r * 1.4, 0), o);
    blk.addLine(point3d(0, -r * 1.4), point3d(0, r * 1.4), o);
    return r;
  }
  if (tipo === 'tubulao') {
    blk.addCircle(point3d(0, 0), dim.d / 2, o);
    blk.addCircle(point3d(0, 0), dim.db / 2, { ...o, lineType: 'TRACEJADA' });
    blk.addLine(point3d(-dim.db * 0.6, 0), point3d(dim.db * 0.6, 0), o);
    blk.addLine(point3d(0, -dim.db * 0.6), point3d(0, dim.db * 0.6), o);
    return dim.db / 2;
  }
  const b = dim.B / 2, l = dim.L / 2;
  blk.addLWPolyline([[-b, -l], [b, -l], [b, l], [-b, l]].map(([x, y]) => ({ point: { x, y } })), { ...o, flags: 1 });
  blk.addLine(point3d(-b, -l), point3d(b, l), o);
  blk.addLine(point3d(-b, l), point3d(b, -l), o);
  return Math.max(b, l);
}

/**
 * Atributos invisíveis (só o NOME aparece): o DXF guarda a visibilidade no
 * código 70 de ATTDEF/ATTRIB; a biblioteca grava sempre 0.
 */
export function atributosInvisiveis(txt, visiveis = ['NOME']) {
  const ls = txt.split('\n');
  let dentro = false, tag = null;
  for (let i = 0; i + 1 < ls.length; i += 2) {
    const c = ls[i].trim(), v = ls[i + 1].trim();
    if (c === '0') { dentro = v === 'ATTDEF' || v === 'ATTRIB'; tag = null; continue; }
    if (!dentro) continue;
    if (c === '2') tag = v.toUpperCase();
    else if (c === '70' && tag && !visiveis.includes(tag)) ls[i + 1] = ls[i + 1].replace(/0\s*$/, '1');
  }
  return ls.join('\n');
}

/**
 * DXF de locação (m, coordenadas reais) com a biblioteca de blocos.
 * @returns texto DXF
 */
export function gerarDXFLocacao(projeto) {
  const impl = implantacaoPadrao(projeto.implantacao || {});
  const w = new DxfWriter();
  w.setUnits(Units.Meters);
  const st = w.tables.addStyle('ROMANS'); st.fontFileName = 'romans.shx';
  w.addLType('TRACEJADA', '__ __ __', [0.3, -0.15]);
  [['FUROS', 5], ['CORTES', 1], ['PLATAFORMAS', 30], ['PREDIO', 8], ['FUNDACOES', 7], ['BIBLIOTECA', 3], [MOLDURA, 3], ['TEXTOS', 7]]
    .forEach(([n, c]) => w.addLayer(n, c, 'CONTINUOUS'));
  const txt = (x, y, h, t, camada, al = 'l') => {
    const o = { layerName: camada, horizontalAlignment: al === 'c' ? TextHorizontalAlignment.Center : TextHorizontalAlignment.Left, verticalAlignment: TextVerticalAlignment.BaseLine, secondAlignmentPoint: point3d(x, y) };
    w.addText(point3d(x, y), h, t, o).textStyle = 'ROMANS';
  };
  const pts = [
    ...projeto.furos.map((f) => [f.x, f.y]),
    ...projeto.cortes.flatMap((c) => [c.p1, c.p2]),
    ...impl.plataformas.flatMap((p) => p.pontos), ...(impl.predio?.pontos || []), ...impl.fundacoes.map((f) => [f.x, f.y]),
  ];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = pts.length ? Math.min(...xs) : 0, x1 = pts.length ? Math.max(...xs) : 50, y0 = pts.length ? Math.min(...ys) : 0, y1 = pts.length ? Math.max(...ys) : 50;
  const ext = Math.max(x1 - x0, y1 - y0, 20), h = Math.max(0.25, ext / 250);

  // furos, cortes, platôs, prédio
  projeto.furos.forEach((f) => {
    w.addCircle(point3d(f.x, f.y), h * 1.2, { layerName: 'FUROS' });
    txt(f.x + h * 1.6, f.y + h * 0.4, h * 1.2, f.nome, 'FUROS');
    if (Number.isFinite(f.cota)) txt(f.x + h * 1.6, f.y - h * 1.4, h * 0.9, `${(+f.cota).toFixed(2)}`, 'FUROS');
  });
  projeto.cortes.forEach((c) => {
    w.addLine(point3d(...c.p1), point3d(...c.p2), { layerName: 'CORTES', lineType: 'TRACEJADA' });
    const [a, b] = String(c.nome).split('–');
    txt(c.p1[0], c.p1[1] + h, h * 1.4, a || c.nome, 'CORTES', 'c');
    if (b) txt(c.p2[0], c.p2[1] + h, h * 1.4, b, 'CORTES', 'c');
  });
  impl.plataformas.forEach((p) => {
    w.addLWPolyline(p.pontos.map(([x, y]) => ({ point: { x, y } })), { layerName: 'PLATAFORMAS', flags: 1 });
    const cx = p.pontos.reduce((s, q) => s + q[0], 0) / p.pontos.length, cy = p.pontos.reduce((s, q) => s + q[1], 0) / p.pontos.length;
    txt(cx, cy, h * 1.2, `${p.nome} – cota ${p.cota.toFixed(2)}`, 'PLATAFORMAS', 'c');
  });
  if (impl.predio) {
    w.addLWPolyline(impl.predio.pontos.map(([x, y]) => ({ point: { x, y } })), { layerName: 'PREDIO', flags: 1 });
  }

  // biblioteca: um bloco por tamanho, com atributos
  const defs = [
    ...ESTACAS_CM.map((d) => ({ nome: `ESTACA_D${d}`, tipo: 'estaca', dim: { d: d / 100 } })),
    ...SAPATAS_CM.map(([b, l]) => ({ nome: `SAPATA_${b}X${l}`, tipo: 'sapata', dim: { B: b / 100, L: l / 100 } })),
    ...TUBULOES_CM.map(([d, db]) => ({ nome: `TUBULAO_D${d}_B${db}`, tipo: 'tubulao', dim: { d: d / 100, db: db / 100 } })),
  ];
  const usados = new Set(impl.fundacoes.map(fundacaoParaBloco));
  usados.forEach((nome) => { if (!defs.some((d) => d.nome === nome)) { const b = blocoParaFundacao(nome); defs.push({ nome, tipo: b.tipo, dim: b }); } });
  const raioDe = {};
  defs.forEach((d) => {
    const blk = w.addBlock(d.nome);
    const r = desenharBloco(blk, d.tipo, d.dim, '0');
    raioDe[d.nome] = r;
    atributosPadrao(d.tipo).forEach(([tag, val], k) => {
      const y = k === 0 ? r + 0.1 : -r - 0.25 - (k - 1) * 0.3;
      const a = blk.addAttdef(point3d(r + 0.1, y), k === 0 ? 0.3 : 0.2, tag, val, { layerName: '0' });
      a.textStyle = 'ROMANS';
    });
  });
  const inserir = (nome, x, y, rot, camada, valores) => {
    const ins = w.addInsert(nome, point3d(x, y), { layerName: camada, rotationAngle: rot || 0 });
    const r = raioDe[nome];
    atributosPadrao(blocoParaFundacao(nome).tipo).forEach(([tag, padrao], k) => {
      const dy = k === 0 ? r + 0.1 : -r - 0.25 - (k - 1) * 0.3;
      const ang = ((rot || 0) * Math.PI) / 180, px = r + 0.1;
      const a = w.addAttrib(point3d(x + px * Math.cos(ang) - dy * Math.sin(ang), y + px * Math.sin(ang) + dy * Math.cos(ang)), k === 0 ? 0.3 : 0.2, tag, valores[tag] ?? padrao, ins, { layerName: camada, rotation: rot || 0 });
      a.textStyle = 'ROMANS';
    });
  };

  // fundações já lançadas, no lugar
  impl.fundacoes.forEach((f) => inserir(fundacaoParaBloco(f), f.x, f.y, f.rot, 'FUNDACOES', {
    NOME: f.nome, REF: REF_TXT[f.ref], NIVEL: fmt(f.nivel), H: fmt(f.h), COMP: fmt(f.comp), COTA_PONTA: fmt(f.cotaPonta),
  }));

  // biblioteca à direita da planta, dentro de uma moldura (o que estiver dentro dela não é lido de volta)
  const bx0 = x1 + ext * 0.15 + 10, by1 = y1;
  const col = 3, dx = 6, dy = 6;
  defs.forEach((d, k) => {
    const cx = bx0 + 3 + (k % col) * dx, cy = by1 - 6 - Math.floor(k / col) * dy;
    inserir(d.nome, cx, cy, 0, 'BIBLIOTECA', { NOME: '' });
    txt(cx - 1.5, cy - 2.4, 0.3, d.nome, 'BIBLIOTECA');
  });
  const filas = Math.ceil(defs.length / col), bx1 = bx0 + col * dx + 1, by0 = by1 - 4 - filas * dy;
  w.addLWPolyline([[bx0, by0], [bx1, by0], [bx1, by1 + 3], [bx0, by1 + 3]].map(([x, y]) => ({ point: { x, y } })), { layerName: MOLDURA, flags: 1 });
  txt(bx0 + 0.5, by1 + 1.2, 0.6, 'BIBLIOTECA DE FUNDAÇÕES (copie para a planta)', 'TEXTOS');
  const notas = [
    'Copie os blocos para o lugar de cada fundação e preencha os atributos:',
    'NOME; REF = ABSOLUTA, NATURAL ou PROJETO; NIVEL = cota (ABSOLUTA) ou profundidade em m (NATURAL/PROJETO);',
    'estacas e tubulões: COMP (m) ou COTA_PONTA; sapatas: H = altura (m) e NIVEL = assentamento.',
    'Gire sapatas com o comando de rotação. Salve como DXF e importe no GeoPerfil (Implantação > Importar DXF).',
  ];
  notas.forEach((t, k) => txt(bx0, by0 - 1 - k * 0.6, 0.35, t, 'TEXTOS'));
  return atributosInvisiveis(seqendUnico(w.stringify()));
}

/**
 * Lê as fundações de um DXF: inserções dos blocos da biblioteca fora da moldura.
 * @returns { fundacoes, ignorados } — ignorados = blocos desconhecidos ou na biblioteca
 */
export function lerFundacoesDXF(txt) {
  const molduras = polilinhasDXF(txt).filter((p) => p.camada.toUpperCase() === MOLDURA && p.pontos.length >= 3);
  const naBiblioteca = (x, y) => molduras.some((m) => {
    const xs = m.pontos.map((p) => p[0]), ys = m.pontos.map((p) => p[1]);
    return x >= Math.min(...xs) && x <= Math.max(...xs) && y >= Math.min(...ys) && y <= Math.max(...ys);
  });
  const fundacoes = [];
  let ignorados = 0, semNome = 0;
  const num = (v, padrao = null) => { const t = String(v ?? '').trim().replace(',', '.'); return t === '' || !Number.isFinite(+t) ? padrao : +t; };
  insercoesDXF(txt).forEach((ins) => {
    const b = blocoParaFundacao(ins.bloco);
    if (!b || naBiblioteca(ins.x, ins.y)) { ignorados++; return; }
    const a = ins.atributos, ref = { ABSOLUTA: 'absoluta', NATURAL: 'natural', PROJETO: 'projeto' }[String(a.REF || '').trim().toUpperCase()] || 'projeto';
    let nome = String(a.NOME || '').trim();
    if (!nome) { semNome++; nome = `F${fundacoes.length + 1}`; }
    const esc = Math.abs(ins.sx || 1);
    fundacoes.push({
      nome, tipo: b.tipo, x: ins.x, y: ins.y, rot: ins.rot || 0,
      ...(b.tipo === 'sapata' ? { B: b.B * esc, L: b.L * Math.abs(ins.sy || 1), h: num(a.H, 0.6) } : { d: b.d * esc, ...(b.db ? { db: b.db * esc } : {}), comp: num(a.COMP, null), cotaPonta: num(a.COTA_PONTA, null) }),
      ref, nivel: num(a.NIVEL, 1),
    });
  });
  return { fundacoes, ignorados, semNome };
}
