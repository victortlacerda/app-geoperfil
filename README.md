# GeoPerfil

**Da sondagem SPT ao perfil geotécnico e ao modelo 3D do terreno, direto no navegador.**

Lance os furos na planta, preencha o boletim metro a metro e trace o corte. O GeoPerfil correlaciona as camadas entre os furos, desenha o perfil 2D com hachuras e monta o modelo geológico em 3D. Tudo sai pronto para o projeto: prancha A0 a A3 com vários cortes, planta-chave e carimbo, PDF do perfil em A3, boletim individual em PDF e DXF para o CAD.

**[▶ Abrir o GeoPerfil](https://victortlacerda.github.io/app-geoperfil/)**: grátis, sem cadastro e sem instalar nada. O projeto de exemplo já vem carregado: 10 furos numa encosta de gnaisse, duas sondagens mistas (SPT + rotativa) e matacões, com levantamento topográfico, três platôs, uma torre de 12 pavimentos com subsolo, 50 fundações, três cortes prontos e a prancha com carimbo preenchido, como numa obra. O botão **Exemplo** abre de novo.

[![Testes e deploy](https://github.com/victortlacerda/app-geoperfil/actions/workflows/pages.yml/badge.svg)](https://github.com/victortlacerda/app-geoperfil/actions/workflows/pages.yml)

![Modelo 3D do exemplo aberto no corte A–A', com as camadas interpoladas entre os furos, o platô e o prédio](docs/img/modelo-3d-corte.jpg)

## Por que usar

- **Menos retrabalho no CAD.** O perfil sai com os contatos já interpolados entre os furos, as hachuras, a régua de N-SPT, o NA, as escalas e a legenda. O DXF tem uma layer por material com hatch sólido, cada furo como bloco com atributos e textos no tamanho certo para plotar.
- **Lançamento rápido.** Os metros já aparecem prontos até a profundidade limite. Enter ou Tab pula para o próximo, metro vazio repete a classificação de cima e dá para colar colunas direto do Excel.
- **Coordenadas reais.** UTM SIRGAS 2000 ou latitude/longitude, com mapa de fundo, e exportação para o Google Earth.
- **Visão 3D do subsolo** para apresentar ao cliente e à equipe, a partir dos mesmos dados do perfil.
- **Seus dados ficam com você.** O app roda no navegador e salva o projeto automaticamente no seu computador. Nada é enviado para servidor.

## Como funciona

1. **Planta**: lance os furos por clique, por coordenadas ou importando CSV, XLSX, GeoJSON ou KML.
2. **Boletim**: preencha classificação, descrição e N-SPT de cada metro.
3. **Corte**: trace a linha na planta. O lado em que você clica define quais furos entram.
4. **Entregue**: PDF do perfil em A3, boletim em PDF, DXF, modelo 3D e imagens.

## Planta georreferenciada

Furos e cortes em coordenadas UTM SIRGAS 2000 (fusos 18 a 25 S e 18 a 22 N) ou locais, sobre mapa OpenStreetMap, satélite ou sem mapa. A faixa do corte mostra quais furos entram no perfil, e a ferramenta de medir dá distâncias na hora.

![Planta do exemplo com os 10 furos, os cortes A–A', B–B' e C–C' (faixa do A–A' destacada), os platôs, o prédio e as fundações](docs/img/planta.jpg)

No modo satélite, a mesma planta sobre a imagem aérea (Esri World Imagery):

![Planta do exemplo no modo satélite, com os furos, os cortes, os platôs, o prédio e as fundações sobre a imagem aérea (dados de teste)](docs/img/planta-satelite.jpg)

## Boletim metro a metro

A coluna do furo é desenhada enquanto você digita. O N-SPT pode ser lançado metro a metro ou por golpes a cada 15 cm, com penetração incompleta no formato `30/12`. O gráfico de N-SPT compara todos os furos, e o boletim de cada furo sai em PDF.

![Boletim da sondagem mista SM-01 com a coluna, a tabela metro a metro com REC e RQD e o gráfico de N-SPT](docs/img/boletim.jpg)

## Perfil 2D com contatos interpolados

Camadas de mesma classificação são correlacionadas entre furos vizinhos e ligadas em linha reta. Se um dos furos não informou a origem (classificação secundária), a camada se liga mesmo assim, adota a origem do vizinho e o desenho avisa: tracejado laranja ao lado do furo, asterisco no rótulo e nota na legenda. Uma camada que só existe num furo acunha no meio do vão, e um trecho sem correlação vira transição lateral. Se a interpretação pedir, use **Ajustar contatos**: as alças ◆ movem para os lados as pontas das cunhas e as transições, e a alça ●, que aparece ao passar o mouse num contato, sobe ou desce esse contato entre os furos para mudar a espessura das camadas (nos furos vale o boletim); o ajuste fica salvo no corte e vai junto para o PDF e o DXF. O desenho pode ser **Interpolado** (contatos em linha reta), **Suave** (terreno, NA e contatos em curva, que passam pelos furos sem ultrapassar os valores deles) ou **Degrau** (troca de material no meio do vão), escolhido por corte.

![Perfil 2D do corte A–A' colorido por tipo de solo, com hachuras, régua de N-SPT, NA e legenda](docs/img/perfil-2d.jpg)

### Padrão de prancha

As camadas podem ser coloridas pelo **tipo de solo** ou pela **origem do solo** (aterro, colúvio/tálus, solo residual, rocha alterada, rocha fraturada, rocha sã), como nas pranchas de projeto. Pedregulho e blocos aparecem como matacões em volta do furo, o topo rochoso ganha a marcação em vermelho e as sondagens mistas mostram o N-SPT de um lado e a recuperação (REC %) do outro. Na janela **Desenho…** entram o NA de projeto, as linhas de referência (fundo de escavação, cota de assentamento) e o N-SPT em golpes/30 cm. A tela, o PDF, o DXF e o 3D saem do mesmo desenho.

![Perfil 2D do corte A–A' colorido pela origem do solo, com matacão, topo rochoso, sondagens mistas com REC % e a implantação (dados de teste)](docs/img/perfil-horizonte.jpg)

## Modelo 3D do terreno

Um bloco geológico sólido montado a partir dos furos **e dos perfis 2D**. Ao longo de cada corte, o 3D reproduz o Perfil 2D, inclusive os contatos ajustados à mão: arrastou uma transição no 2D, o 3D acompanha. Entre os cortes, a cota do terreno, a espessura de cada camada e o NA são interpolados a partir das sondagens. O bloco abre no alinhamento do corte ativo e mostra os furos e o N-SPT na face. Os botões **Ver no 3D** (no Perfil 2D) e **Ajustar contatos no 2D** (no 3D) levam de uma aba à outra.

| Bloco inteiro | Face do corte A–A' |
|---|---|
| ![Bloco geológico inteiro sobre a topografia, com grama no topo, o prédio e as camadas nas paredes](docs/img/modelo-3d-bloco.jpg) | ![Face do corte A–A' com os furos SP-01, SP-04, SM-02 e SM-01](docs/img/modelo-3d-face.jpg) |

Também tem exagero vertical, raio-X para ver os furos por dentro e transparência e visibilidade por classificação. Há ainda régua de cotas, coordenadas e norte, e o NA de projeto e as linhas de referência (como o fundo de escavação) aparecem como planos dentro do bloco. Passando o mouse, aparecem a camada e a cota daquele ponto, e a vista pode ser salva em imagem.

## Implantação: terraplenagem, prédio e fundações

A aba **Implantação** leva o projeto para cima do terreno investigado:

- **Terreno natural**: pelas cotas das bocas dos furos ou por topografia importada (CSV, XLSX ou DXF com pontos, curvas de nível em polilinha 3D e 3DFACE), triangulada.
- **Terraplenagem**: platôs desenhados na planta ou lançados por coordenadas, cada um com cota e taludes de corte e de aterro (H por 1 V). O app calcula os volumes de corte, aterro e escavação do subsolo, o saldo e o material escavado por camada, e desenha o mapa de corte e aterro na planta. Os volumes conferem com o cálculo analítico (tronco de pirâmide com cantos arredondados) com diferença menor que 0,5%.
- **Prédio**: polígono ou retângulo, cota do térreo, número de andares (ou altura total) e subsolos, que entram na escavação.
- **Fundações**: estacas, sapatas e tubulões por tabela, por clique na planta ou pela ida e volta do CAD. O DXF de locação traz a planta em coordenadas reais e uma biblioteca de blocos com atributos (nome, referência, nível, comprimento ou cota da ponta); copiados para o lugar de cada fundação e importados de volta, viram a tabela. O nível pode ser cota absoluta ou profundidade a partir do terreno natural ou do terreno de projeto. Para cada fundação, o app mostra o topo, a base, o furo mais próximo e as camadas atravessadas.
- **Etapas**: terreno natural, sondagens, terraplenagem, fundações e prédio ligam e desligam no 3D, no Perfil 2D e na prancha (botão **Etapas** nas barras do 3D e do Perfil).

| Aba Implantação | Mapa de corte e aterro na planta |
|---|---|
| ![Aba Implantação do exemplo: topografia, três platôs, prédio, volumes por material e fundações](docs/img/implantacao.jpg) | ![Planta com os três platôs, o prédio, as fundações e o mapa de corte (vermelho) e aterro (verde)](docs/img/implantacao-planta.jpg) |

| 3D aberto no corte C–C' | Perfil C–C' pelos três platôs |
|---|---|
| ![Modelo 3D aberto no corte C–C', com os degraus de terraplenagem, a torre de 12 pavimentos e os furos](docs/img/implantacao-3d.jpg) | ![Perfil C–C' com o estacionamento, o platô do edifício e o de lazer, corte e aterro hachurados, subsolo, estacas e tubulão](docs/img/implantacao-perfil.jpg) |

### Exemplo de implantação

O projeto **Exemplo** foi montado para usar todas as funcionalidades, como um projeto real:

- **Investigação**: 10 furos em UTM SIRGAS 2000 (fuso 23S), dois mistos (SPT + rotativa, com REC e RQD), matacões e critérios de parada.
- **Cortes**: A–A' e B–B' no modo Suave (o A–A' com dois contatos ajustados à mão) e C–C' no modo Interpolado.
- **Desenho**: NA de projeto na cota 888,00, linha de referência no piso do subsolo (890,00) e carimbo da prancha preenchido, com duas revisões.

- **Topografia**: levantamento com 2.352 pontos cotados (malha de 5 m) que passa exatamente pelas bocas dos furos, com um talvegue raso a leste.
- **Três platôs em degraus**, com taludes de corte 1 H : 1 V e de aterro 1,5 H : 1 V: estacionamento na cota 887,50, platô do edifício na 893,00 e área de lazer na 902,00.
- **Torre A**, de 12 pavimentos, com térreo na cota 893,00 e 1 subsolo (piso na 890,00).
- **50 fundações**, nas três referências de cota:
  - sob a torre, um pilar a cada ~8,3 × 8,0 m: 40 estacas hélice contínua (Ø 50 cm × 12 m na periferia e Ø 60 cm × 14 m no miolo), com topo 0,80 m abaixo do piso do subsolo, e 2 tubulões no núcleo, com a ponta na cota 880,50;
  - 4 sapatas de 1,5 × 1,5 m na guarita, com base a 1,5 m do platô;
  - 2 sapatas giradas no abrigo de gás, fora dos platôs, com base a 1,0 m do terreno natural;
  - 2 tubulões sob o reservatório, com topo (901,50) e ponta (894,50) em cota absoluta.
- **Corte C–C'**, no sentido da encosta, atravessando os três platôs.

Para testar a importação e a ida e volta pelo CAD, os mesmos dados estão em [`docs/exemplos`](docs/exemplos): [`topografia-pontos.csv`](docs/exemplos/topografia-pontos.csv) (x; y; z), [`levantamento-topografico.dxf`](docs/exemplos/levantamento-topografico.dxf) (curvas de nível de 1 m, mestras a cada 5 m), [`locacao-fundacoes.dxf`](docs/exemplos/locacao-fundacoes.dxf) (planta de locação com os blocos das fundações e a biblioteca) e [`encosta-de-gnaisse.geoperfil.json`](docs/exemplos/encosta-de-gnaisse.geoperfil.json) (o projeto inteiro, para o botão **Abrir**). Eles são gerados a partir do exemplo do app por `node scripts/exemplos-implantacao.mjs`.

![Curvas de nível do levantamento-topografico.dxf com a planta de locação por cima: platôs, prédio, estacas, sapatas, tubulões, cortes e a biblioteca de blocos](docs/img/implantacao-dxf.jpg)

## Pronto para entregar

### Prancha de perfis (A0 a A3)

O botão **Prancha** monta a folha com os cortes escolhidos, todos na mesma escala (a maior que couber no formato), com planta-chave, legenda, notas e carimbo com tabela de revisões. A implantação entra nos perfis e na planta-chave, recortada no quadro de cada perfil. Os dados do carimbo ficam salvos no projeto. Sai em PDF e em DXF.

![Prancha A2 com os perfis A–A', B–B' e C–C', planta-chave, notas, legenda e carimbo (dados de teste)](docs/img/prancha-a2.jpg)

### Perfil, boletim e DXF

| PDF do perfil em A3 | Boletim de sondagem em PDF |
|---|---|
| ![PDF do perfil A–A' em A3 com a implantação, escalas, legenda e carimbo](docs/img/pdf-perfil-a3.jpg) | ![Boletim da sondagem SM-01 em PDF](docs/img/pdf-boletim.jpg) |

**PDF do perfil em A3**: escalas horizontal e vertical padronizadas, exagero vertical, escala gráfica, legenda e carimbo.

**Boletim em PDF**: perfil do furo com hachuras, classificação e descrição, N-SPT, gráfico, NA e critério de parada.

**DXF para o CAD** (AutoCAD 2007): perfil no mesmo layout e nas mesmas escalas do PDF, uma layer por material com hatch sólido, contatos em polilinha, cada furo como bloco com atributos (nome, N-SPT e REC de cada metro), textos em ROMANS com acentos e a planta de locação.

![Perfil A–A' em DXF aberto num visualizador de CAD](docs/img/dxf-perfil.jpg)

## Formatos

| Entrada | Saída |
|---|---|
| CSV e XLSX (furos, camadas e N-SPT, inclusive com abas separadas) | DXF 2007 (perfil e planta, ou prancha) |
| GeoJSON e KML (pontos) | PDF da prancha (A0 a A3), do perfil (A3) e do boletim |
| Projeto GeoPerfil (JSON) | GeoJSON e KML (Google Earth), projeto em JSON, imagem do modelo 3D |

A importação reconhece os cabeçalhos `furo, x, y, lat, lon, cota, na, prof_total, parada, de, ate, primario, secundario, descricao, prof, nspt, rec, rqd`. Um furo com REC na planilha entra como sondagem mista, e os trechos de rotativa usam a classificação primária ROC (rocha) com a secundária dizendo o grau (alterada, fraturada, sã ou matacão). Modelos de CSV e XLSX podem ser baixados dentro do app.

## Desenvolvimento

Feito em JavaScript com Vite, three.js, Leaflet, proj4 e jsPDF. As funções de cálculo (correlação de camadas, interpolação, escalas, DXF) são separadas da interface e cobertas por 174 testes automatizados (Vitest).

```bash
npm install
npm run dev      # servidor local
npm test         # testes
npm run build    # gera dist/
```

A cada push na `main`, o GitHub Actions roda os testes e publica o site no GitHub Pages.

<details>
<summary>Estrutura do código e formato do projeto</summary>

```
src/
  main.js          ligação entre estado, vistas e ações
  store.js         estado do projeto, desfazer/refazer, salvamento automático
  model/           catálogo de solos, modelo de dados e arquivo de projeto
  geo/             corte, perfil 2D (correlação), modelo em bloco 3D, coordenadas,
                   implantação (superfície de projeto, volumes, fundações) e contexto comum
  views/           planta, boletim, perfil 2D, modelo 3D e implantação
  io/              CSV/XLSX, DXF (escrita e leitura), PDFs, GeoJSON/KML, hachuras, escalas
  styles/
tests/             testes unitários
scripts/           gera os arquivos de exemplo da implantação (docs/exemplos)
docs/              prints do README e arquivos de exemplo
```

Tudo em metros. `x` = Leste e `y` = Norte (UTM SIRGAS 2000 no fuso `fusoUTM` quando `crs` = `utm`, coordenadas locais quando `crs` = `local`). `metros` guarda só o que foi digitado, e o metro *m* vai de *m − 1* a *m*. Classificação vazia repete a de cima, e as camadas são calculadas a partir disso.

```json
{
  "version": 2,
  "projeto": { "nome": "Obra X", "crs": "utm", "fusoUTM": "23S", "fundo": "mapa", "modoSPT": "metro" },
  "cores": { "ARE": "#97C459" },
  "furos": [{ "id": "…", "nome": "SP-01", "x": 333040, "y": 7394000, "cota": 842.5, "na": 3.2,
              "profTotal": 15, "parada": "imp_percussao",
              "metros": [{ "m": 1, "codigo": "ARGS", "origem": "ATR", "desc": "Argila siltosa marrom", "spt": "3" },
                         { "m": 2, "spt": "4" },
                         { "m": 3, "codigo": "ARE", "golpes": ["5", "6", "7"] }] }],
  "cortes": [{ "id": "…", "nome": "A–A'", "p1": [333020, 7393985], "p2": [333220, 7394005], "lado": 1, "faixa": 40 }],
  "implantacao": {
    "topografia": { "pontos": [[333030, 7393990, 841.8]], "origem": "levantamento.dxf" },
    "plataformas": [{ "id": "…", "nome": "Platô 1", "pontos": [[333050, 7393990], [333110, 7393990], [333110, 7394040]], "cota": 840, "taludeCorte": 1, "taludeAterro": 1.5 }],
    "predio": { "nome": "Edifício", "pontos": [[333060, 7394000], [333100, 7394000], [333100, 7394030]], "cotaTerreo": 840, "andares": 10, "peDireito": 3, "subsolos": 1, "peDireitoSubsolo": 3 },
    "fundacoes": [{ "id": "…", "nome": "E1", "tipo": "estaca", "x": 333070, "y": 7394010, "d": 0.5, "ref": "projeto", "nivel": 1, "comp": 14 }],
    "etapas": { "terreno": true, "sondagens": true, "terraplenagem": true, "fundacoes": true, "predio": true }
  }
}
```

`ref` da fundação: `absoluta` (o nível é cota), `natural` ou `projeto` (o nível é profundidade a partir do terreno natural ou do de projeto). Sapata: `B`, `L`, `h` e o nível é o da base; estaca e tubulão (`d`, `db` da base alargada): o nível é o topo e a ponta sai de `comp` ou `cotaPonta`.

</details>

## Roadmap

- [x] Fase 0 — Fundação (Vite, módulos, store, desfazer/refazer, testes, deploy)
- [x] Fase 1 — Correções e modelo de dados v2
- [x] Fase 2 — Boletim metro a metro e boletim em PDF
- [x] Fase 3 — Planta georreferenciada (Leaflet, UTM SIRGAS 2000, GeoJSON/KML)
- [x] Fase 4 — Perfil 2D v2 (contatos interpolados, ajuste manual, PDF A3 com carimbo, DXF)
- [x] Fase 5 — Modelo 3D com three.js (bloco geológico interpolado, ligado ao Perfil 2D, corte no alinhamento do corte ativo)
- [x] Fase 5b — Padrão de prancha (cores por horizonte, blocos, topo rochoso, sondagem mista, NA de projeto, DXF 2007 com blocos e atributos, prancha A0–A3)
- [ ] Fase 6 — Classificação SUCS e integração com os apps de fundações
- [x] Fase 7 — Implantação: terraplenagem (platôs, taludes, topografia importada, volumes de corte e aterro), prédio no 3D (andares ou altura), fundações (estacas e sapatas por tabela ou por blocos posicionados no DXF, cota absoluta ou relativa ao terreno) e etapas que se ligam e desligam no 3D, no 2D e na prancha
- [ ] Fase 8 — Celular: layout e gestos de toque, boletim metro a metro em campo, furo lançado pelo GPS, foto da caixa de testemunho, app instalável que funciona sem internet e compartilhamento de PDF/DXF pelo celular
