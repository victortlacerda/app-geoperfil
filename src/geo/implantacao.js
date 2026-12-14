// Implantação: terreno natural (furos e/ou topografia), plataformas de
// terraplenagem com taludes, prédio com subsolos, fundações e volumes de
// corte e aterro. Coordenadas em metros, cotas em metros.
//
// Convenções:
// - talude em H por 1 V (corte 1,0 = 1V:1H; aterro 1,5 = 1V:1,5H);
// - fora das plataformas, o corte desce do terreno até a plataforma pelo talude
//   de corte e o aterro sobe até ela pelo talude de aterro (envoltórias de todas
//   as plataformas: a escavação é a união das cavas, o aterro a união dos aterros);
// - subsolo do prédio: escavação com paredes verticais (contida) até o piso do
//   último subsolo, contada à parte.
import { Delaunay } from 'd3-delaunay';
import { camadasDoFuro, sptPorMetro, profMax } from '../model/projeto.js';

export const ETAPAS = [
  { id: 'terreno', nome: 'Terreno natural' },
  { id: 'sondagens', nome: 'Sondagens' },
  { id: 'terraplenagem', nome: 'Terraplenagem' },
  { id: 'fundacoes', nome: 'Fundações' },
  { id: 'predio', nome: 'Prédio' },
];

export const TIPOS_FUNDACAO = [
  { value: 'estaca', label: 'Estaca' },
  { value: 'sapata', label: 'Sapata' },
  { value: 'tubulao', label: 'Tubulão' },
];

export const REFERENCIAS_COTA = [
  { value: 'absoluta', label: 'Cota absoluta' },
  { value: 'natural', label: 'Profundidade a partir do terreno natural' },
  { value: 'projeto', label: 'Profundidade a partir do terreno de projeto' },
];

const n = (v, padrao = null) => (v === '' || v === null || v === undefined || !Number.isFinite(+v) ? padrao : +v);
const poligono = (pts) => (Array.isArray(pts) ? pts.filter((p) => Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1])).map((p) => [+p[0], +p[1]]) : []);

/** Implantação do projeto com os valores padrão (sem mudar o que veio). */
export function implantacaoPadrao(i = {}) {
  const etapas = Object.fromEntries(ETAPAS.map((e) => [e.id, i.etapas?.[e.id] !== false]));
  const pr = i.predio && poligono(i.predio.pontos).length >= 3 ? i.predio : null;
  return {
    topografia: { pontos: Array.isArray(i.topografia?.pontos) ? i.topografia.pontos : [], origem: i.topografia?.origem || '' },
    plataformas: (i.plataformas || []).map((p, k) => ({
      id: p.id || `pl${k + 1}`, nome: p.nome || `Platô ${k + 1}`, pontos: poligono(p.pontos),
      cota: n(p.cota, 0), taludeCorte: n(p.taludeCorte, 1), taludeAterro: n(p.taludeAterro, 1.5),
    })).filter((p) => p.pontos.length >= 3),
    predio: pr ? {
      nome: pr.nome || 'Prédio', pontos: poligono(pr.pontos), cotaTerreo: n(pr.cotaTerreo, 0),
      andares: Math.max(0, Math.round(n(pr.andares, 4))), peDireito: n(pr.peDireito, 3), altura: n(pr.altura, null),
      subsolos: Math.max(0, Math.round(n(pr.subsolos, 0))), peDireitoSubsolo: n(pr.peDireitoSubsolo, 3),
    } : null,
    fundacoes: (i.fundacoes || []).map((f, k) => ({
      id: f.id || `fd${k + 1}`, nome: f.nome || `E${k + 1}`, tipo: ['estaca', 'sapata', 'tubulao'].includes(f.tipo) ? f.tipo : 'estaca',
      x: n(f.x, 0), y: n(f.y, 0), rot: n(f.rot, 0),
      d: n(f.d, 0.4), db: n(f.db, null), B: n(f.B, 1.5), L: n(f.L, null), h: n(f.h, 0.6),
      ref: ['absoluta', 'natural', 'projeto'].includes(f.ref) ? f.ref : 'projeto', nivel: n(f.nivel, 1),
      comp: n(f.comp, null), cotaPonta: n(f.cotaPonta, null),
    })),
    etapas,
  };
}

