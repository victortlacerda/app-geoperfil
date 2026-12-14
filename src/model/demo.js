// Projeto de demonstração aberto na primeira visita (e pelo botão Exemplo):
// 10 furos numa encosta de gnaisse, dois deles mistos (SPT + rotativa), com
// matacões. Dados inventados; os mesmos da planilha geoperfil_investigacao_teste.xlsx.
// O projeto é montado pelo importador, como se a planilha tivesse sido importada.
import { novoProjeto } from './projeto.js';
import { aplicarImportacao } from '../io/csv.js';

const DESC = {
  'ARGS/ATR': 'Aterro de argila siltosa, marrom, com entulho',
  'ARGA/COL': 'Argila arenosa porosa, vermelha, colúvio',
  'SAG/RES': 'Silte argiloso, vermelho-amarelado, solo residual maduro',
  'SAR/RES': 'Silte arenoso micáceo, variegado, solo residual jovem (saprolito de gnaisse)',
  'ARS/RES': 'Areia siltosa micácea, cinza, saprolito',
  'ROC/PED': 'Matacão de gnaisse',
  'ROC/RAL': 'Gnaisse muito alterado, muito fraturado',
  'ROC/RFR': 'Gnaisse pouco alterado, fraturado',
  'ROC/RSA': 'Gnaisse são, pouco fraturado',
};

// nome: [x, y, cota, NA, prof. total, parada, camadas [de, até, 'primária/secundária'], N-SPT por metro, { metro: [REC, RQD] }]
const FUROS = {
  'SP-01': [610010, 7795030, 886.4, 2.6, 12.45, 'imp_percussao',
    [[0, 1.5, 'ARGS/ATR'], [1.5, 4, 'ARGA/COL'], [4, 8, 'SAG/RES'], [8, 12.45, 'SAR/RES']],
    [3, 2, 4, 5, 7, 9, 10, 12, 15, 19, 26, 38, '30/10']],
  'SP-02': [610070, 7795025, 887.9, 3.1, 13.3, 'imp_percussao',
    [[0, 1, 'ARGS/ATR'], [1, 4.5, 'ARGA/COL'], [4.5, 9, 'SAG/RES'], [9, 13.3, 'SAR/RES']],
    [4, 3, 4, 5, 6, 8, 9, 11, 13, 17, 22, 29, 41, '30/8']],
  'SP-03': [610130, 7795035, 889.6, 3.8, 11.2, 'imp_percussao',
    [[0, 3, 'ARGA/COL'], [3, 4, 'ROC/PED'], [4, 5, 'ARGA/COL'], [5, 8, 'SAG/RES'], [8, 11.2, 'SAR/RES']],
    [4, 5, 6, '30/6', 7, 9, 11, 14, 18, 27, 40, '30/5']],
  'SP-04': [610020, 7795100, 891.8, 4.2, 14.15, 'imp_percussao',
    [[0, 3.5, 'ARGA/COL'], [3.5, 9, 'SAG/RES'], [9, 14.15, 'SAR/RES']],
    [3, 4, 4, 6, 7, 8, 10, 11, 13, 16, 20, 25, 33, 45, '30/12']],
  'SM-02': [610075, 7795095, 893.6, 4.9, 20, 'projeto',
    [[0, 2, 'ARGA/COL'], [2, 3, 'ROC/PED'], [3, 4, 'ARGA/COL'], [4, 9, 'SAG/RES'], [9, 14, 'SAR/RES'], [14, 16, 'ROC/RAL'], [16, 18, 'ROC/RFR'], [18, 20, 'ROC/RSA']],
    [4, 5, '30/4', 6, 7, 8, 10, 12, 14, 17, 21, 26, 34, 47],
    { 15: [35, 0], 16: [48, 12], 17: [72, 38], 18: [81, 55], 19: [96, 82], 20: [100, 91] }],
  'SP-05': [610135, 7795105, 895, 5.6, 12.4, 'imp_percussao',
    [[0, 4, 'ARGA/COL'], [4, 7.5, 'SAG/RES'], [7.5, 12.4, 'SAR/RES']],
    [3, 4, 5, 5, 7, 9, 11, 15, 19, 25, 36, 44, '30/7']],
  'SP-06': [610010, 7795165, 897.3, 6.3, 15.25, 'imp_percussao',
    [[0, 2.5, 'ARGA/COL'], [2.5, 6, 'SAG/RES'], [6, 7, 'ROC/PED'], [7, 10, 'SAG/RES'], [10, 15.25, 'SAR/RES']],
    [4, 5, 6, 7, 9, 10, '30/3', 11, 12, 14, 17, 21, 26, 32, 42, '30/15']],
  'SM-01': [610080, 7795175, 901.2, 7.8, 22, 'projeto',
    [[0, 2, 'ARGA/COL'], [2, 8, 'SAG/RES'], [8, 13, 'SAR/RES'], [13, 15, 'ARS/RES'], [15, 17, 'ROC/RAL'], [17, 19, 'ROC/RFR'], [19, 22, 'ROC/RSA']],
    [5, 6, 7, 8, 9, 10, 11, 13, 15, 18, 22, 27, 33, 40, '30/9'],
    { 16: [30, 0], 17: [45, 10], 18: [66, 30], 19: [78, 47], 20: [94, 79], 21: [98, 88], 22: [100, 93] }],
  'SP-07': [610140, 7795170, 903.5, null, 10.25, 'imp_percussao',
    [[0, 2, 'ARGA/COL'], [2, 3, 'ROC/PED'], [3, 6, 'SAG/RES'], [6, 10.25, 'SAR/RES']],
    [6, 7, '30/2', 9, 12, 15, 19, 25, 34, 45, '30/6']],
  'SP-08': [610050, 7795235, 904.8, null, 11.35, 'imp_percussao',
    [[0, 1.5, 'ARGA/COL'], [1.5, 6, 'SAG/RES'], [6, 11.35, 'SAR/RES']],
    [5, 6, 8, 9, 11, 13, 16, 20, 26, 34, 44, '30/9']],
};

