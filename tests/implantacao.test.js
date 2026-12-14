import { describe, it, expect } from 'vitest';
import {
  implantacaoPadrao, superficieProjeto, volumes, cotasFundacao, furoMaisProximo, camadasAtravessadas,
  criarTIN, dentro, distanciaBorda, areaPoligono, reduzirPontos, eixoDoCorte, trechosNoCorte, alturaPredio, cotaFundoSubsolo,
} from '../src/geo/implantacao.js';
import { novoFuro } from '../src/model/projeto.js';

const quadrado = (x0, y0, a) => [[x0, y0], [x0 + a, y0], [x0 + a, y0 + a], [x0, y0 + a]];
const plano = (z) => () => z;

describe('geometria', () => {
  it('ponto no polígono, distância à borda e área', () => {
    const q = quadrado(0, 0, 10);
    expect(dentro(5, 5, q)).toBe(true);
    expect(dentro(11, 5, q)).toBe(false);
    expect(distanciaBorda(13, 5, q)).toBeCloseTo(3);
    expect(distanciaBorda(13, 14, q)).toBeCloseTo(5);
    expect(areaPoligono(q)).toBe(100);
  });
  it('TIN: exato nos pontos, linear entre eles e plano reproduzido', () => {
    const pts = [];
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) pts.push([i * 10, j * 10, 100 + 0.1 * i * 10 - 0.05 * j * 10]);
    const t = criarTIN(pts);
    expect(t.z(30, 40)).toBeCloseTo(100 + 3 - 2);
    expect(t.z(33.3, 47.1)).toBeCloseTo(100 + 3.33 - 2.355, 6);
    expect(t.z(-10, 50)).toBeCloseTo(100 - 2.5); // fora: borda mais próxima
  });
  it('reduz nuvens grandes de pontos', () => {
    const pts = Array.from({ length: 50000 }, (_, k) => [Math.random() * 100, Math.random() * 100, 0]);
    const r = reduzirPontos(pts, 2000);
    expect(r.length).toBeLessThanOrEqual(2000);
    expect(r.length).toBeGreaterThan(1500);
  });
});

describe('terraplenagem: volumes conferidos com o cálculo analítico', () => {
  // cava com talude a partir de um quadrado: a seção em cada nível é o quadrado
  // ampliado de s (a² + 4as + πs²), integrada na altura
  it('corte: platô 10×10 m na cota 8 num terreno plano na cota 10, talude 1V:1H', () => {
    const impl = implantacaoPadrao({ plataformas: [{ pontos: quadrado(0, 0, 10), cota: 8, taludeCorte: 1, taludeAterro: 1.5 }] });
    const v = volumes(impl, plano(10), { passo: 0.05 });
    const esperado = 100 * 2 + 40 * 2 + (Math.PI * 8) / 3; // 288,38 m³
    expect(v.corte).toBeCloseTo(esperado, -0.5);
    expect(Math.abs(v.corte - esperado) / esperado).toBeLessThan(0.005);
    expect(v.aterro).toBe(0);
  });
  it('aterro: platô na cota 8 num terreno plano na cota 5, talude 1V:1,5H', () => {
    const impl = implantacaoPadrao({ plataformas: [{ pontos: quadrado(0, 0, 10), cota: 8, taludeCorte: 1, taludeAterro: 1.5 }] });
    const v = volumes(impl, plano(5), { passo: 0.05 });
    const esperado = 100 * 3 + 40 * 1.5 * 4.5 + Math.PI * 2.25 * 9; // 633,62 m³
    expect(Math.abs(v.aterro - esperado) / esperado).toBeLessThan(0.005);
    expect(v.corte).toBe(0);
    expect(v.saldo).toBeCloseTo(-v.aterro);
  });
  it('terreno inclinado: corte de um lado, aterro do outro, conferido com integração independente', () => {
    const impl = implantacaoPadrao({ plataformas: [{ pontos: quadrado(0, 0, 20), cota: 10, taludeCorte: 1, taludeAterro: 1.5 }] });
    const zn = (x) => 8 + 0.2 * x; // de 8 a 12 sobre o platô
    const v = volumes(impl, zn, { passo: 0.1 });
    // dentro do platô: corte = ∫ max(0, zn−10), aterro = ∫ max(0, 10−zn) → 20 × (½·10·2) = 200 m³ cada
    expect(v.corte).toBeGreaterThan(200);
    expect(v.aterro).toBeGreaterThan(200);
    // integração independente, mais fina, da mesma superfície
    const sup = superficieProjeto(impl, zn);
    let c = 0, a = 0; const p = 0.05;
    for (let x = -40; x < 60; x += p) for (let y = -40; y < 60; y += p) {
      const s = sup(x + p / 2, y + p / 2), d = s.z - s.zn;
      if (d < 0) c -= d * p * p; else a += d * p * p;
    }
    expect(Math.abs(v.corte - c) / c).toBeLessThan(0.01);
    expect(Math.abs(v.aterro - a) / a).toBeLessThan(0.01);
  });
  it('subsolo: escavação contida do prédio, à parte', () => {
    const impl = implantacaoPadrao({ predio: { pontos: quadrado(0, 0, 10), cotaTerreo: 10, andares: 5, subsolos: 2, peDireitoSubsolo: 3 } });
    expect(cotaFundoSubsolo(impl.predio)).toBe(4);
    expect(alturaPredio(impl.predio)).toBe(15);
    const v = volumes(impl, plano(10), { passo: 0.1 });
    expect(v.subsolo).toBeCloseTo(600, 0);
    expect(v.corte).toBe(0);
    expect(v.saldo).toBeCloseTo(600, 0);
  });
  it('corte separado por camada soma o corte total', () => {
    const impl = implantacaoPadrao({ plataformas: [{ pontos: quadrado(0, 0, 10), cota: 8 }] });
    const camadas = () => ({ contatos: [10, 9, 7.5], unidades: ['ATR', 'SAR'] });
    const v = volumes(impl, plano(10), { passo: 0.1, camadas });
    const total = v.porCamada.reduce((s, c) => s + c.volume, 0);
    expect(total).toBeCloseTo(v.corte, 3);
    expect(v.porCamada.find((c) => c.codigo === 'SAR').volume).toBeGreaterThan(100);
  });
  it('sem plataforma e sem prédio: nada a mover', () => {
    expect(volumes(implantacaoPadrao({}), plano(10)).corte).toBe(0);
  });
});