/** Altura do prédio acima do térreo. */
export const alturaPredio = (p) => (p ? (p.altura ?? p.andares * p.peDireito) : 0);
/** Cota do piso do último subsolo (ou do térreo, sem subsolo). */
export const cotaFundoSubsolo = (p) => (p ? p.cotaTerreo - p.subsolos * p.peDireitoSubsolo : null);

// ── geometria plana ──

/** Ponto dentro do polígono (raio). */
export function dentro(x, y, pol) {
  let c = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [xi, yi] = pol[i], [xj, yj] = pol[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Distância do ponto à borda do polígono. */
export function distanciaBorda(x, y, pol) {
  let dm = Infinity;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [ax, ay] = pol[j], [bx, by] = pol[i];
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-12;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
    dm = Math.min(dm, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return dm;
}

export function areaPoligono(pol) {
  let a = 0;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) a += pol[j][0] * pol[i][1] - pol[i][0] * pol[j][1];
  return Math.abs(a) / 2;
}

const caixaDe = (pols) => {
  const xs = pols.flat().map((p) => p[0]), ys = pols.flat().map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

// ── terreno natural por topografia: TIN (triangulação linear), o padrão das planilhas de terraplenagem ──

/**
 * Superfície triangulada dos pontos [[x, y, z]]: linear dentro da envoltória,
 * e fora dela o valor do ponto mais próximo da borda. Busca por grade de baldes.
 */
export function criarTIN(pontos) {
  const P = pontos.filter((p) => p.every((v) => Number.isFinite(+v))).map((p) => [+p[0], +p[1], +p[2]]);
  if (P.length < 3) return null;
  const d = Delaunay.from(P, (p) => p[0], (p) => p[1]);
  if (d.collinear || !d.triangles.length) return null;
  const T = d.triangles, nt = T.length / 3;
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
  const nb = Math.max(1, Math.round(Math.sqrt(nt / 2))), bx = (x1 - x0) / nb || 1, by = (y1 - y0) / nb || 1;
  const baldes = Array.from({ length: nb * nb }, () => []);
  const bi = (v, v0, b) => Math.max(0, Math.min(nb - 1, Math.floor((v - v0) / b)));
  for (let t = 0; t < nt; t++) {
    const a = T[3 * t], b = T[3 * t + 1], c = T[3 * t + 2];
    const i0 = bi(Math.min(xs[a], xs[b], xs[c]), x0, bx), i1 = bi(Math.max(xs[a], xs[b], xs[c]), x0, bx);
    const j0 = bi(Math.min(ys[a], ys[b], ys[c]), y0, by), j1 = bi(Math.max(ys[a], ys[b], ys[c]), y0, by);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) baldes[j * nb + i].push(t);
  }
  const casco = [...d.hull];
  const z = (x, y) => {
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) {
      for (const t of baldes[bi(y, y0, by) * nb + bi(x, x0, bx)]) {
        const a = T[3 * t], b = T[3 * t + 1], c = T[3 * t + 2];
        const det = (ys[b] - ys[c]) * (xs[a] - xs[c]) + (xs[c] - xs[b]) * (ys[a] - ys[c]);
        if (Math.abs(det) < 1e-12) continue;
        const l1 = ((ys[b] - ys[c]) * (x - xs[c]) + (xs[c] - xs[b]) * (y - ys[c])) / det;
        const l2 = ((ys[c] - ys[a]) * (x - xs[c]) + (xs[a] - xs[c]) * (y - ys[c])) / det;
        const l3 = 1 - l1 - l2;
        if (l1 >= -1e-9 && l2 >= -1e-9 && l3 >= -1e-9) return l1 * P[a][2] + l2 * P[b][2] + l3 * P[c][2];
      }
    }
    let melhor = P[casco[0]][2], dm = Infinity;
    for (let i = 0; i < casco.length; i++) {
      const a = casco[i], b = casco[(i + 1) % casco.length];
      const dx = xs[b] - xs[a], dy = ys[b] - ys[a], L2 = dx * dx + dy * dy || 1e-12;
      const t = Math.max(0, Math.min(1, ((x - xs[a]) * dx + (y - ys[a]) * dy) / L2));
      const dd = (x - xs[a] - dx * t) ** 2 + (y - ys[a] - dy * t) ** 2;
      if (dd < dm) { dm = dd; melhor = P[a][2] * (1 - t) + P[b][2] * t; }
    }
    return melhor;
  };
  return { z, n: P.length, caixa: { x0, y0, x1, y1 } };
}

/**
 * Reduz uma nuvem de pontos topográficos a no máximo `max` pontos, por grade
 * (um ponto por célula: o mais perto do centro). Mantém os extremos de cota.
 */
export function reduzirPontos(pontos, max = 20000) {
  if (pontos.length <= max) return pontos;
  const xs = pontos.map((p) => p[0]), ys = pontos.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0 || 1, H = Math.max(...ys) - y0 || 1;
  let passo = Math.sqrt((W * H) / max), celulas;
  do {
    celulas = new Map();
    pontos.forEach((p) => {
      const i = Math.floor((p[0] - x0) / passo), j = Math.floor((p[1] - y0) / passo), k = `${i}|${j}`;
      const cx = x0 + (i + 0.5) * passo, cy = y0 + (j + 0.5) * passo, d = (p[0] - cx) ** 2 + (p[1] - cy) ** 2;
      const atual = celulas.get(k);
      if (!atual || d < atual.d) celulas.set(k, { p, d });
    });
    passo *= 1.05;
  } while (celulas.size > max);
  return [...celulas.values()].map((c) => c.p);
}

// ── superfície de projeto ──

/**
 * Função da superfície de projeto: (x, y) → { z, tipo } a partir do terreno natural.
 * tipo: 'plataforma' | 'corte' | 'aterro' | 'natural' | 'subsolo'.
 * @param impl implantação normalizada (implantacaoPadrao)
 * @param zNat (x, y) → cota do terreno natural
 */
export function superficieProjeto(impl, zNat, { subsolo = true } = {}) {
  const pls = impl.plataformas;
  const pr = impl.predio, zSub = pr && pr.subsolos > 0 && subsolo ? cotaFundoSubsolo(pr) : null;
  return (x, y) => {
    const zn = zNat(x, y);
    let z = zn, tipo = 'natural';
    if (pls.length) {
      const dentroDe = pls.find((p) => dentro(x, y, p.pontos));
      if (dentroDe) { z = dentroDe.cota; tipo = 'plataforma'; } else {
        let cMin = Infinity, aMax = -Infinity;
        for (const p of pls) {
          const d = distanciaBorda(x, y, p.pontos);
          cMin = Math.min(cMin, p.cota + d / Math.max(1e-6, p.taludeCorte));
          aMax = Math.max(aMax, p.cota - d / Math.max(1e-6, p.taludeAterro));
        }
        if (zn > cMin) { z = cMin; tipo = 'corte'; }
        if (z < aMax) { z = aMax; tipo = 'aterro'; }
      }
    }
    if (zSub !== null && z > zSub && dentro(x, y, pr.pontos)) { z = zSub; tipo = 'subsolo'; }
    return { z, zn, tipo };
  };
}

/**
 * Região que pode ser afetada pela terraplenagem e pelo subsolo: caixa das
 * plataformas e do prédio, ampliada pelo alcance máximo dos taludes.
 */
export function regiaoAfetada(impl, zNat) {
  const pols = [...impl.plataformas.map((p) => p.pontos), ...(impl.predio ? [impl.predio.pontos] : [])];
  if (!pols.length) return null;
  const cx = caixaDe(pols);
  const hMax = Math.max(1, ...impl.plataformas.flatMap((p) => [p.taludeCorte, p.taludeAterro]));
  const cotas = impl.plataformas.map((p) => p.cota);
  let R = 20;
  for (let it = 0; it < 4; it++) {
    // desnível máximo entre o terreno e as plataformas, numa amostra da caixa ampliada
    let dzMax = 0;
    const A = { x0: cx.x0 - R, x1: cx.x1 + R, y0: cx.y0 - R, y1: cx.y1 + R }, m = 24;
    for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) {
      const zn = zNat(A.x0 + ((A.x1 - A.x0) * i) / m, A.y0 + ((A.y1 - A.y0) * j) / m);
      cotas.forEach((c) => { dzMax = Math.max(dzMax, Math.abs(zn - c)); });
    }
    const Rn = Math.min(500, dzMax * hMax + 2);
    if (Rn <= R) break;
    R = Rn * 1.15;
  }
  return { x0: cx.x0 - R, x1: cx.x1 + R, y0: cx.y0 - R, y1: cx.y1 + R };
}