/** Registros no formato do importador (uma linha por informação). */
export function registrosDemo() {
  const reg = [];
  Object.entries(FUROS).forEach(([furo, [x, y, cota, na, prof, parada, camadas, spt, rot = {}]]) => {
    reg.push({ furo, x: String(x), y: String(y), cota: String(cota), ...(na ? { na: String(na) } : {}), profTotal: String(prof), parada });
    camadas.forEach(([de, ate, k]) => { const [primario, secundario] = k.split('/'); reg.push({ furo, de: String(de), ate: String(ate), primario, secundario, desc: DESC[k] }); });
    spt.forEach((n, i) => reg.push({ furo, prof: String(i + 1), nspt: String(n) }));
    Object.entries(rot).forEach(([m, [rec, rqd]]) => reg.push({ furo, prof: m, rec: String(rec), rqd: String(rqd) }));
  });
  return reg;
}

export function projetoDemo() {
  const p = novoProjeto('Residencial Encosta – Torre A (exemplo)');
  p.projeto.fusoUTM = '23S';
  aplicarImportacao(p, registrosDemo());
  p.projeto.crs = 'utm';
  // ids fixos: os contatos ajustados à mão nos cortes são guardados pelos ids dos furos
  p.furos.forEach((f) => { f.id = `f_demo_${f.nome.toLowerCase().replace(/[^a-z0-9]/g, '')}`; });
  p.projeto.estilo = { ...(p.projeto.estilo || {}), cor: 'horizonte' };
  // NA de projeto e piso do subsolo como linha de referência (perfil, PDF, DXF e 3D)
  p.projeto.naProjeto = 888.0;
  p.projeto.referencias = [{ nome: 'Piso do subsolo', cota: 890.0 }];
  // carimbo da prancha preenchido como numa entrega
  p.projeto.prancha = {
    formato: 'A1', exagero: 1, cortes: null,
    titulo: 'PERFIS GEOLÓGICO-GEOTÉCNICOS', cliente: 'Construtora Horizonte (fictícia)', obra: 'Residencial Encosta – Torre A',
    local: 'Belo Horizonte – MG', responsavel: 'Responsável técnico (exemplo)', registro: 'CREA-MG 000000/D', codigo: 'GEO-PE-001', folha: '01/01',
    revisoes: [
      { rev: '00', data: '20/11/2026', descricao: 'Emissão inicial', por: 'GeoPerfil' },
      { rev: '01', data: '14/12/2026', descricao: 'Inclusão da implantação (platôs, torre e fundações)', por: 'GeoPerfil' },
    ],
  };
  // implantação: levantamento topográfico da encosta, três platôs em degraus
  // (estacionamento, edifício e lazer), torre de 12 pavimentos com 1 subsolo,
  // estacas e tubulões sob a torre, sapatas na guarita e no abrigo de gás e
  // tubulões sob o reservatório
  p.implantacao = implantacaoDemo();
  p.cortes = [
    // A–A' tem dois contatos ajustados à mão: o aterro de SP-01 acunha mais cedo e o
    // topo do solo residual entre SP-01 e SP-04 desce 0,80 m no meio do vão
    { id: 'c_demo_a', nome: "A–A'", p1: [610000, 7795030], p2: [610150, 7795240], lado: 1, faixa: 25, incluir: 'ambos', modo: 'suave',
      ajustes: { 'f_demo_sp01>f_demo_sp04|A|0|ARGS|ATR': 0.3, 'f_demo_sp01>f_demo_sp04|V|1:ARGA|COL|2:SAG|RES': 0.8 } },
    { id: 'c_demo_b', nome: "B–B'", p1: [610000, 7795100], p2: [610150, 7795100], lado: 1, faixa: 15, incluir: 'ambos', modo: 'suave' },
    // C–C' fica no modo interpolado (contatos em linha reta), para comparar com os outros
    { id: 'c_demo_c', nome: "C–C'", p1: [610075, 7795000], p2: [610075, 7795255], lado: 1, faixa: 26, incluir: 'ambos', modo: 'interpolado' },
  ];
  return p;
}

