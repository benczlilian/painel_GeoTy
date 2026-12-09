/* Seção «Fricção × telemetria»: cruza os episódios consolidados de fricção com a telemetria
   (JavaScript do Story Map e PostHog). Usa os mesmos filtros do topo e o mesmo estilo de gráficos.
   Dados: data/friccao_telemetria.js (window.FRIC_TEL) + data/dados.js (window.DADOS). */
(function () {
  "use strict";
  const D = window.DADOS, F = window.FRIC_TEL, G = window.Graf;
  const sec = document.getElementById("friccao-telemetria");
  if (!sec) return;
  if (!D || !F || !G) { sec.hidden = true; return; }
  const { h, s, txt, nf, pf } = G;

  const DISP = [
    { chave: "desktop", rotulo: "Desktop", classe: "desktop", curto: "D" },
    { chave: "smartphone", rotulo: "Smartphone", classe: "smartphone", curto: "S" },
  ];
  const TAREFAS = [
    { chave: "T1", rotulo: "T1 · Paranaguá", esperado: "zoom", rotEsp: "botões de zoom" },
    { chave: "T2", rotulo: "T2 · Imagem", esperado: "imagens", rotEsp: "abrir a imagem" },
    { chave: "T3", rotulo: "T3 · Reservatório", esperado: "modo", rotEsp: "Ver mapa / Ver história" },
    { chave: "T4", rotulo: "T4 · Mapa de 1927", esperado: "camadas", rotEsp: "camadas" },
    { chave: "T5", rotulo: "T5 · Parques e rios", esperado: "modo", rotEsp: "Ver mapa / Ver história" },
    { chave: "T6", rotulo: "T6 · Áudio", esperado: "audio", rotEsp: "áudio" },
  ];
  const ROT_TAREFA = Object.assign(Object.fromEntries(TAREFAS.map((t) => [t.chave, t.rotulo])), { fora_de_tarefa: "Fora de tarefa", indeterminada: "Tarefa indeterminada" });
  const ACOES = ["zoom", "modo", "camadas", "imagens", "pins", "mapa", "audio"];

  const REL = F.relacoes;
  const REL_INFO = {
    "corroborou": { rotulo: "Corroborou", grupo: "apoio", expl: "o registro confirma o obstáculo descrito (por exemplo, nenhuma alternância de camada na T4 ou pins acionados repetidamente sem resposta)." },
    "complementou": { rotulo: "Complementou", grupo: "apoio", expl: "há ações relevantes no intervalo da fala, que mostram o que a pessoa fez enquanto enfrentava o obstáculo." },
    "contextualizou": { rotulo: "Contextualizou", grupo: "contexto", expl: "há ações relevantes na mesma tarefa, mas sem horário que as ligue à fala." },
    "contrariou": { rotulo: "Contrariou", grupo: "contexto", expl: "o registro contradiz parte do relato (revisão manual)." },
    "sem eventos relevantes no intervalo": { rotulo: "Sem eventos no intervalo", grupo: "nao", expl: "a fonte cobria a ação, mas nada foi registrado no intervalo; não prova que a pessoa não tentou por gesto." },
    "sem ação instrumentada correspondente": { rotulo: "Ação não instrumentada", grupo: "nao", expl: "o obstáculo envolve rolagem, gesto, leitura ou enunciado, que a telemetria não registra." },
    "sem vínculo temporal": { rotulo: "Sem vínculo temporal", grupo: "nao", expl: "o relógio da sessão só foi alinhado pelo início anotado no roteiro (±60 s) ou o trecho ficou fora da cobertura; serve apenas como contexto amplo." },
    "sem cobertura da fonte necessária": { rotulo: "Sem cobertura da fonte", grupo: "nao", expl: "a fonte que registraria a ação (JS ou PostHog) não cobriu a sessão." },
  };
  const GRUPOS = [
    { chave: "apoio", rotulo: "Telemetria apoia", detalhe: "corroborou ou complementou" },
    { chave: "contexto", rotulo: "Só contexto", detalhe: "contextualizou" },
    { chave: "nao", rotulo: "Telemetria não informa", detalhe: "sem eventos no intervalo, ação não instrumentada, sem vínculo temporal ou sem cobertura" },
  ];
  const grupoDe = (e) => REL_INFO[REL[e.rel]].grupo;
  const HEUR = Object.keys(F.heuristicas);
  const VINC = new Set(["v", "m", "n"]);

  const EP = F.ep.map((r) => ({ id: r[0], s: r[1], t: r[2], p: r[3], imp: r[4], rel: r[5], sust: r[6], obst: r[7], otel: r[8] }));
  const SEQ = F.seq.map((r) => ({ s: r[0], hs: r[1], st: r[2], n: r[3] }));
  const porId = Object.fromEntries(D.sessoes.map((x) => [x.id, x]));

  const pct = (n, N) => (N ? pf.format(n / N) : "—");
  const frac = (n, N) => `${pct(n, N)} · ${n}/${N}`;
  const minusc = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  function quantil(arr, q) {
    const a = arr.filter((v) => v !== null && v !== undefined && !Number.isNaN(v)).sort((x, y) => x - y);
    if (!a.length) return null;
    const pos = (a.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return a[lo] + (a[hi] - a[lo]) * (pos - lo);
  }
  const mediana = (a) => quantil(a, 0.5);
  function postos(v) {
    const idx = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]);
    const r = new Array(v.length);
    for (let i = 0; i < idx.length;) {
      let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
      for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return r;
  }
  function spearman(x, y) {
    if (x.length < 4) return null;
    const rx = postos(x), ry = postos(y), n = x.length;
    const mx = rx.reduce((a, b) => a + b, 0) / n, my = ry.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxy += (rx[i] - mx) * (ry[i] - my); sxx += (rx[i] - mx) ** 2; syy += (ry[i] - my) ** 2; }
    return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
  }
  const rhoTxt = (r) => (r === null ? "—" : `ρ = ${r.toFixed(2).replace(".", ",")}`);

  /* ---------- tooltip (mesmo comportamento dos gráficos do painel) ---------- */
  function ligarTip(g, conteudo, rotulo) {
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "img");
    g.setAttribute("aria-label", rotulo);
    g.addEventListener("pointermove", (e) => G.mostrar(conteudo(), e.clientX, e.clientY));
    g.addEventListener("pointerleave", G.esconder);
    g.addEventListener("focus", () => { const r = g.getBoundingClientRect(); G.mostrar(conteudo(), r.right, r.top); });
    g.addEventListener("click", (e) => { e.stopPropagation(); const r = g.getBoundingClientRect(); G.mostrar(conteudo(), Math.min(r.right, window.innerWidth - 20), r.top); });
    g.addEventListener("blur", G.esconder);
  }

  /* ---------- recorte (mesmos filtros do topo) ---------- */
  function filtro() {
    const d = document.querySelector('input[name="disp"]:checked');
    const a = document.querySelector('input[name="amostra"]:checked');
    return { disp: d ? d.value : "ambos", amostra: a ? a.value : "elegível" };
  }
  function recorte() {
    const f = filtro();
    const sess = D.sessoes.filter((x) => (f.amostra === "todas" || x.amostra === "elegível") && (f.disp === "ambos" || x.disp === f.disp));
    const ids = new Set(sess.map((x) => x.id));
    const comDisp = (o) => Object.assign({ disp: porId[o.s].disp }, o);
    const E = EP.filter((e) => ids.has(e.s)).map(comDisp);
    const Q = SEQ.filter((q) => ids.has(q.s)).map(comDisp);
    const T = D.tarefas.filter((t) => ids.has(t.s)).map(comDisp);
    const series = DISP.filter((d) => f.disp === "ambos" || d.chave === f.disp);
    return { f, sess, E, Q, T, series, por: (lista, d) => lista.filter((x) => x.disp === d) };
  }
  const contaGrupos = (E) => { const c = { apoio: 0, contexto: 0, nao: 0 }; E.forEach((e) => { c[grupoDe(e)] += 1; }); return c; };
  const contaRel = (E) => { const c = REL.map(() => 0); E.forEach((e) => { c[e.rel] += 1; }); return c; };

  /* ---------- legenda própria (cor cheia × clara × cinza) ---------- */
  function legendaGrupos(fig, series) {
    const l = h("div", { class: "legenda" }, fig);
    for (const se of series) {
      for (const [gr, cls] of [["apoio", `fill-${se.classe}`], ["contexto", `fill-${se.classe}-claro`]]) {
        const it = h("span", {}, l);
        const sv = s("svg", { width: 14, height: 10, "aria-hidden": "true" }, it);
        s("rect", { x: 1, y: 1, width: 12, height: 8, rx: 2, class: cls }, sv);
        it.appendChild(document.createTextNode(`${se.rotulo}: ${minusc(GRUPOS.find((g) => g.chave === gr).rotulo)}`));
      }
    }
    const it = h("span", {}, l);
    const sv = s("svg", { width: 14, height: 10, "aria-hidden": "true" }, it);
    s("rect", { x: 1, y: 1, width: 12, height: 8, rx: 2, class: "fill-sem-info" }, sv);
    it.appendChild(document.createTextNode("telemetria não informa"));
    return l;
  }

  /* ---------- barra empilhada em 100% (apoio · contexto · não informa) ---------- */
  function empilhado(corpo, o) {
    const W = Math.max(300, corpo.clientWidth || 600);
    const nS = o.series.length;
    const barra = nS > 1 ? 10 : 14, folga = 2, pad = 8;
    const linhaH = nS * barra + (nS - 1) * folga + pad * 2;
    const esq = Math.min(Math.max(60, Math.max(...o.linhas.map((l) => String(l.rotulo).length * 12 * 0.56)) + 12), W * (o.fracRotulo || 0.46));
    const dir = 104, topo = 4, base = 22;
    const H = topo + o.linhas.length * linhaH + base;
    const pw = W - esq - dir;
    const x = (v) => esq + v * pw;
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "group", "aria-label": o.aria || "" }, corpo);
    const gE = s("g", { class: "eixo" }, svg);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      s("line", { x1: x(t), x2: x(t), y1: topo, y2: H - base + 4, class: "grade-linha" }, gE);
      txt(gE, x(t), H - 6, pf.format(t), { "text-anchor": "middle" });
    }
    s("line", { x1: esq, x2: esq, y1: topo, y2: H - base + 4, class: "base-linha" }, svg);
    o.linhas.forEach((l, i) => {
      const y0 = topo + i * linhaH;
      const maxc = Math.floor((esq - 10) / (12 * 0.56));
      const rot = l.rotulo.length <= maxc ? l.rotulo : l.rotulo.slice(0, Math.max(1, maxc - 1)).trimEnd() + "…";
      const r = txt(svg, esq - 8, y0 + linhaH / 2 + 4, rot, { "text-anchor": "end" });
      if (l.rotuloLongo) { const tt = s("title", {}, r); tt.textContent = l.rotuloLongo; }
      o.series.forEach((se, j) => {
        const val = o.valor(l, se);
        const y = y0 + pad + j * (barra + folga);
        const g = s("g", { class: "marca" }, svg);
        s("rect", { x: esq, y: y - folga / 2, width: pw + dir, height: barra + folga, class: "alvo" }, g);
        if (!val || !val.N) { txt(g, esq + 4, y + barra - 1, "sem episódios", { class: "rotulo" }); return; }
        let acc = 0;
        for (const gr of GRUPOS) {
          const n = val.grupos[gr.chave];
          if (!n) continue;
          const w = (n / val.N) * pw;
          const cls = gr.chave === "apoio" ? `fill-${se.classe}` : gr.chave === "contexto" ? `fill-${se.classe}-claro` : "fill-sem-info";
          s("rect", { x: esq + acc + 0.5, y, width: Math.max(0, w - 1), height: barra, rx: 2, class: `pintura ${cls}` }, g);
          acc += w;
        }
        txt(g, x(1) + 6, y + barra - 1, val.texto, { class: "rotulo" });
        ligarTip(g, () => val.tip, `${l.rotuloLongo || l.rotulo}, ${se.rotulo}: ${val.texto}`);
      });
    });
    return svg;
  }

  /* ---------- 0. síntese ---------- */
  function sintese(R) {
    const box = document.getElementById("ft-sintese");
    box.replaceChildren();
    h("h3", {}, box, "O que o cruzamento mostra neste recorte");
    const ul = h("ul", {}, box);
    const item = (t) => { if (t) h("li", {}, ul, t); };
    const gTot = contaGrupos(R.E), N = R.E.length;
    const rTot = contaRel(R.E);
    if (!N) { item("Nenhum episódio no recorte."); return; }
    item(`Telemetria apoia ${frac(gTot.apoio, N)} dos episódios de fricção (corroborou ${rTot[0]}, complementou ${rTot[1]}); em ${frac(gTot.contexto, N)} dá só contexto; em ${frac(gTot.nao, N)} não informa. Ela qualifica a fricção relatada na fala, mas não a substitui.`);
    const motivos = [4, 5, 6, 7].map((i) => ({ i, n: rTot[i] })).filter((m) => m.n).sort((a, b) => b.n - a.n);
    if (motivos.length) item(`Quando não informa, os motivos são: ${motivos.map((m) => `${minusc(REL_INFO[REL[m.i]].rotulo)} (${m.n})`).join(", ")}. Falta de vínculo temporal é limite do alinhamento dos relógios, não ausência de ação.`);
    if (R.series.length === 2) {
      const [d, sm] = R.series.map((se) => { const E = R.por(R.E, se.chave); return { E, g: contaGrupos(E), sv: E.filter((e) => e.rel === 6).length }; });
      const pesa = sm.E.length && d.E.length && sm.sv / sm.E.length > d.sv / d.E.length;
      item(`Por dispositivo: apoio em ${frac(d.g.apoio, d.E.length)} no desktop e ${frac(sm.g.apoio, sm.E.length)} no smartphone.${pesa ? ` «Sem vínculo temporal» pesa mais no smartphone (${pct(sm.sv, sm.E.length)} contra ${pct(d.sv, d.E.length)} no desktop); no consolidado, o alinhamento fala × ação por âncoras foi possível em 16 de 30 sessões de celular e em 21 de 30 de desktop.` : ""}`);
    }
    // padrões mais e menos visíveis
    const porP = {};
    R.E.forEach((e) => { (porP[e.p] = porP[e.p] || []).push(e); });
    const lista = Object.entries(porP).filter(([, E]) => E.length >= 8).map(([p, E]) => ({ p, N: E.length, a: contaGrupos(E).apoio }));
    const vis = lista.filter((x) => x.N >= 15).sort((a, b) => b.a / b.N - a.a / a.N).slice(0, 4);
    const cegos = lista.filter((x) => x.a / x.N <= 0.1).sort((a, b) => a.a / a.N - b.a / b.N);
    if (vis.length) item(`Padrões frequentes que a telemetria mais enxerga (≥15 episódios no recorte): ${vis.map((x) => `${x.p} ${D.padroes[x.p] || ""}: apoio em ${x.a}/${x.N}`).join("; ")}. Nesses padrões a dificuldade passa por controles registrados (botões, camadas, pins, Ver mapa/Ver história, cliques no mapa).`);
    if (cegos.length) item(`Padrões que ela praticamente não enxerga (≥8 episódios, apoio ≤10%): ${cegos.map((x) => `${x.p} ${x.a}/${x.N}`).join(", ")}. Envolvem rolagem, leitura, enunciado ou desempenho técnico; para esses, a evidência continua sendo a fala e o vídeo.`);
    // sessões
    const rhos = R.series.map((se) => {
      const S = R.por(R.sess, se.chave).filter((x) => x.js);
      const xs = S.map((x) => R.Q.filter((q) => q.s === x.id).length), ys = S.map((x) => R.E.filter((e) => e.s === x.id).length);
      return `${se.rotulo} ${rhoTxt(spearman(xs, ys))} (n ${S.length})`;
    });
    item(`Por sessão, o número de sequências sinalizadas na telemetria quase não acompanha o número de episódios de fricção (${rhos.join("; ")}; descritivo, sem teste). A telemetria serve para localizar e qualificar episódios, não para contar fricção.`);
    const vinc = R.Q.filter((q) => VINC.has(q.st)).length, nov = R.Q.filter((q) => q.st === "n").length;
    item(`Busca própria: ${R.Q.length} sequências sinalizadas pelas heurísticas; ${vinc} ligadas a episódio (${nov} delas revelaram episódio novo) e ${R.Q.length - vinc} ficaram como indício, fora das contagens de fricção.`);
  }

  /* ---------- 1. indicadores ---------- */
  function kpis(R) {
    const box = document.getElementById("ft-kpis");
    box.replaceChildren();
    const defs = [
      { rotulo: "Episódios com apoio da telemetria", f: (d) => { const E = R.por(R.E, d); const g = contaGrupos(E); return { v: pct(g.apoio, E.length), base: `${g.apoio}/${E.length} episódios (corroborou ou complementou)` }; } },
      { rotulo: "Episódios em que a telemetria não informa", f: (d) => { const E = R.por(R.E, d); const g = contaGrupos(E); return { v: pct(g.nao, E.length), base: `${g.nao}/${E.length} episódios` }; } },
      { rotulo: "Sequências sinalizadas ligadas a episódio", f: (d) => { const Q = R.por(R.Q, d); const n = Q.filter((q) => VINC.has(q.st)).length; return { v: pct(n, Q.length), base: `${n}/${Q.length} sequências; o restante é indício` }; } },
      { rotulo: "Episódios encontrados pela telemetria", f: (d) => { const n = R.por(R.E, d).filter((e) => e.otel).length; return { v: String(n), base: "sem candidato dos modelos; confirmados na fala por revisão manual" }; } },
    ];
    for (const k of defs) {
      const c = h("div", { class: "kpi" }, box);
      h("p", { class: "rotulo-kpi" }, c, k.rotulo);
      const vs = h("div", { class: "valores" }, c);
      const bases = [];
      for (const d of R.series) {
        const r = k.f(d.chave);
        const w = h("div", {}, vs);
        h("div", { class: "valor" }, w, r.v);
        const dd = h("div", { class: "disp" }, w);
        h("i", { class: `chave chave-${d.classe}` }, dd);
        dd.appendChild(document.createTextNode(d.rotulo));
        bases.push(R.series.length > 1 ? `${d.curto}: ${r.base}` : r.base);
      }
      const unicas = [...new Set(bases.map((b) => b.replace(/^[DS]: /, "")))];
      h("p", { class: "base" }, c, unicas.length === 1 ? unicas[0] : bases.join(" · "));
    }
  }

  /* ---------- 2. relação por episódio ---------- */
  function relacao(R) {
    const fig = document.getElementById("ft-relacao");
    const usados = REL.map((r, i) => ({ chave: i, rotulo: REL_INFO[r].rotulo, rotuloLongo: `${REL_INFO[r].rotulo}: ${REL_INFO[r].expl}` })).filter((l) => R.E.some((e) => e.rel === l.chave));
    const corpo = G.cartao(fig, { titulo: "O que a telemetria diz sobre cada episódio de fricção", sub: "Proporção dos episódios consolidados em cada relação com a telemetria. As três primeiras linhas são as que acrescentam informação; as demais mostram por que a telemetria não ajuda naquele episódio.", series: R.series });
    const maior = Math.max(0, ...usados.flatMap((l) => R.series.map((se) => { const E = R.por(R.E, se.chave); return E.length ? E.filter((e) => e.rel === l.chave).length / E.length : 0; })));
    const mx = Math.max(0.5, Math.ceil(maior * 4) / 4);
    G.barrasH(corpo, {
      linhas: usados, series: R.series, max: mx, ticks: mx > 0.5 ? [0, 0.25, 0.5, 0.75, 1].filter((v) => v <= mx) : [0, 0.25, 0.5], formato: (v) => pf.format(v), espacoValor: 92, fracRotulo: 0.36,
      aria: "Barras da relação entre telemetria e episódio, por dispositivo",
      valor: (l, se) => {
        const E = R.por(R.E, se.chave); if (!E.length) return null;
        const n = E.filter((e) => e.rel === l.chave).length;
        return { v: n / E.length, texto: frac(n, E.length), tip: { titulo: l.rotulo, linhas: [{ classe: se.classe, valor: frac(n, E.length), rotulo: `${se.rotulo} · episódios` }], extra: REL_INFO[REL[l.chave]].expl } };
      },
    });
    const ex = h("div", { class: "explica" }, fig);
    for (const l of usados) { const p = h("p", {}, ex); h("b", {}, p, `${l.rotulo}: `); p.appendChild(document.createTextNode(REL_INFO[REL[l.chave]].expl)); }
    const linhas = usados.map((l) => [l.rotulo, GRUPOS.find((g) => g.chave === REL_INFO[REL[l.chave]].grupo).rotulo, ...R.series.map((se) => { const E = R.por(R.E, se.chave); return frac(E.filter((e) => e.rel === l.chave).length, E.length); })]);
    for (const g of GRUPOS) linhas.push([`Subtotal: ${minusc(g.rotulo)}`, g.detalhe, ...R.series.map((se) => { const E = R.por(R.E, se.chave); return frac(contaGrupos(E)[g.chave], E.length); })]);
    G.tabela(fig, ["Relação", "Grupo", ...R.series.map((se) => `${se.rotulo}: episódios`)], linhas, { num: R.series.map((_, i) => i + 2), resumo: "Ver tabela: relações e subtotais" });
    G.nota(fig, "Fonte: aba «Telemetria – episódios» do consolidado, para os episódios com evidência localizada e compatível e contados como ocorrência (os mesmos da seção Fricções). Janela da fala: linha da transcrição convertida em horário, com tolerância de ±5 a ±29 s conforme a sessão, mais 15 s.");
  }

  /* ---------- 3. por padrão ---------- */
  function padroes(R) {
    const fig = document.getElementById("ft-padroes");
    fig.replaceChildren();
    const cap = h("figcaption", {}, fig);
    h("h3", {}, cap, "Quanto a telemetria enxerga de cada padrão de fricção");
    h("p", { class: "sub" }, cap, "Cada barra soma 100% dos episódios do padrão no dispositivo: cor cheia, a telemetria apoia (corroborou ou complementou); cor clara, só contexto; cinza, não informa. Ordem: maior apoio no recorte primeiro.");
    legendaGrupos(fig, R.series);
    const corpo = h("div", { class: "grafico" }, fig);
    const pads = Object.keys(D.padroes).filter((p) => R.E.some((e) => e.p === p)).map((p) => {
      const E = R.E.filter((e) => e.p === p);
      return { chave: p, rotulo: `${p} ${D.padroes[p]}`, rotuloLongo: `${p} · ${D.padroes[p]}`, apoio: contaGrupos(E).apoio / E.length, N: E.length };
    }).sort((a, b) => b.apoio - a.apoio || b.N - a.N);
    empilhado(corpo, {
      linhas: pads, series: R.series, aria: "Barras empilhadas de apoio da telemetria por padrão de fricção",
      valor: (l, se) => {
        const E = R.por(R.E, se.chave).filter((e) => e.p === l.chave);
        if (!E.length) return null;
        const g = contaGrupos(E), r = contaRel(E);
        return { N: E.length, grupos: g, texto: `apoio ${g.apoio}/${E.length}`,
          tip: { titulo: l.rotuloLongo, linhas: [{ classe: se.classe, valor: frac(g.apoio, E.length), rotulo: `${se.rotulo} · telemetria apoia` }, { valor: frac(g.contexto, E.length), rotulo: "só contexto" }, { valor: frac(g.nao, E.length), rotulo: "não informa" }],
            extra: REL.map((x, i) => (r[i] ? `${REL_INFO[x].rotulo} ${r[i]}` : null)).filter(Boolean).join(" · ") } };
      },
    });
    const cab = ["Padrão", "Dispositivo", "Episódios", ...REL.map((x) => REL_INFO[x].rotulo)];
    const linhas = [];
    for (const p of pads) for (const se of R.series) {
      const E = R.por(R.E, se.chave).filter((e) => e.p === p.chave);
      if (!E.length) continue;
      linhas.push([p.rotuloLongo, se.rotulo, E.length, ...contaRel(E)]);
    }
    G.tabela(fig, cab, linhas, { num: [2, 3, 4, 5, 6, 7, 8, 9, 10], resumo: "Ver tabela: todas as relações por padrão" });
    G.nota(fig, "Padrões com poucos episódios no recorte (veja o total na tabela) não sustentam comparação entre dispositivos. Zoom por gesto (pinça, roda do mouse), rolagem da história e leitura não são instrumentados; por isso P01, P02, P16 e P19 tendem ao cinza.");
  }

  /* ---------- 4. tarefas com e sem fricção: atividade registrada ---------- */
  function acoesTarefa(x) {
    if (!x.g || x.g.mapa === null || x.g.mapa === undefined) return null; // sem cobertura JS na tarefa
    return ACOES.reduce((a, k) => a + (x.g[k] || 0), 0);
  }
  function tarefas(R) {
    const fig = document.getElementById("ft-tarefas");
    fig.replaceChildren();
    const cap = h("figcaption", {}, fig);
    h("h3", {}, cap, "Atividade registrada nas tarefas com e sem episódio de fricção");
    h("p", { class: "sub" }, cap, "Mediana das ações instrumentadas na tarefa (zoom pelos botões, Ver mapa/Ver história, camadas, imagens, pins, cliques no mapa, áudio). Cor cheia: tarefas com ≥1 episódio de fricção naquela tarefa; cor clara: tarefas sem episódio. O n aparece ao lado.");
    const lg = h("div", { class: "legenda" }, fig);
    for (const se of R.series) for (const [cls, t] of [[`fill-${se.classe}`, "com episódio"], [`fill-${se.classe}-claro`, "sem episódio"]]) {
      const it = h("span", {}, lg); const sv = s("svg", { width: 14, height: 10, "aria-hidden": "true" }, it);
      s("rect", { x: 1, y: 1, width: 12, height: 8, rx: 2, class: cls }, sv); it.appendChild(document.createTextNode(`${se.rotulo}: ${t}`));
    }
    const corpo = h("div", { class: "grafico grade" }, fig);
    const comFr = new Set(R.E.map((e) => `${e.s}|${e.t}`));
    const grupo = (se, tk, fr) => R.por(R.T, se.chave).filter((x) => x.t === tk.chave && comFr.has(`${x.s}|${x.t}`) === fr);
    const resumo = (T, tk) => {
      const v = T.map(acoesTarefa).filter((a) => a !== null);
      const esp = T.filter((x) => x.g && x.g[tk.esperado] !== null && x.g[tk.esperado] !== undefined);
      return { N: T.length, n: v.length, med: mediana(v), q1: quantil(v, 0.25), q3: quantil(v, 0.75), concl: T.filter((x) => x.res === "completo").length, esp: esp.filter((x) => x.g[tk.esperado] > 0).length, espN: esp.length };
    };
    const todos = [];
    for (const se of R.series) for (const tk of TAREFAS) for (const fr of [true, false]) { const r = resumo(grupo(se, tk, fr), tk); if (r.med !== null) todos.push(r.med); }
    const max = Math.max(10, Math.ceil(Math.max(0, ...todos) / 10) * 10);
    const areasT = R.series.map((se) => {
      const painel = h("div", {}, corpo);
      const tit = h("p", { class: "sub" }, painel); h("i", { class: `chave chave-${se.classe}` }, tit); tit.appendChild(document.createTextNode(" " + se.rotulo));
      return h("div", { class: "grafico" }, painel);
    });
    R.series.forEach((se, k) => {
      const area = areasT[k];
      G.barrasH(area, {
        linhas: TAREFAS, series: [{ chave: "com", rotulo: "com episódio", classe: se.classe }, { chave: "sem", rotulo: "sem episódio", classe: `${se.classe}-claro` }],
        max, ticks: [0, max / 2, max], formato: (v) => nf.format(v), espacoValor: 78, fracRotulo: 0.34,
        aria: `Mediana de ações por tarefa com e sem fricção, ${se.rotulo}`,
        textoNulo: (l, sr) => (grupo(se, l, sr.chave === "com").length ? "sem cobertura JS" : "nenhuma tarefa"),
        valor: (tk, sr) => {
          const r = resumo(grupo(se, tk, sr.chave === "com"), tk);
          if (r.med === null) return null;
          return { v: r.med, texto: `${nf.format(r.med)} · n ${r.n}`,
            tip: { titulo: `${tk.rotulo} · ${se.rotulo} · ${sr.rotulo}`, linhas: [{ classe: sr.classe, valor: nf.format(r.med), rotulo: "ações (mediana)" }, { valor: `${r.concl}/${r.N}`, rotulo: "concluíram" }, { valor: `${r.esp}/${r.espN}`, rotulo: `com ≥1 ação de ${tk.rotEsp}` }],
              extra: r.n > 1 ? `Q1–Q3 ${nf.format(r.q1)}–${nf.format(r.q3)} · ${r.n} de ${r.N} tarefas com cobertura JS` : `${r.n} de ${r.N} tarefas com cobertura JS` } };
        },
      });
    });
    const linhas = [];
    for (const tk of TAREFAS) for (const se of R.series) {
      const c = resumo(grupo(se, tk, true), tk), sm = resumo(grupo(se, tk, false), tk);
      const fmt = (r) => [r.N, `${r.concl}/${r.N}`, r.med === null ? "—" : nf.format(r.med), r.n > 1 ? `${nf.format(r.q1)}–${nf.format(r.q3)}` : "—", `${r.esp}/${r.espN}`];
      linhas.push([tk.rotulo, se.rotulo, ...fmt(c), ...fmt(sm)]);
    }
    G.tabela(fig, ["Tarefa", "Dispositivo", "Com episódio: tarefas", "Com: concluíram", "Com: mediana de ações", "Com: Q1–Q3", "Com: ≥1 ação esperada", "Sem episódio: tarefas", "Sem: concluíram", "Sem: mediana de ações", "Sem: Q1–Q3", "Sem: ≥1 ação esperada"], linhas,
      { num: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11], resumo: "Ver tabela: conclusão, ações e ação esperada nos dois grupos" });
    G.nota(fig, "Tarefa com episódio: ≥1 episódio consolidado atribuído àquela tarefa na mesma sessão. Tarefas sem cobertura do JavaScript ficam fora da mediana (não contam como zero). Botões de zoom dependem do PostHog com relógio alinhado; quando ele falta, entram como zero ação de zoom. Na T6 o player de áudio quase não gera evento. Grupos «sem episódio» costumam ser pequenos: leia o n antes de comparar. Descritivo, sem teste.");
  }

  /* ---------- 5. sessões: episódios × sequências sinalizadas ---------- */
  function sessoes(R) {
    const fig = document.getElementById("ft-sessoes");
    const corpo = G.cartao(fig, { titulo: "Por sessão: episódios de fricção × sequências sinalizadas na telemetria", sub: "Cada ponto é uma sessão com telemetria JS. Eixo horizontal: sequências que as heurísticas marcaram (repetição de controle, cliques em série, alternâncias, recargas…); eixo vertical: episódios de fricção consolidados. ρ de Spearman descritivo, sem teste." });
    const wrap = h("div", { class: "grade" }, corpo);
    const dados = R.series.map((se) => {
      const S = R.por(R.sess, se.chave).filter((x) => x.js);
      return { se, pts: S.map((x) => { const Q = R.Q.filter((q) => q.s === x.id), E = R.E.filter((e) => e.s === x.id); return { id: x.id, x: Q.length, y: E.length, v: Q.filter((q) => VINC.has(q.st)).length, a: contaGrupos(E).apoio, g: E.filter((e) => e.imp === "grave").length }; }) };
    });
    const xmax = Math.max(10, Math.ceil(Math.max(0, ...dados.flatMap((d) => d.pts.map((p) => p.x))) / 5) * 5);
    const ymax = Math.max(10, Math.ceil(Math.max(0, ...dados.flatMap((d) => d.pts.map((p) => p.y))) / 5) * 5);
    const passo = (m) => (m > 20 ? 10 : 5);
    const ticks = (m) => { const t = []; for (let v = 0; v <= m; v += passo(m)) t.push(v); return t; };
    const areasS = dados.map((d) => {
      const painel = h("div", {}, wrap);
      const r = spearman(d.pts.map((p) => p.x), d.pts.map((p) => p.y));
      const tit = h("p", { class: "sub" }, painel); h("i", { class: `chave chave-${d.se.classe}` }, tit);
      tit.appendChild(document.createTextNode(` ${d.se.rotulo} · ${d.pts.length} sessões · ${rhoTxt(r)}`));
      return h("div", { class: "grafico" }, painel);
    });
    dados.forEach((d, k) => {
      const area = areasS[k];
      G.dispersao(area, {
        pontos: d.pts.map((p) => ({ x: p.x, y: p.y, rotulo: `Sessão ${p.id}` })), classe: d.se.classe,
        xmax, ymax, xticks: ticks(xmax), yticks: ticks(ymax), xrotulo: "sequências sinalizadas", yrotulo: "episódios",
        xtexto: (v) => `${v}`, ytexto: (v) => `${v}`, altura: 240, aria: `Dispersão de episódios por sequências, ${d.se.rotulo}`,
      });
    });
    const linhas = dados.flatMap((d) => d.pts.map((p) => [p.id, d.se.rotulo, p.y, p.a, p.g, p.x, p.v, p.x - p.v])).sort((a, b) => b[2] - a[2]);
    G.tabela(fig, ["Sessão", "Dispositivo", "Episódios", "Com apoio da telemetria", "Graves", "Sequências sinalizadas", "Ligadas a episódio", "Indícios"], linhas, { num: [2, 3, 4, 5, 6, 7], resumo: "Ver tabela: todas as sessões" });
    const semJs = R.sess.filter((x) => !x.js).length;
    G.nota(fig, `Leitura: muitas sequências não significam muita fricção (cliques em série no desktop, por exemplo, também aparecem em exploração tranquila), e sessões com muitos episódios podem ter pouca telemetria quando a dificuldade está na rolagem ou na leitura.${semJs ? ` ${semJs} ${semJs === 1 ? "sessão do recorte não tem" : "sessões do recorte não têm"} telemetria JS e ${semJs === 1 ? "fica" : "ficam"} fora.` : ""}`);
  }

  /* ---------- 6. heurísticas da busca própria ---------- */
  function heuristicas(R) {
    const fig = document.getElementById("ft-heuristicas");
    const corpo = G.cartao(fig, { titulo: "Busca na telemetria: sessões com sequência suspeita, por heurística", sub: "Proporção das sessões com telemetria JS em que a heurística marcou ≥1 sequência. No tooltip e na tabela: quantas sequências viraram vínculo com episódio e quantas ficaram só como indício.", series: R.series });
    const L = HEUR.map((k) => ({ chave: k, rotulo: `${k} · ${F.heuristicas[k].split(":")[0]}`, rotuloLongo: `${k} · ${F.heuristicas[k]}` }));
    const st = (se, k) => {
      const S = R.por(R.sess, se.chave).filter((x) => x.js);
      const Q = R.por(R.Q, se.chave).filter((q) => q.hs.includes(k));
      return { N: S.length, n: new Set(Q.map((q) => q.s)).size, q: Q.length, v: Q.filter((q) => VINC.has(q.st)).length };
    };
    G.barrasH(corpo, {
      linhas: L, series: R.series, max: 1, ticks: [0, 0.5, 1], formato: (v) => pf.format(v), espacoValor: 92, fracRotulo: 0.42,
      aria: "Barras de sessões com sequência por heurística",
      valor: (l, se) => { const r = st(se, l.chave); if (!r.N) return null;
        return { v: r.n / r.N, texto: frac(r.n, r.N), tip: { titulo: l.rotuloLongo, linhas: [{ classe: se.classe, valor: frac(r.n, r.N), rotulo: `${se.rotulo} · sessões` }], extra: `${r.q} sequências · ${r.v} ligadas a episódio · ${r.q - r.v} indícios` } }; },
    });
    G.tabela(fig, ["Heurística", ...R.series.flatMap((se) => [`${se.rotulo}: sessões`, `${se.rotulo}: sequências`, `${se.rotulo}: ligadas a episódio`, `${se.rotulo}: indícios`])],
      L.map((l) => [l.rotuloLongo, ...R.series.flatMap((se) => { const r = st(se, l.chave); return [`${r.n}/${r.N}`, r.q, r.v, r.q - r.v]; })]),
      { num: R.series.flatMap((_, i) => [1, 2, 3, 4].map((k) => k + i * 4)), resumo: "Ver tabela: sequências, vínculos e indícios" });
    const ex = h("div", { class: "explica" }, fig);
    const cont = {}; R.Q.forEach((q) => { cont[q.st] = (cont[q.st] || 0) + 1; });
    h("p", {}, ex, "Uma sequência pode acionar mais de uma heurística; por isso a soma por heurística passa do total de sequências.");
    h("p", {}, ex, `Destino das ${R.Q.length} sequências do recorte: ${Object.keys(F.status_seq).filter((k) => cont[k]).map((k) => `${F.status_seq[k]} ${cont[k]}`).join(" · ")}.`);
    G.nota(fig, "Indício: sequência que a heurística marcou, mas sem fala de dificuldade no trecho ou sem alinhamento suficiente; fica registrada no consolidado e não entra em nenhuma contagem de fricção do painel.");
  }

  /* ---------- 7. episódios com apoio: consulta ---------- */
  let relSel = "0", padSel = "todos";
  function exemplos(R) {
    const fig = document.getElementById("ft-exemplos");
    fig.replaceChildren();
    const cap = h("figcaption", {}, fig);
    h("h3", {}, cap, "Episódios em que a telemetria acrescenta informação");
    h("p", { class: "sub" }, cap, "Consulta pelos episódios do recorte. «O que a telemetria registrou» vem da aba «Telemetria – episódios»; o obstáculo é a descrição codificada no consolidado, sem fala literal.");
    const ctr = h("div", { class: "filtros-locais" }, fig);
    const l1 = h("label", {}, ctr, "Relação ");
    const s1 = h("select", {}, l1);
    for (const [v, t] of [["0", "Corroborou"], ["1", "Complementou"], ["2", "Contextualizou"], ["apoio", "Corroborou ou complementou"]]) h("option", { value: v }, s1, t);
    s1.value = relSel;
    const l2 = h("label", {}, ctr, "Padrão ");
    const s2 = h("select", {}, l2);
    h("option", { value: "todos" }, s2, "Todos");
    const filtroRel = (e) => (relSel === "apoio" ? e.rel <= 1 : e.rel === Number(relSel));
    const pads = [...new Set(R.E.filter(filtroRel).map((e) => e.p))].sort();
    for (const p of pads) h("option", { value: p }, s2, `${p} · ${D.padroes[p] || ""}`);
    if (padSel !== "todos" && !pads.includes(padSel)) padSel = "todos";
    s2.value = padSel;
    s1.addEventListener("change", () => { relSel = s1.value; exemplos(recorte()); });
    s2.addEventListener("change", () => { padSel = s2.value; exemplos(recorte()); });
    const lista = R.E.filter(filtroRel).filter((e) => padSel === "todos" || e.p === padSel)
      .sort((a, b) => a.p.localeCompare(b.p) || a.disp.localeCompare(b.disp) || a.s.localeCompare(b.s));
    h("p", { class: "ft-contagem" }, fig, `${lista.length} episódio${lista.length === 1 ? "" : "s"} · ${R.series.map((se) => `${se.rotulo} ${lista.filter((e) => e.disp === se.chave).length}`).join(" · ")}`);
    const w = h("div", { class: "rolagem ft-lista" }, fig);
    const t = h("table", {}, w);
    const tr = h("tr", {}, h("thead", {}, t));
    ["Episódio", "Dispositivo", "Tarefa", "Padrão", "Impacto", "O que a telemetria registrou", "Obstáculo (codificado)"].forEach((c) => h("th", { scope: "col" }, tr, c));
    const tb = h("tbody", {}, t);
    for (const e of lista) {
      const r = h("tr", {}, tb);
      [e.id + (e.otel ? " ★" : ""), e.disp === "desktop" ? "Desktop" : "Smartphone", ROT_TAREFA[e.t] || e.t, e.p, e.imp, e.sust || "—", e.obst || "—"].forEach((c) => h("td", {}, r, c));
    }
    G.nota(fig, "★ episódio que entrou no consolidado a partir da busca na telemetria (confirmado na fala por revisão manual). Trechos entre aspas da descrição foram trocados por «[fala omitida]», como no restante do painel.");
  }

  /* ---------- 8. diretrizes ---------- */
  function diretrizes() {
    const box = document.getElementById("ft-diretrizes");
    if (!box || box.childElementCount) return;
    for (const d of F.diretrizes) {
      const c = h("article", { class: "diretriz" }, box);
      h("h3", {}, c, `${d.id} · ${d.padroes.join(", ")}`);
      h("p", { class: "prioridade" }, c, d.prioridade);
      const p = h("p", {}, c); h("span", { class: "rot" }, p, "Telemetria: "); p.appendChild(document.createTextNode(d.telemetria));
      const ch = h("div", { class: "chips" }, c);
      for (const pd of d.padroes) h("span", { class: "chip", title: D.padroes[pd] || "" }, ch, `${pd} ${D.padroes[pd] ? "· " + D.padroes[pd] : ""}`);
    }
  }

  function render() {
    const R = recorte();
    G.esconder();
    sintese(R); kpis(R); relacao(R); padroes(R); tarefas(R); sessoes(R); heuristicas(R); exemplos(R); diretrizes();
  }
  render();
  const filtros = document.querySelector(".filtros");
  if (filtros) filtros.addEventListener("change", (e) => { if (e.target.name === "disp" || e.target.name === "amostra") render(); });
  let larg = sec.clientWidth, timer;
  new ResizeObserver(() => {
    const w = sec.clientWidth;
    if (Math.abs(w - larg) < 8) return;
    larg = w; clearTimeout(timer); timer = setTimeout(render, 160);
  }).observe(sec);
})();
