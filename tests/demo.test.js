import { describe, it, expect } from 'vitest';
import { projetoDemo } from '../src/model/demo.js';
import { perfilDoCorte } from '../src/geo/corte.js';
import { camadasDoFuro } from '../src/model/projeto.js';

describe('projeto de exemplo', () => {
  const p = projetoDemo();
  it('10 furos em UTM, 2 mistos com REC/RQD, matacões e paradas', () => {
    expect(p.furos).toHaveLength(10);
    expect(p.projeto.crs).toBe('utm');
    expect(p.furos.filter((f) => f.mista).map((f) => f.nome).sort()).toEqual(['SM-01', 'SM-02']);
    expect(p.furos.find((f) => f.nome === 'SM-01').metros.filter((m) => m.rqd).length).toBe(7);
    expect(p.furos.filter((f) => camadasDoFuro(f).some((c) => c.origem === 'PED')).map((f) => f.nome).sort()).toEqual(['SM-02', 'SP-03', 'SP-06', 'SP-07']);
    expect(p.furos.find((f) => f.nome === 'SP-07').na).toBe(0);
    expect(p.furos.find((f) => f.nome === 'SM-02').parada).toBe('projeto');
  });
  it('cortes prontos com furos', () => {
    expect(p.cortes.map((c) => perfilDoCorte(c, p.furos).length)).toEqual([4, 3, 4]);
  });
});

describe('implantação do exemplo', async () => {
  const { contexto } = await import('../src/geo/contexto.js');
  const { terrenoDemo } = await import('../src/model/demo.js');
  const p = projetoDemo();
  it('topografia passa pelas bocas dos furos', () => {
    const z = terrenoDemo();
    p.furos.forEach((f) => expect(z(f.x, f.y)).toBeCloseTo(f.cota, 6));
    expect(p.implantacao.topografia.pontos.length).toBeGreaterThan(2000);
  });
  it('três platôs, torre com subsolo e 50 fundações dos três tipos, nas três referências de cota', () => {
    const ctx = contexto(p);
    expect(ctx.impl.plataformas.map((q) => q.cota)).toEqual([887.5, 893, 902]);
    expect(ctx.impl.fundacoes).toHaveLength(50);
    expect(new Set(ctx.impl.fundacoes.map((f) => f.tipo))).toEqual(new Set(['estaca', 'sapata', 'tubulao']));
    expect(new Set(ctx.impl.fundacoes.map((f) => f.ref))).toEqual(new Set(['absoluta', 'natural', 'projeto']));
    // estaca do miolo: topo 0,80 m abaixo do piso do subsolo (890) e 14 m de comprimento
    const e = ctx.impl.fundacoes.find((f) => f.tipo === 'estaca' && f.d === 0.6), c = ctx.cotasFundacao(e);
    expect(c.topo).toBeCloseTo(889.2, 6); expect(c.base).toBeCloseTo(875.2, 6);
    // tubulão do reservatório em cota absoluta
    const t = ctx.cotasFundacao(ctx.impl.fundacoes.find((f) => f.nome === 'T1'));
    expect(t.topo).toBe(901.5); expect(t.base).toBe(894.5);
    const v = ctx.volumes();
    expect(v.corte).toBeGreaterThan(v.aterro);
    expect(v.subsolo).toBeGreaterThan(0);
  });
});

describe('o exemplo usa o resto das funcionalidades', () => {
  const p = projetoDemo();
  it('UTM, NA de projeto, referência, carimbo da prancha e contatos ajustados no A–A\'', async () => {
    const { geometriaPerfil } = await import('../src/geo/perfil2d.js');
    expect(p.projeto.crs).toBe('utm');
    expect(p.projeto.naProjeto).toBe(888);
    expect(p.projeto.referencias[0].cota).toBe(890);
    expect(p.projeto.prancha.obra).toBeTruthy();
    expect(p.projeto.prancha.revisoes).toHaveLength(2);
    const c = p.cortes[0], g = geometriaPerfil(perfilDoCorte(c, p.furos), { ajustes: c.ajustes, modo: c.modo });
    const usados = g.pontas.filter((q) => c.ajustes[q.chave] !== undefined);
    expect(usados).toHaveLength(2);
    expect(p.cortes.map((k) => k.modo)).toEqual(['suave', 'suave', 'interpolado']);
  });
});