// ── implantação do exemplo ──

const TOPO = { x0: 609975, x1: 610180, y0: 7794985, y1: 7795260, passo: 5 };

/**
 * Terreno natural do exemplo (dados inventados): plano ajustado às bocas dos
 * furos, corrigido para passar exatamente por elas, com um talvegue raso na
 * borda leste. Função z(x, y) em metros.
 */
export function terrenoDemo() {
  const bocas = Object.values(FUROS).map(([x, y, z]) => [x, y, z]);
  // plano z = a + b·(x − xm) + c·(y − ym) por mínimos quadrados
  const N = bocas.length, xm = bocas.reduce((s, b) => s + b[0], 0) / N, ym = bocas.reduce((s, b) => s + b[1], 0) / N;
  let sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0;
  bocas.forEach(([x, y, z]) => { const u = x - xm, v = y - ym; sxx += u * u; syy += v * v; sxy += u * v; sxz += u * z; syz += v * z; sz += z; });
  const det = sxx * syy - sxy * sxy, b = (sxz * syy - syz * sxy) / det, c = (syz * sxx - sxz * sxy) / det, a = sz / N;
  // forma geral: plano, talvegue raso a leste e ondulação suave
  const base = (x, y) => a + b * (x - xm) + c * (y - ym)
    - 2.4 * Math.exp(-(((x - 610168) / 16) ** 2))
    + 0.45 * Math.sin((x - TOPO.x0) / 23) * Math.cos((y - TOPO.y0) / 31);
  // correção suave (RBF gaussiana) para passar exatamente pelas bocas
  const L2 = 70 ** 2, g = (dx, dy) => Math.exp(-(dx * dx + dy * dy) / L2);
  const A = bocas.map(([xi, yi]) => bocas.map(([xj, yj]) => g(xi - xj, yi - yj)));
  const r = bocas.map(([x, y, z]) => z - base(x, y));
  const w = resolver(A, r);
  return (x, y) => bocas.reduce((s, [bx, by], k) => s + w[k] * g(x - bx, y - by), base(x, y));
}

