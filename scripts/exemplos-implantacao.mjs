// Gera os arquivos de exemplo da Implantação em docs/exemplos/ a partir do
// projeto de exemplo (src/model/demo.js): topografia em pontos (CSV), curvas de
// nível (DXF), DXF de locação com as fundações e o projeto completo (JSON).
// Uso: node scripts/exemplos-implantacao.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { DxfWriter, point3d, Units } from '@tarikjabiri/dxf';
import { projetoDemo, terrenoDemo } from '../src/model/demo.js';
import { gerarDXFLocacao } from '../src/io/dxfImplantacao.js';
import { serializar } from '../src/model/arquivo.js';

const DIR = 'docs/exemplos';
mkdirSync(DIR, { recursive: true });
const p = projetoDemo();
const pts = p.implantacao.topografia.pontos;

// 1. pontos cotados
writeFileSync(`${DIR}/topografia-pontos.csv`, 'x;y;z\n' + pts.map(([x, y, z]) => `${x};${y};${z.toFixed(2).replace('.', ',')}`).join('\n') + '\n');

// 2. curvas de nível de 1 m (mestras a cada 5 m) por marching squares numa malha de 1 m
const z = terrenoDemo();
const xs = [...new Set(pts.map((q) => q[0]))], ys = [...new Set(pts.map((q) => q[1]))];
const X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys), h = 1;
const nx = Math.round((X1 - X0) / h), ny = Math.round((Y1 - Y0) / h);
const Z = [];
for (let j = 0; j <= ny; j++) { Z.push([]); for (let i = 0; i <= nx; i++) Z[j].push(z(X0 + i * h, Y0 + j * h)); }
const zmin = Math.ceil(Math.min(...Z.flat())), zmax = Math.floor(Math.max(...Z.flat()));
const w = new DxfWriter();
w.setUnits(Units.Meters);
w.addLayer('CURVAS-MESTRAS', 1, 'CONTINUOUS');
w.addLayer('CURVAS-INTERMEDIARIAS', 8, 'CONTINUOUS');
w.addLayer('TEXTOS', 7, 'CONTINUOUS');
let nCurvas = 0;
for (let c = zmin; c <= zmax; c++) {
  const segs = [];
  const k = (a, b) => (c - a) / (b - a);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = [Z[j][i], Z[j][i + 1], Z[j + 1][i + 1], Z[j + 1][i]];
    const P = [[X0 + i * h, Y0 + j * h], [X0 + (i + 1) * h, Y0 + j * h], [X0 + (i + 1) * h, Y0 + (j + 1) * h], [X0 + i * h, Y0 + (j + 1) * h]];
    const cruz = [];
    for (let e = 0; e < 4; e++) {
      const a = v[e], b = v[(e + 1) % 4];
      if ((a < c) !== (b < c)) { const t = k(a, b), [x1, y1] = P[e], [x2, y2] = P[(e + 1) % 4]; cruz.push([+(x1 + t * (x2 - x1)).toFixed(3), +(y1 + t * (y2 - y1)).toFixed(3)]); }
    }
    if (cruz.length === 2) segs.push(cruz);
    else if (cruz.length === 4) { segs.push([cruz[0], cruz[1]]); segs.push([cruz[2], cruz[3]]); }
  }
  // encadeia os segmentos em polilinhas
  const chave = (q) => `${q[0]}|${q[1]}`, ponta = new Map();
  segs.forEach((s, n) => s.forEach((q) => { const kk = chave(q); (ponta.get(kk) || ponta.set(kk, []).get(kk)).push(n); }));
  const usado = new Array(segs.length).fill(false);
  for (let n = 0; n < segs.length; n++) {
    if (usado[n]) continue;
    usado[n] = true;
    const linha = [...segs[n]];
    for (const fim of [true, false]) {
      for (;;) {
        const q = fim ? linha.at(-1) : linha[0];
        const prox = (ponta.get(chave(q)) || []).find((m) => !usado[m]);
        if (prox === undefined) break;
        usado[prox] = true;
        const [a, b] = segs[prox], novo = chave(a) === chave(q) ? b : a;
        if (fim) linha.push(novo); else linha.unshift(novo);
      }
    }
    if (linha.length < 3) continue;
    const mestra = c % 5 === 0;
    const pl = w.addLWPolyline(linha.map(([x, y]) => ({ point: { x, y } })), { layerName: mestra ? 'CURVAS-MESTRAS' : 'CURVAS-INTERMEDIARIAS' });
    pl.elevation = c;
    nCurvas++;
    if (mestra) { const [tx, ty] = linha[Math.floor(linha.length / 2)]; w.addText(point3d(tx, ty), 1.2, String(c), { layerName: 'TEXTOS' }); }
  }
}
writeFileSync(`${DIR}/levantamento-topografico.dxf`, w.stringify());

// 3. locação com as fundações do exemplo e a biblioteca de blocos
writeFileSync(`${DIR}/locacao-fundacoes.dxf`, gerarDXFLocacao(p));

// 4. projeto completo
writeFileSync(`${DIR}/encosta-de-gnaisse.geoperfil.json`, serializar(p));

console.log(`${pts.length} pontos, ${nCurvas} curvas de ${zmin} a ${zmax} m, ${p.implantacao.fundacoes.length} fundações`);