/**
 * Volumes de corte e aterro (m³) por malha regular (regra do ponto médio).
 * @param opcoes.camadas (x, y) → { contatos: [topo, base1, …], unidades: [códigos] } para separar o corte por camada
 * @param opcoes.passo tamanho da célula (m); padrão: até ~250 mil células
 * @returns { corte, aterro, subsolo, saldo, passo, porCamada: [{ codigo, volume }], malha }
 */
export function volumes(impl, zNat, { camadas = null, passo = null, maxCelulas = 250000 } = {}) {
  const reg = regiaoAfetada(impl, zNat);
  const vazio = { corte: 0, aterro: 0, subsolo: 0, saldo: 0, areaCorte: 0, areaAterro: 0, passo: 0, porCamada: [], malha: null };
  if (!reg) return vazio;
  const W = reg.x1 - reg.x0, H = reg.y1 - reg.y0;
  const p = passo || Math.max(0.1, Math.sqrt((W * H) / maxCelulas));
  const nx = Math.max(1, Math.ceil(W / p)), ny = Math.max(1, Math.ceil(H / p)), A = p * p;
  const sup = superficieProjeto(impl, zNat, { subsolo: false });
  const pr = impl.predio, zSub = pr && pr.subsolos > 0 ? cotaFundoSubsolo(pr) : null;
  const dz = new Float32Array(nx * ny);
  const porCamada = new Map();
  let corte = 0, aterro = 0, subsolo = 0, aC = 0, aA = 0;
  const somarCamadas = (x, y, zTopo, zBase) => {
    if (!camadas || zTopo <= zBase) return;
    const c = camadas(x, y);
    if (!c) return;
    const { contatos, unidades } = c;
    for (let k = 0; k < unidades.length; k++) {
      const t = Math.min(zTopo, contatos[k]), b = Math.max(zBase, contatos[k + 1]);
      if (t > b) porCamada.set(unidades[k], (porCamada.get(unidades[k]) || 0) + (t - b) * A);
    }
    const abaixo = Math.min(zTopo, contatos[contatos.length - 1]) - zBase;
    if (abaixo > 0) porCamada.set('—', (porCamada.get('—') || 0) + abaixo * A);
  };
  for (let j = 0; j < ny; j++) {
    const y = reg.y0 + (j + 0.5) * p;
    for (let i = 0; i < nx; i++) {
      const x = reg.x0 + (i + 0.5) * p;
      const { z, zn } = sup(x, y);
      let d = z - zn;
      if (zSub !== null && z > zSub && dentro(x, y, pr.pontos)) {
        // subsolo: escavação contida abaixo da superfície terraplenada. Onde o platô estaria em
        // aterro, não se aterra para depois escavar: escava-se só o terreno natural acima do piso.
        if (d < 0) {
          corte -= d * A; aC += A; somarCamadas(x, y, zn, z);
          subsolo += (z - zSub) * A; somarCamadas(x, y, z, zSub);
        } else if (zn > zSub) { subsolo += (zn - zSub) * A; somarCamadas(x, y, zn, zSub); }
        else if (zn < zSub) { aterro += (zSub - zn) * A; aA += A; }
        d = zSub - zn;
      } else if (d < 0) { corte -= d * A; aC += A; somarCamadas(x, y, zn, z); }
      else if (d > 0) { aterro += d * A; aA += A; }
      dz[j * nx + i] = d;
    }
  }
  return {
    corte, aterro, subsolo, saldo: corte + subsolo - aterro, areaCorte: aC, areaAterro: aA, passo: p,
    porCamada: [...porCamada.entries()].map(([codigo, volume]) => ({ codigo, volume })).sort((a, b) => b.volume - a.volume),
    malha: { x0: reg.x0, y0: reg.y0, passo: p, nx, ny, dz },
  };
}