/** Sistema linear pequeno (eliminação de Gauss com pivô). */
function resolver(A, b) {
  const n = b.length, M = A.map((l, i) => [...l, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    for (let k = i + 1; k < n; k++) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
  return x;
}

/** Pontos cotados do levantamento do exemplo: malha de 5 m, [[x, y, z]]. */
export function topografiaDemo() {
  const z = terrenoDemo(), pts = [];
  for (let y = TOPO.y0; y <= TOPO.y1 + 1e-9; y += TOPO.passo) {
    for (let x = TOPO.x0; x <= TOPO.x1 + 1e-9; x += TOPO.passo) pts.push([x, y, +z(x, y).toFixed(2)]);
  }
  return pts;
}

/** Implantação do exemplo. */
export function implantacaoDemo() {
  const fundacoes = [];
  // torre: um pilar a cada ~8,3 × 8,0 m (42 pilares). Estacas hélice contínua Ø 50 cm na periferia
  // (12 m) e Ø 60 cm no miolo (14 m), topo 0,80 m abaixo do piso do subsolo; os dois pilares do
  // núcleo (elevadores e escada) vão em tubulão, com a ponta numa cota fixa
  const xs = [610050, 610058.33, 610066.67, 610075, 610083.33, 610091.67, 610100];
  const ys = [7795080, 7795088, 7795096, 7795104, 7795112, 7795120];
  let ne = 0, nn = 0;
  ys.forEach((y, j) => xs.forEach((x, i) => {
    const borda = i === 0 || j === 0 || i === xs.length - 1 || j === ys.length - 1;
    if (j === 2 && (i === 3 || i === 4)) {
      nn += 1;
      fundacoes.push({ id: `fd_tn${nn}`, nome: `TN${nn}`, tipo: 'tubulao', x, y, d: 1.0, db: 2.2, ref: 'projeto', nivel: 0.8, cotaPonta: 880.5 });
      return;
    }
    ne += 1;
    fundacoes.push({ id: `fd_e${ne}`, nome: `E${ne}`, tipo: 'estaca', x, y, d: borda ? 0.5 : 0.6, ref: 'projeto', nivel: 0.8, comp: borda ? 12 : 14 });
  }));
  // guarita no estacionamento: 4 sapatas 1,5 × 1,5 m com base a 1,5 m do platô
  [[610028, 7795024], [610040, 7795024], [610028, 7795034], [610040, 7795034]].forEach(([x, y], k) => {
    fundacoes.push({ id: `fd_s${k + 1}`, nome: `S${k + 1}`, tipo: 'sapata', x, y, B: 1.5, L: 1.5, h: 0.5, rot: 0, ref: 'projeto', nivel: 1.5 });
  });
  // abrigo de gás fora dos platôs, girado com a divisa: sapatas com base a 1,0 m do terreno natural
  [[610146, 7795062], [610150, 7795064]].forEach(([x, y], k) => {
    fundacoes.push({ id: `fd_sg${k + 1}`, nome: `SG${k + 1}`, tipo: 'sapata', x, y, B: 1.0, L: 1.2, h: 0.4, rot: 25, ref: 'natural', nivel: 1.0 });
  });
  // reservatório no platô de lazer: 2 tubulões Ø 1,0 m com base alargada de 2,0 m, topo e ponta em cota absoluta
  [[610100, 7795195], [610112, 7795195]].forEach(([x, y], k) => {
    fundacoes.push({ id: `fd_t${k + 1}`, nome: `T${k + 1}`, tipo: 'tubulao', x, y, d: 1, db: 2, ref: 'absoluta', nivel: 901.5, cotaPonta: 894.5 });
  });
  return {
    topografia: { pontos: topografiaDemo(), origem: 'levantamento-topografico.dxf (exemplo)' },
    plataformas: [
      { id: 'pl_est', nome: 'Estacionamento', pontos: [[610020, 7795016], [610125, 7795016], [610125, 7795048], [610020, 7795048]], cota: 887.5, taludeCorte: 1, taludeAterro: 1.5 },
      { id: 'pl_demo', nome: 'Platô do edifício', pontos: [[610030, 7795062], [610120, 7795062], [610120, 7795138], [610030, 7795138]], cota: 893, taludeCorte: 1, taludeAterro: 1.5 },
      { id: 'pl_lazer', nome: 'Lazer', pontos: [[610035, 7795176], [610125, 7795176], [610125, 7795212], [610035, 7795212]], cota: 902, taludeCorte: 1, taludeAterro: 1.5 },
    ],
    predio: { nome: 'Torre A', pontos: [[610045, 7795075], [610105, 7795075], [610105, 7795125], [610045, 7795125]], cotaTerreo: 893, andares: 12, peDireito: 3, altura: null, subsolos: 1, peDireitoSubsolo: 3 },
    fundacoes,
    etapas: { terreno: true, sondagens: true, terraplenagem: true, fundacoes: true, predio: true },
  };
}
