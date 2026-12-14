// Contexto geotécnico do projeto, compartilhado por planta, Implantação, Perfil 2D e 3D:
// modelo em bloco (furos + perfis 2D), terreno natural (topografia quando houver),
// superfície de projeto e volumes. Recalculado só quando o projeto muda (o store
// troca o objeto a cada alteração, então a referência basta como chave).
import { modeloBloco } from './bloco3d.js';
import { implantacaoPadrao, criarTIN, superficieProjeto, volumes as calcVolumes, cotasFundacao, eixoDoCorte, amostrarPerfil, trechosNoCorte, alturaPredio, cotaFundoSubsolo } from './implantacao.js';
import { ATERRO_PROJETO } from '../model/catalogo.js';

let ultimo = null;

export function contexto(doc) {
  if (ultimo && ultimo.doc === doc) return ultimo.ctx;
  const impl = implantacaoPadrao(doc.implantacao || {});
  const porHorizonte = doc.projeto?.estilo?.cor === 'horizonte';
  // reaproveita o modelo e a TIN quando só a implantação de projeto mudou
  const chaveModelo = [doc.furos, doc.cortes, porHorizonte, doc.implantacao?.topografia, extrasChave(impl)];
  const reusa = ultimo && chaveModelo.every((v, i) => v === ultimo.chaveModelo[i]);
  const tin = reusa ? ultimo.ctx.tin : (impl.topografia.pontos.length >= 3 ? criarTIN(impl.topografia.pontos) : null);
  const extras = [
    ...impl.plataformas.flatMap((p) => p.pontos), ...(impl.predio?.pontos || []), ...impl.fundacoes.map((f) => [f.x, f.y]),
    ...(tin ? [[tin.caixa.x0, tin.caixa.y0], [tin.caixa.x1, tin.caixa.y1]] : []),
  ];
  const modelo = reusa ? ultimo.ctx.modelo : modeloBloco(doc.furos, { cortes: doc.cortes, porHorizonte, terreno: tin ? tin.z : null, extras });

  // terreno natural: topografia (exata) ou o topo do modelo dos furos (na malha)
  const zNat = tin ? tin.z : modelo ? (x, y) => modelo.naMalha(x, y).contatos[0] : () => 0;
  const sup = superficieProjeto(impl, zNat);
  const zProj = (x, y) => sup(x, y).z;
  /** Camadas na vertical de (x, y), coerentes com o terreno natural usado. */
  const camadas = modelo ? (x, y) => {
    const c = modelo.naMalha(x, y).contatos, d = zNat(x, y) - c[0];
    return { contatos: d ? c.map((v) => v + d) : c, unidades: modelo.unidades.map((u) => u.codigo) };
  } : null;
  let vols = null;
  const ctx = {
    doc, impl, tin, modelo, zNat, sup, zProj, camadas,
    /** Volumes de corte e aterro (calculados na primeira vez que alguém pede). */
    volumes: () => (vols ??= calcVolumes(impl, zNat, { camadas })),
    cotasFundacao: (f) => cotasFundacao(f, zNat, zProj),
    temImplantacao: impl.plataformas.length > 0 || !!impl.predio || impl.fundacoes.length > 0,
  };
  ultimo = { doc, ctx, chaveModelo };
  return ctx;
}

// o domínio do bloco depende de onde estão platôs, prédio e fundações
const extrasChave = (impl) => JSON.stringify([impl.plataformas.map((p) => p.pontos), impl.predio?.pontos, impl.fundacoes.map((f) => [f.x, f.y])]);

/**
 * Modelo em bloco com a terraplenagem (e a escavação do subsolo) aplicada:
 * as camadas acima da superfície de projeto saem (corte) e entra uma unidade
 * "aterro de projeto" entre o terreno natural e a superfície (aterro).
 * @param ctx contexto(doc)
 * @param opcoes.subsolo escava o subsolo do prédio
 */
export function modeloComTerraplenagem(ctx, { terraplenagem = true, subsolo = true } = {}) {
  const m = ctx.modelo;
  if (!m) return null;
  const impl = terraplenagem ? ctx.impl : { ...ctx.impl, plataformas: [] };
  const sup = superficieProjeto(impl, ctx.zNat, { subsolo });
  const mexe = impl.plataformas.length || (subsolo && impl.predio?.subsolos);
  if (!mexe) return m;
  const ajustar = (x, y, c) => {
    const s = sup(x, y), z = c[0] + (s.z - s.zn); // a variação de projeto aplicada ao terreno do modelo
    return [z, Math.min(c[0], z), ...c.slice(1).map((v) => Math.min(v, z))];
  };
  const N = m.contatos[0].length, nC = m.contatos.length;
  const contatos = Array.from({ length: nC + 1 }, () => new Float64Array(N));
  for (let j = 0; j <= m.ny; j++) for (let i = 0; i <= m.nx; i++) {
    const k = j * (m.nx + 1) + i;
    const c = ajustar(m.xs[i], m.ys[j], m.contatos.map((a) => a[k]));
    c.forEach((v, u) => { contatos[u][k] = v; });
  }
  const comNA = (p, c) => ({ contatos: c, na: p.na === null ? null : Math.min(p.na, c[0]) });
  return {
    ...m,
    unidades: [{ codigo: ATERRO_PROJETO, origem: '' }, ...m.unidades],
    contatos,
    pontual: (x, y) => { const p = m.pontual(x, y); return comNA(p, ajustar(x, y, p.contatos)); },
    naMalha: (x, y) => { const p = m.naMalha(x, y); return comNA(p, ajustar(x, y, p.contatos)); },
    terraplenado: true,
  };
}