describe('fundações', () => {
  const zNat = () => 100, zProj = () => 98;
  it('cota absoluta ou profundidade a partir do terreno natural ou de projeto', () => {
    const base = { x: 0, y: 0, tipo: 'estaca', comp: 12 };
    const [e1] = implantacaoPadrao({ fundacoes: [{ ...base, ref: 'absoluta', nivel: 97 }] }).fundacoes;
    expect(cotasFundacao(e1, zNat, zProj)).toMatchObject({ topo: 97, base: 85 });
    const [e2] = implantacaoPadrao({ fundacoes: [{ ...base, ref: 'natural', nivel: 1.5 }] }).fundacoes;
    expect(cotasFundacao(e2, zNat, zProj)).toMatchObject({ topo: 98.5, base: 86.5 });
    const [e3] = implantacaoPadrao({ fundacoes: [{ ...base, ref: 'projeto', nivel: 1, comp: null, cotaPonta: 80 }] }).fundacoes;
    expect(cotasFundacao(e3, zNat, zProj)).toMatchObject({ topo: 97, base: 80 });
    const [s] = implantacaoPadrao({ fundacoes: [{ x: 0, y: 0, tipo: 'sapata', B: 2, L: 3, h: 0.8, ref: 'projeto', nivel: 1.5 }] }).fundacoes;
    expect(cotasFundacao(s, zNat, zProj)).toMatchObject({ base: 96.5, topo: 97.3 });
  });
  it('furo mais próximo e camadas atravessadas com N-SPT', () => {
    const furos = [
      novoFuro({ nome: 'SP-01', x: 0, y: 0, cota: 100, profTotal: 6, metros: [{ m: 1, codigo: 'ARGS', origem: 'ATR', spt: '3' }, { m: 2, spt: '4' }, { m: 3, codigo: 'SAR', origem: 'RES', spt: '10' }, { m: 4, spt: '14' }, { m: 5, spt: '20' }, { m: 6, spt: '30/10' }] }),
      novoFuro({ nome: 'SP-02', x: 50, y: 0, cota: 100, profTotal: 3, metros: [{ m: 1, codigo: 'ARGS', spt: '3' }] }),
    ];
    const p = furoMaisProximo({ x: 10, y: 0 }, furos);
    expect(p.furo.nome).toBe('SP-01'); expect(p.dist).toBe(10);
    const r = camadasAtravessadas(p.furo, 99, 95);
    expect(r.camadas.map((c) => c.codigo)).toEqual(['ARGS', 'SAR']);
    expect(r.camadas[1].nMedio).toBeCloseTo((10 + 14 + 20) / 3);
    expect(r.nBase).toBe(20);
    expect(camadasAtravessadas(p.furo, 99, 90).alemDoFuro).toBe(true);
  });
});

describe('perfil: linha do corte', () => {
  it('d do perfil ↔ ponto em planta, e trechos dentro de um polígono', () => {
    const corte = { p1: [0, 0], p2: [100, 0] };
    const e = eixoDoCorte(corte, 10); // primeiro furo a 10 m de A
    expect(e.ponto(0)).toEqual([10, 0]);
    expect(e.distancia(40, 7)).toBe(30);
    const tr = trechosNoCorte(quadrado(30, -5, 20), e, -10, 90, 1000);
    expect(tr).toHaveLength(1);
    expect(tr[0][0]).toBeCloseTo(20, 0); expect(tr[0][1]).toBeCloseTo(40, 0);
  });
});

describe('subsolo sob platô em aterro', () => {
  it('não aterra para depois escavar, e a soma por camada fecha com corte + subsolo', async () => {
    const { implantacaoPadrao, volumes } = await import('../src/geo/implantacao.js');
    // terreno plano na cota 100, platô de 40 × 40 na cota 101 (aterro de 1 m), prédio 20 × 20 com subsolo até 98
    const impl = implantacaoPadrao({
      plataformas: [{ pontos: [[0, 0], [40, 0], [40, 40], [0, 40]], cota: 101, taludeCorte: 1, taludeAterro: 1 }],
      predio: { pontos: [[10, 10], [30, 10], [30, 30], [10, 30]], cotaTerreo: 101, subsolos: 1, peDireitoSubsolo: 3 },
    });
    const camadas = () => ({ contatos: [100, 95, 50], unidades: ['A', 'B'] });
    const v = volumes(impl, () => 100, { camadas, passo: 0.25 });
    expect(v.subsolo).toBeCloseTo(400 * 2, 0); // só do natural (100) ao piso (98)
    // aterro do platô sem a projeção do prédio: (1600 − 400) × 1 + saia do talude (perímetro 160, ½·1·1)
    expect(v.aterro).toBeCloseTo(1200 + 160 * 0.5 + Math.PI / 3, -1);
    const soma = v.porCamada.reduce((s, c) => s + c.volume, 0);
    expect(soma).toBeCloseTo(v.corte + v.subsolo, 3);
  });
});