// ── fundações ──

/**
 * Cotas de uma fundação: topo (arrasamento da estaca/tubulão ou topo da sapata),
 * base (ponta, base do tubulão ou assentamento da sapata) e a referência usada.
 */
export function cotasFundacao(f, zNat, zProj) {
  const ref = f.ref === 'natural' ? zNat(f.x, f.y) : f.ref === 'projeto' ? zProj(f.x, f.y) : null;
  const nivel = ref === null ? f.nivel : ref - f.nivel;
  if (f.tipo === 'sapata') return { topo: nivel + f.h, base: nivel, referencia: ref };
  const base = f.cotaPonta ?? (f.comp !== null ? nivel - f.comp : nivel - 10);
  return { topo: nivel, base, referencia: ref };
}

/** Furo mais próximo da fundação (em planta). */
export function furoMaisProximo(f, furos) {
  let melhor = null, dm = Infinity;
  furos.forEach((fu) => { const d = Math.hypot(fu.x - f.x, fu.y - f.y); if (d < dm && camadasDoFuro(fu).length) { dm = d; melhor = fu; } });
  return melhor ? { furo: melhor, dist: dm } : null;
}

/**
 * Camadas do furo entre duas cotas (as que a fundação atravessa), com o N-SPT
 * médio de cada trecho e o N-SPT na cota da base.
 */
