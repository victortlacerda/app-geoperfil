// Leitor de DXF (texto, R12 a 2018): só o que a implantação usa.
// - pontos com cota para a topografia: POINT, LINE, LWPOLYLINE (elevação),
//   POLYLINE/VERTEX (3D), 3DFACE;
// - blocos inseridos (INSERT) com posição, rotação, escala, camada e atributos.
// Unidades: as do desenho (o GeoPerfil trabalha em metros).

/** Pares (código, valor) do DXF. */
export function paresDXF(txt) {
  const ls = String(txt).replace(/\r/g, '').split('\n');
  const out = [];
  for (let i = 0; i + 1 < ls.length; i += 2) {
    const c = parseInt(ls[i].trim(), 10);
    if (Number.isNaN(c)) { i -= 1; continue; } // linha solta: tenta realinhar
    out.push([c, ls[i + 1]]);
  }
  return out;
}

/** Entidades da seção ENTITIES: [{ tipo, g: [[código, valor]…] }]. */
export function entidadesDXF(txt) {
  const pares = paresDXF(txt);
  const ents = [];
  let naSecao = false, nome = false;
  for (let i = 0; i < pares.length; i++) {
    const [c, v] = pares[i], t = v.trim();
    if (c === 0 && t === 'SECTION') { nome = true; continue; }
    if (nome && c === 2) { naSecao = t === 'ENTITIES'; nome = false; continue; }
    if (c === 0 && t === 'ENDSEC') { naSecao = false; continue; }
    if (!naSecao) continue;
    if (c === 0) ents.push({ tipo: t, g: [] });
    else if (ents.length) ents.at(-1).g.push([c, v]);
  }
  return ents;
}

const num = (v) => parseFloat(String(v).trim());
const um = (e, c, padrao = null) => { const p = e.g.find(([k]) => k === c); return p ? p[1].trim() : padrao; };
const todos = (e, c) => e.g.filter(([k]) => k === c).map(([, v]) => num(v));

/**
 * Pontos com cota do desenho, para a topografia: [[x, y, z]].
 * Polilinhas de curva de nível são adensadas a cada `passo` m.
 * @returns { pontos, semCota } — semCota = quantas entidades tinham cota zero (ignoradas)
 */
export function pontosTopografiaDXF(txt, { passo = 5, aceitarZero = false } = {}) {
  const ents = entidadesDXF(txt);
  const pts = [];
  let semCota = 0;
  const add = (x, y, z) => {
    if (![x, y, z].every(Number.isFinite)) return;
    if (!aceitarZero && Math.abs(z) < 1e-9) { semCota++; return; }
    pts.push([x, y, z]);
  };
  const linha = (vs, fechada) => {
    const seq = fechada && vs.length > 2 ? [...vs, vs[0]] : vs;
    for (let i = 0; i < seq.length; i++) {
      add(...seq[i]);
      if (i + 1 < seq.length) {
        const [x1, y1, z1] = seq[i], [x2, y2, z2] = seq[i + 1], L = Math.hypot(x2 - x1, y2 - y1), k = Math.floor(L / passo);
        for (let s = 1; s < k; s++) add(x1 + ((x2 - x1) * s) / k, y1 + ((y2 - y1) * s) / k, z1 + ((z2 - z1) * s) / k);
      }
    }
  };
  for (let i = 0; i < ents.length; i++) {
    const e = ents[i];
    if (e.tipo === 'POINT') add(num(um(e, 10)), num(um(e, 20)), num(um(e, 30, '0')));
    else if (e.tipo === 'LINE') linha([[num(um(e, 10)), num(um(e, 20)), num(um(e, 30, '0'))], [num(um(e, 11)), num(um(e, 21)), num(um(e, 31, '0'))]], false);
    else if (e.tipo === 'LWPOLYLINE') {
      const z = num(um(e, 38, '0')), xs = todos(e, 10), ys = todos(e, 20);
      linha(xs.map((x, k) => [x, ys[k], z]), (parseInt(um(e, 70, '0'), 10) & 1) === 1);
    } else if (e.tipo === 'POLYLINE') {
      const z0 = num(um(e, 30, '0')), vs = [];
      let j = i + 1;
      for (; j < ents.length && ents[j].tipo === 'VERTEX'; j++) {
        const v = ents[j];
        const z = num(um(v, 30, '0'));
        vs.push([num(um(v, 10)), num(um(v, 20)), Math.abs(z) > 1e-9 ? z : z0]);
      }
      linha(vs, (parseInt(um(e, 70, '0'), 10) & 1) === 1);
      i = j; // SEQEND
    } else if (e.tipo === '3DFACE') {
      for (let k = 0; k < 4; k++) add(num(um(e, 10 + k)), num(um(e, 20 + k)), num(um(e, 30 + k, '0')));
    }
  }
  // pontos repetidos (vértices em comum) uma vez só
  const vistos = new Set(), unicos = [];
  pts.forEach((p) => { const k = `${p[0].toFixed(3)}|${p[1].toFixed(3)}`; if (!vistos.has(k)) { vistos.add(k); unicos.push(p); } });
  return { pontos: unicos, semCota };
}

