import { describe, it, expect } from 'vitest';
import { gerarDXFLocacao, lerFundacoesDXF, blocoParaFundacao, fundacaoParaBloco } from '../src/io/dxfImplantacao.js';
import { pontosTopografiaDXF, insercoesDXF, pontosTopografiaTabela } from '../src/io/lerDXF.js';
import { projetoDemo } from '../src/model/demo.js';

describe('DXF de locação com biblioteca de fundações', () => {
  const p = projetoDemo();
  p.implantacao = {
    plataformas: [{ nome: 'Platô 1', pontos: [[610030, 7795060], [610110, 7795060], [610110, 7795140], [610030, 7795140]], cota: 892 }],
    fundacoes: [
      { nome: 'P1', tipo: 'estaca', x: 610050, y: 7795080, d: 0.5, ref: 'projeto', nivel: 1.2, comp: 14 },
      { nome: 'S1', tipo: 'sapata', x: 610090, y: 7795120, B: 2, L: 3, h: 0.7, rot: 30, ref: 'absoluta', nivel: 889.5 },
    ],
  };
  const dxf = gerarDXFLocacao(p);

  it('nomes de bloco ↔ tipo e dimensões', () => {
    expect(blocoParaFundacao('ESTACA_D40')).toEqual({ tipo: 'estaca', d: 0.4 });
    expect(blocoParaFundacao('sapata_150x200')).toEqual({ tipo: 'sapata', B: 1.5, L: 2 });
    expect(blocoParaFundacao('TUBULAO_D80_B160')).toEqual({ tipo: 'tubulao', d: 0.8, db: 1.6 });
    expect(blocoParaFundacao('PORTA')).toBeNull();
    expect(fundacaoParaBloco({ tipo: 'sapata', B: 2, L: 3 })).toBe('SAPATA_200X300');
  });

  it('traz a biblioteca inteira e as fundações lançadas, com atributos', () => {
    expect(dxf).toContain('AC1021');
    const ins = insercoesDXF(dxf);
    expect(ins.filter((i) => i.camada === 'BIBLIOTECA').length).toBeGreaterThanOrEqual(21);
    const s1 = ins.find((i) => i.atributos.NOME === 'S1');
    expect(s1).toMatchObject({ bloco: 'SAPATA_200X300', camada: 'FUNDACOES', rot: 30 });
    expect(s1.atributos).toMatchObject({ REF: 'ABSOLUTA', NIVEL: '889.5', H: '0.7' });
  });

  it('ida e volta: lê de volta só as fundações (a biblioteca fica de fora)', () => {
    const { fundacoes, ignorados } = lerFundacoesDXF(dxf);
    expect(ignorados).toBeGreaterThanOrEqual(21);
    expect(fundacoes).toHaveLength(2);
    expect(fundacoes[0]).toMatchObject({ nome: 'P1', tipo: 'estaca', x: 610050, y: 7795080, d: 0.5, ref: 'projeto', nivel: 1.2, comp: 14 });
    expect(fundacoes[1]).toMatchObject({ nome: 'S1', tipo: 'sapata', B: 2, L: 3, h: 0.7, rot: 30, ref: 'absoluta', nivel: 889.5 });
  });

  it('um bloco copiado da biblioteca para a planta entra como fundação nova', () => {
    // simula o CAD: uma inserção a mais de ESTACA_D30, fora da moldura, com atributos preenchidos
    const extra = ['0', 'INSERT', '8', 'FUNDACOES', '2', 'ESTACA_D30', '10', '610070', '20', '7795100', '30', '0', '66', '1',
      '0', 'ATTRIB', '8', 'FUNDACOES', '10', '0', '20', '0', '40', '0.3', '1', 'P9', '2', 'NOME', '70', '0',
      '0', 'ATTRIB', '8', 'FUNDACOES', '10', '0', '20', '0', '40', '0.2', '1', 'NATURAL', '2', 'REF', '70', '1',
      '0', 'ATTRIB', '8', 'FUNDACOES', '10', '0', '20', '0', '40', '0.2', '1', '2,5', '2', 'NIVEL', '70', '1',
      '0', 'ATTRIB', '8', 'FUNDACOES', '10', '0', '20', '0', '40', '0.2', '1', '9', '2', 'COMP', '70', '1',
      '0', 'SEQEND'].join('\n');
    const txt = dxf.replace(/\n\s*0\nENDSEC\n\s*0\nSECTION\n\s*2\nOBJECTS/, `\n${extra}\n0\nENDSEC\n0\nSECTION\n2\nOBJECTS`);
    const { fundacoes } = lerFundacoesDXF(txt);
    expect(fundacoes.find((f) => f.nome === 'P9')).toMatchObject({ tipo: 'estaca', d: 0.3, ref: 'natural', nivel: 2.5, comp: 9 });
  });
});

describe('topografia', () => {
  it('lê pontos, polilinhas de curva de nível e polilinhas 3D de um DXF', () => {
    const dxf = ['0', 'SECTION', '2', 'ENTITIES',
      '0', 'POINT', '8', 'PONTOS', '10', '100', '20', '200', '30', '851.2',
      '0', 'LWPOLYLINE', '8', 'CURVAS', '90', '2', '70', '0', '38', '850', '10', '0', '20', '0', '10', '20', '20', '0',
      '0', 'POLYLINE', '8', 'CURVAS', '66', '1', '70', '8', '10', '0', '20', '0', '30', '0',
      '0', 'VERTEX', '8', 'CURVAS', '10', '0', '20', '50', '30', '852',
      '0', 'VERTEX', '8', 'CURVAS', '10', '10', '20', '50', '30', '853',
      '0', 'SEQEND',
      '0', 'POINT', '8', 'X', '10', '5', '20', '5', '30', '0',
      '0', 'ENDSEC', '0', 'EOF'].join('\n');
    const { pontos, semCota } = pontosTopografiaDXF(dxf, { passo: 5 });
    expect(pontos).toContainEqual([100, 200, 851.2]);
    expect(pontos.filter((p) => p[2] === 850)).toHaveLength(5); // 0, 5, 10, 15, 20
    expect(pontos).toContainEqual([10, 50, 853]);
    expect(semCota).toBe(1);
  });
  it('lê tabela com e sem cabeçalho', () => {
    expect(pontosTopografiaTabela([['Este', 'Norte', 'Cota'], ['610000,5', '7795000', '890,2'], ['610010', '7795000', '891']]).pontos)
      .toEqual([[610000.5, 7795000, 890.2], [610010, 7795000, 891]]);
    expect(pontosTopografiaTabela([['1', '2', '3'], ['4', '5', 'x']])).toEqual({ pontos: [[1, 2, 3]], ignoradas: 1 });
  });
});