export function camadasAtravessadas(furo, topo, base) {
  const spt = Object.entries(sptPorMetro(furo)).map(([m, v]) => ({ m: +m, n: v }));
  const lista = camadasDoFuro(furo).map((c) => ({ ...c, cTopo: furo.cota - c.de, cBase: furo.cota - c.ate }))
    .filter((c) => c.cTopo > base && c.cBase < topo)
    .map((c) => {
      const t = Math.min(topo, c.cTopo), b = Math.max(base, c.cBase);
      const ns = spt.filter((s) => furo.cota - s.m + 0.5 <= t && furo.cota - s.m + 0.5 >= b && Number.isFinite(s.n)).map((s) => s.n);
      return { codigo: c.codigo, origem: c.origem, desc: c.descricao, cTopo: t, cBase: b, nMedio: ns.length ? ns.reduce((a, v) => a + v, 0) / ns.length : null };
    });
  const mBase = Math.max(1, Math.ceil(furo.cota - base));
  const nBase = spt.find((s) => s.m === mBase)?.n ?? null;
  const alemDoFuro = base < furo.cota - profMax(furo);
  return { camadas: lista, nBase, alemDoFuro };
}

// ── perfil 2D: amostras ao longo do corte ──

/**
 * Pontos ao longo do corte (x, y) para d ∈ [d0, d1] do perfil.
 * O d do perfil conta a partir do primeiro furo projetado (t0 ao longo da linha).
 */
export function eixoDoCorte(corte, t0) {
  const [ax, ay] = corte.p1, [bx, by] = corte.p2, L = Math.hypot(bx - ax, by - ay) || 1;
  const ux = (bx - ax) / L, uy = (by - ay) / L;
  return {
    ponto: (d) => [ax + (t0 + d) * ux, ay + (t0 + d) * uy],
    distancia: (x, y) => (x - ax) * ux + (y - ay) * uy - t0,
    afastamento: (x, y) => Math.abs(-(x - ax) * uy + (y - ay) * ux),
    u: [ux, uy],
  };
}

/** Terreno natural e de projeto amostrados ao longo do corte: [[d, zNat, zProj, tipo]]. */
export function amostrarPerfil(eixo, sup, d0, d1, n = 300) {
  const out = [];
  for (let k = 0; k <= n; k++) {
    const d = d0 + ((d1 - d0) * k) / n, [x, y] = eixo.ponto(d), s = sup(x, y);
    out.push([d, s.zn, s.z, s.tipo]);
  }
  return out;
}

/** Trecho do polígono cortado pela linha do corte: [[dIni, dFim]] (pode ser mais de um). */
export function trechosNoCorte(pol, eixo, d0, d1, n = 600) {
  const out = [];
  let ini = null;
  for (let k = 0; k <= n; k++) {
    const d = d0 + ((d1 - d0) * k) / n, [x, y] = eixo.ponto(d), em = dentro(x, y, pol);
    if (em && ini === null) ini = d;
    if (!em && ini !== null) { out.push([ini, d]); ini = null; }
  }
  if (ini !== null) out.push([ini, d1]);
  return out;
}