/**
 * Blocos inseridos: [{ bloco, camada, x, y, z, rot (graus), sx, sy, atributos: { TAG: valor } }].
 */
export function insercoesDXF(txt) {
  const ents = entidadesDXF(txt);
  const out = [];
  for (let i = 0; i < ents.length; i++) {
    const e = ents[i];
    if (e.tipo !== 'INSERT') continue;
    const ins = {
      bloco: um(e, 2, ''), camada: um(e, 8, '0'), x: num(um(e, 10, '0')), y: num(um(e, 20, '0')), z: num(um(e, 30, '0')),
      rot: num(um(e, 50, '0')), sx: num(um(e, 41, '1')), sy: num(um(e, 42, '1')), atributos: {},
    };
    let j = i + 1;
    for (; j < ents.length && ents[j].tipo === 'ATTRIB'; j++) {
      const a = ents[j];
      ins.atributos[um(a, 2, '').toUpperCase()] = um(a, 1, '');
    }
    if (j < ents.length && ents[j].tipo === 'SEQEND') i = j; else i = j - 1;
    out.push(ins);
  }
  return out;
}

/** Polilinhas 2D (LWPOLYLINE e POLYLINE) por camada: [{ camada, pontos: [[x, y]], fechada }]. */
export function polilinhasDXF(txt) {
  const ents = entidadesDXF(txt);
  const out = [];
  for (let i = 0; i < ents.length; i++) {
    const e = ents[i];
    if (e.tipo === 'LWPOLYLINE') {
      const xs = todos(e, 10), ys = todos(e, 20);
      out.push({ camada: um(e, 8, '0'), pontos: xs.map((x, k) => [x, ys[k]]), fechada: (parseInt(um(e, 70, '0'), 10) & 1) === 1 });
    } else if (e.tipo === 'POLYLINE') {
      const vs = [];
      let j = i + 1;
      for (; j < ents.length && ents[j].tipo === 'VERTEX'; j++) vs.push([num(um(ents[j], 10)), num(um(ents[j], 20))]);
      out.push({ camada: um(e, 8, '0'), pontos: vs, fechada: (parseInt(um(e, 70, '0'), 10) & 1) === 1 });
      i = j;
    }
  }
  return out;
}

/**
 * Topografia de uma tabela (CSV/XLSX já lidos em linhas): colunas x, y e z
 * (aceita este/norte/cota/elevação), com ou sem cabeçalho.
 * @returns { pontos, ignoradas }
 */
export function pontosTopografiaTabela(linhas) {
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  const n = (v) => { const t = String(v ?? '').trim().replace(/\s/g, ''); const u = /,\d+$/.test(t) && !/\./.test(t) ? t.replace(',', '.') : t.replace(/,/g, ''); return u === '' ? NaN : +u; };
  const ALIAS = { x: ['x', 'e', 'este', 'leste', 'easting', 'coord_x', 'coordenada_x'], y: ['y', 'n', 'norte', 'northing', 'coord_y', 'coordenada_y'], z: ['z', 'cota', 'elevacao', 'altitude', 'h', 'cota_m', 'elev'] };
  let ini = 0, ix = 0, iy = 1, iz = 2;
  const cab = (linhas[0] || []).map((c) => norm(c).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  const acha = (k) => cab.findIndex((c) => ALIAS[k].includes(c));
  if (acha('x') >= 0 && acha('y') >= 0 && acha('z') >= 0) { ix = acha('x'); iy = acha('y'); iz = acha('z'); ini = 1; } else if (cab.length && !Number.isFinite(n(linhas[0][0]))) ini = 1;
  const pontos = [];
  let ignoradas = 0;
  linhas.slice(ini).forEach((l) => {
    const p = [n(l[ix]), n(l[iy]), n(l[iz])];
    if (p.every(Number.isFinite)) pontos.push(p); else if (l.some((c) => String(c ?? '').trim())) ignoradas++;
  });
  return { pontos, ignoradas };
}