/**
 * Implantação vista no corte, para o Perfil 2D, o PDF, o DXF e a prancha (só as etapas ligadas).
 * Distâncias ao longo do corte, contadas do primeiro furo, como no desenho do perfil.
 * Sem topografia, o terreno natural do corte é a linha do perfil (geo.terreno), para o corte e o
 * aterro baterem com o desenho das camadas.
 * @returns null | { perfil: [[d, zNat, zProj, tipo]], topografia, fundacoes: [...], predio: [...] }
 */
export function implantacaoNoCorte(doc, corte, bhs, geo) {
  if (!doc || !corte || !bhs?.length) return null;
  const bruto = doc.implantacao;
  if (!bruto || !(bruto.plataformas?.length || bruto.predio || bruto.fundacoes?.length)) return null;
  const ctx = contexto(doc), impl = ctx.impl, et = impl.etapas;
  const comTerra = et.terraplenagem && impl.plataformas.length;
  const comSub = et.predio && impl.predio?.subsolos > 0;
  const comFund = et.fundacoes && impl.fundacoes.length;
  const comPredio = et.predio && impl.predio;
  if (!comTerra && !comSub && !comFund && !comPredio) return null;
  const [ax, ay] = corte.p1, [bx, by] = corte.p2, L = Math.hypot(bx - ax, by - ay) || 1;
  const t0 = ((bhs[0].x - ax) * (bx - ax) + (bhs[0].y - ay) * (by - ay)) / L;
  const eixo = eixoDoCorte(corte, t0);
  const total = geo?.totDist ?? bhs.at(-1).dist;
  const d0 = Math.min(-t0, -0.25 * total - 10), d1 = Math.max(L - t0, total * 1.25 + 10);
  const out = { topografia: !!ctx.tin, perfil: [], fundacoes: [], predio: [] };

  if (comTerra || comSub) {
    let zNat = ctx.zNat;
    if (!ctx.tin && geo?.terreno?.length > 1) {
      const t = geo.terreno;
      const interp = (d) => {
        if (d <= t[0][0]) return t[0][1];
        for (let k = 1; k < t.length; k++) if (d <= t[k][0]) { const [da, ca] = t[k - 1], [db, cb] = t[k]; return ca + ((cb - ca) * (d - da)) / (db - da || 1); }
        return t.at(-1)[1];
      };
      zNat = (x, y) => interp(eixo.distancia(x, y));
    }
    const sup = superficieProjeto(comTerra ? impl : { ...impl, plataformas: [] }, zNat, { subsolo: comSub });
    out.perfil = amostrarPerfil(eixo, sup, d0, d1, Math.min(1200, Math.max(200, Math.round((d1 - d0) * 2))));
    if (!out.perfil.some(([, zn, zp]) => Math.abs(zp - zn) > 1e-3)) out.perfil = [];
  }
  if (comFund) {
    impl.fundacoes.forEach((f) => {
      if (corte.faixa !== null && corte.faixa !== undefined && eixo.afastamento(f.x, f.y) > corte.faixa + 1e-9) return;
      const { topo, base } = ctx.cotasFundacao(f);
      if (!(topo > base)) return;
      out.fundacoes.push({ nome: f.nome, tipo: f.tipo, d: eixo.distancia(f.x, f.y), larg: f.tipo === 'sapata' ? f.B : f.d, db: f.tipo === 'tubulao' ? (f.db ?? f.d * 2) : null, topo, base });
    });
  }
  if (comPredio) {
    const p = impl.predio;
    trechosNoCorte(p.pontos, eixo, d0, d1).forEach(([a, b]) => out.predio.push({
      nome: p.nome, d0: a, d1: b, terreo: p.cotaTerreo, topo: p.cotaTerreo + alturaPredio(p), fundo: comSub ? cotaFundoSubsolo(p) : null,
    }));
  }
  return out.perfil.length || out.fundacoes.length || out.predio.length ? out : null;
}
