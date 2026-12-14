import { describe, it, expect } from 'vitest';
import { projetoDemo } from '../src/model/demo.js';
import { perfilDoCorte } from '../src/geo/corte.js';
import { geometriaPerfil } from '../src/geo/perfil2d.js';
import { implantacaoNoCorte, contexto, modeloComTerraplenagem } from '../src/geo/contexto.js';
import { desenharPerfil, legendaPerfil } from '../src/geo/desenho.js';
import { montarPrancha } from '../src/geo/prancha.js';
import { estiloPadrao } from '../src/model/projeto.js';

const preparar = (p, i = 0) => {
  const corte = p.cortes[i], bhs = perfilDoCorte(corte, p.furos), geo = geometriaPerfil(bhs, {});
  return { corte, bhs, geo };
};

describe('implantação no corte (Perfil 2D, PDF, DXF, prancha)', () => {
  it('o exemplo mostra corte, aterro, prédio e fundações no corte A–A\'', () => {
    const p = projetoDemo(), { corte, bhs, geo } = preparar(p);
    const I = implantacaoNoCorte(p, corte, bhs, geo);
    expect(I).not.toBeNull();
    expect(I.perfil.some(([, zn, zp]) => zp < zn - 0.1)).toBe(true);
    expect(I.perfil.some(([, zn, zp]) => zp > zn + 0.1)).toBe(true);
    expect(I.predio.length).toBeGreaterThan(0);
    expect(I.fundacoes.length).toBeGreaterThan(0);
    // fora do platô e do prédio o terreno de projeto é o natural
    const [, zn, zp] = I.perfil[0];
    expect(zp).toBeCloseTo(zn, 6);
    // dentro do prédio, o subsolo leva o projeto ao fundo da escavação
    const pr = I.predio[0], meio = I.perfil.find(([d]) => d > pr.d0 + 1 && d < pr.d1 - 1);
    expect(meio[2]).toBeCloseTo(pr.fundo, 6);
  });

  it('as etapas desligadas somem do corte', () => {
    const p = projetoDemo();
    p.implantacao.etapas = { ...p.implantacao.etapas, terraplenagem: false, predio: false, fundacoes: false };
    const { corte, bhs, geo } = preparar(p);
    expect(implantacaoNoCorte(p, corte, bhs, geo)).toBeNull();
    // o contexto é guardado pela referência do projeto (o store cria um objeto novo a cada alteração)
    const p2 = { ...p, implantacao: { ...p.implantacao, etapas: { ...p.implantacao.etapas, fundacoes: true } } };
    const I = implantacaoNoCorte(p2, corte, bhs, geo);
    expect(I.perfil).toEqual([]); expect(I.predio).toEqual([]); expect(I.fundacoes.length).toBeGreaterThan(0);
  });

  it('o desenho e a legenda recebem as camadas da implantação', () => {
    const p = projetoDemo(), { corte, bhs, geo } = preparar(p), I = implantacaoNoCorte(p, corte, bhs, geo);
    const { itens } = desenharPerfil({ bhs, geo, corte, X: (d) => d, Y: (c) => -c, mm: 1, janela: { d0: -5, d1: geo.totDist + 5, c0: 860, c1: 910 }, implantacao: I });
    const camadas = new Set(itens.map((it) => it.camada));
    ['TERRENO-PROJETO', 'IMPLANTACAO-CORTE', 'IMPLANTACAO-ATERRO', 'FUNDACOES', 'PREDIO'].forEach((c) => expect(camadas.has(c)).toBe(true));
    const leg = legendaPerfil(bhs, geo, { implantacao: I }).map((e) => e.texto);
    expect(leg).toEqual(expect.arrayContaining(['Terreno de projeto', 'Corte', 'Aterro', 'Fundações', 'Prédio e subsolo']));
  });

  it('a prancha leva a implantação', () => {
    const p = projetoDemo();
    const perfis = p.cortes.map((c) => ({ corte: c, bhs: perfilDoCorte(c, p.furos) }));
    const { itens } = montarPrancha(p, perfis, { estilo: estiloPadrao({}) });
    expect(itens.some((it) => it.camada === 'FUNDACOES')).toBe(true);
    expect(itens.some((it) => it.camada === 'TERRENO-PROJETO')).toBe(true);
  });

  it('o modelo do 3D ganha a camada de aterro de projeto e perde o material cortado', () => {
    const p = projetoDemo(), ctx = contexto(p), m = modeloComTerraplenagem(ctx);
    expect(m.unidades[0].codigo).toBe('_aterro');
    // num ponto do platô em corte, o topo cai para a cota do platô
    const [x, y] = [610100, 7795130], s = ctx.sup(x, y);
    expect(s.tipo).toBe('plataforma');
    expect(m.naMalha(x, y).contatos[0]).toBeCloseTo(893, 0);
  });
});
