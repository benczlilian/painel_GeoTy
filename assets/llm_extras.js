/* Seção «Uso das LLMs»: matriz de confusão do impacto (modelo × consolidado) e
   texto de apresentação da seção recolhido num botão «?». Usa os filtros do topo. */
(function () {
  "use strict";
  const D = window.DADOS, G = window.Graf;
  if (!D || !G || !D.llm) return;
  const { h, s, nf, pf } = G;

  const IMP = [
    { chave: "grave", rotulo: "Grave", nivel: 3 },
    { chave: "moderado", rotulo: "Moderado", nivel: 2 },
    { chave: "leve", rotulo: "Leve", nivel: 1 },
    { chave: "indeterminado", rotulo: "Indeterminado", nivel: null },
  ];
  const COLS = [...IMP.map((i) => ({ chave: i.chave, rotulo: i.chave === "indeterminado" ? "Indet." : i.rotulo })), { chave: "nao", rotulo: "Não encontrou" }];
  const MOD = D.llm.modelos.map((m) => ({ chave: m.sigla, rotulo: m.nome }));
  const porId = Object.fromEntries(D.sessoes.map((x) => [x.id, x]));
  const pct = (n, N) => (N ? pf.format(n / N) : "—");

  function recorte() {
    const d = document.querySelector('input[name="disp"]:checked');
    const a = document.querySelector('input[name="amostra"]:checked');
    const disp = d ? d.value : "ambos", amostra = a ? a.value : "elegível";
    const ids = new Set(D.sessoes.filter((x) => (amostra === "todas" || x.amostra === "elegível") && (disp === "ambos" || x.disp === disp)).map((x) => x.id));
    return D.episodios.filter((e) => ids.has(e.s) && (baseSel !== "validados" || e.val));
  }
  const VA = window.VALIDACAO_APLICADA || { total: 0, aplicados: 0, falhas: [] };
  const dataBR = (iso) => (iso ? iso.split("-").reverse().join("/") : "");

  // matriz: linhas = impacto final; colunas = impacto do modelo ou «não encontrou»
  function matriz(E, modelos) {
    const M = Object.fromEntries(IMP.map((r) => [r.chave, Object.fromEntries(COLS.map((c) => [c.chave, 0]))]));
    for (const e of E) {
      if (!M[e.imp]) continue;
      for (const m of modelos) {
        const col = e.ms.includes(m) ? ((e.im || {})[m] || "indeterminado") : "nao";
        if (M[e.imp][col] !== undefined) M[e.imp][col] += 1;
      }
    }
    return M;
  }
  function metricas(M) {
    let n = 0, diag = 0, nao = 0, total = 0, mais = 0, menos = 0, comp = 0;
    const lin = {}, col = {};
    for (const r of IMP) for (const c of COLS) {
      const v = M[r.chave][c.chave];
      total += v;
      if (c.chave === "nao") { nao += v; continue; }
      n += v; if (r.chave === c.chave) diag += v;
      lin[r.chave] = (lin[r.chave] || 0) + v; col[c.chave] = (col[c.chave] || 0) + v;
      const nr = r.nivel, nc = IMP.find((i) => i.chave === c.chave).nivel;
      if (nr !== null && nc !== null) { comp += v; if (nc > nr) mais += v; if (nc < nr) menos += v; }
    }
    const po = n ? diag / n : null;
    const pe = n ? IMP.reduce((a, i) => a + ((lin[i.chave] || 0) / n) * ((col[i.chave] || 0) / n), 0) : null;
    const kappa = n && pe < 1 ? (po - pe) / (1 - pe) : null;
    return { total, n, diag, nao, po, kappa, mais, menos, comp };
  }
  const kTxt = (k) => (k === null ? "—" : k.toFixed(2).replace(".", ","));

  let modeloSel = MOD.length ? MOD[0].chave : "todos";
  let baseSel = "todos";
  function render() {
    const fig = document.getElementById("c-llm-confusao");
    if (!fig) return;
    const E = recorte();
    fig.replaceChildren();
    const cap = h("figcaption", {}, fig);
    h("h3", {}, cap, "Matriz de confusão do impacto: modelo × consolidado");
    h("p", { class: "sub" }, cap, "Cada linha é o impacto final do episódio no consolidado; cada coluna, o impacto que o modelo atribuiu ao mesmo episódio. A diagonal (contorno) é concordância. «Não encontrou»: episódio consolidado que o modelo não detectou. A cor mostra a proporção dentro da linha; o número é a quantidade de episódios.");

    const ctr = h("div", { class: "filtros-locais" }, fig);
    const lab = h("label", {}, ctr, "Modelo ");
    const sel = h("select", {}, lab);
    for (const m of MOD) h("option", { value: m.chave }, sel, m.rotulo);
    h("option", { value: "todos" }, sel, "Os quatro somados");
    sel.value = modeloSel;
    sel.addEventListener("change", () => { modeloSel = sel.value; render(); });
    if (VA.aplicados) {
      const lab2 = h("label", {}, ctr, "Episódios ");
      const sel2 = h("select", {}, lab2);
      h("option", { value: "todos" }, sel2, "Todos (referência: consolidado com a validação humana)");
      h("option", { value: "validados" }, sel2, `Só os ${VA.aplicados} validados por revisão humana`);
      sel2.value = baseSel;
      sel2.addEventListener("change", () => { baseSel = sel2.value; render(); });
    }
    if (VA.falhas.length) h("p", { class: "ct-alerta" }, fig, `Atenção: ${VA.falhas.length} dos ${VA.total} episódios validados não foram encontrados nos dados do painel (${VA.falhas.join(", ")}); eles seguem com o impacto anterior.`);

    const modelos = modeloSel === "todos" ? MOD.map((m) => m.chave) : [modeloSel];
    const M = matriz(E, modelos);
    const nLin = (r) => COLS.reduce((a, c) => a + M[r][c.chave], 0);
    const linhas = IMP.filter((r) => nLin(r.chave) > 0).map((r) => ({ chave: r.chave, rotulo: `${r.rotulo} · ${nLin(r.chave) / modelos.length}` }));
    const corpo = h("div", { class: "grafico" }, fig);
    const nomeSel = modeloSel === "todos" ? "os quatro modelos" : MOD.find((m) => m.chave === modeloSel).rotulo;
    const ROTW = 150;
    const svg = G.calor(corpo, {
      linhas, colunas: COLS, classe: "llm", rotW: ROTW, celula: 34, limiarTexto: 0.6,
      aria: `Matriz de confusão do impacto, ${nomeSel}`,
      valor: (l, c) => {
        const v = M[l.chave][c.chave], N = nLin(l.chave);
        if (!N) return null;
        const rl = IMP.find((i) => i.chave === l.chave).rotulo, rc = COLS.find((x) => x.chave === c.chave).rotulo;
        return { v: v / N, texto: String(v), tip: { titulo: `Consolidado: ${rl} · ${c.chave === "nao" ? "modelo não encontrou" : `modelo: ${rc}`}`, linhas: [{ classe: "llm", valor: String(v), rotulo: "episódios" }, { valor: pct(v, N), rotulo: "da linha" }], extra: modeloSel === "todos" ? "Soma dos quatro modelos: cada episódio entra uma vez por modelo." : nomeSel } };
      },
    });
    // contorno na diagonal (mesma geometria do mapa de calor)
    const W = svg.viewBox.baseVal.width, esq = Math.min(ROTW, W * 0.42), cw = (W - esq) / COLS.length;
    linhas.forEach((r, i) => {
      const j = COLS.findIndex((c) => c.chave === r.chave);
      s("rect", { x: esq + cw * j + 1, y: 22 + i * 34 + 1, width: cw - 2, height: 32, rx: 4, fill: "none", stroke: "var(--ink)", "stroke-width": 1.5, "pointer-events": "none" }, svg);
    });

    // indicadores por modelo (visíveis), no mesmo recorte
    const w = h("div", { class: "rolagem" }, fig);
    const t = h("table", { class: "llm-metricas" }, w);
    const tr = h("tr", {}, h("thead", {}, t));
    const cab = ["Modelo", "Encontrou", "Mesmo impacto", "Kappa", "Mais grave que o consolidado", "Menos grave que o consolidado"];
    cab.forEach((c, i) => h("th", { scope: "col", class: i ? "num" : "" }, tr, c));
    const tb = h("tbody", {}, t);
    for (const m of [...MOD, { chave: "todos", rotulo: "Os quatro somados" }]) {
      const mm = metricas(matriz(E, m.chave === "todos" ? MOD.map((x) => x.chave) : [m.chave]));
      const r = h("tr", { class: m.chave === modeloSel ? "atual" : "" }, tb);
      [m.rotulo, `${pct(mm.n, mm.total)} · ${mm.n}/${mm.total}`, `${pct(mm.diag, mm.n)} · ${mm.diag}/${mm.n}`, kTxt(mm.kappa), `${pct(mm.mais, mm.comp)} · ${mm.mais}`, `${pct(mm.menos, mm.comp)} · ${mm.menos}`]
        .forEach((c, i) => h("td", { class: i ? "num" : "" }, r, c));
    }
    G.nota(fig, `Referência: o impacto final do consolidado. ${VA.aplicados ? `Em ${VA.aplicados} episódios (todos os graves, as divergências entre modelos que envolviam grave e 1 citação não localizada) ele foi validado por revisão humana em ${dataBR(VA.data)}; nos demais segue a regra documentada (consenso, maioria ou revisão), que parte dos votos dos próprios modelos, e por isso a concordância tende a ser otimista. ` : "Ele segue a regra documentada (consenso, maioria ou revisão), que parte dos votos dos próprios modelos; por isso a concordância tende a ser otimista e não equivale a acurácia contra um gabarito independente. "}«Só os validados» mostra a matriz contra a referência humana, mas é um grupo escolhido por ser grave ou duvidoso, não uma amostra do todo. Não existe verdadeiro negativo: a matriz parte dos episódios consolidados; candidatos que não se sustentaram estão em «Candidatos que viraram ocorrência».`);
    G.nota(fig, "Kappa de Cohen: só nos episódios que o modelo encontrou, com as quatro classes (1 = concordância perfeita; 0 = o que se esperaria por acaso). «Mais grave» e «menos grave» comparam grave, moderado e leve; episódios com impacto indeterminado de um dos lados ficam fora dessas duas colunas.");
  }

  /* ---------- apresentação da seção num botão «?» ao lado do título ---------- */
  function ajudaSecao(secId, idsConteudo, titulo) {
    const sec = document.getElementById(secId);
    if (!sec) return;
    const h2 = sec.querySelector(":scope > h2");
    const itens = idsConteudo.map((i) => document.getElementById(i)).filter(Boolean);
    if (!h2 || !itens.length || sec.querySelector(":scope > .secao-cab")) return;
    const cab = h("div", { class: "secao-cab" });
    h2.replaceWith(cab); cab.appendChild(h2);
    const id = `ajuda-${secId}`;
    const btn = h("button", { type: "button", class: "ajuda-btn ajuda-inline", "aria-expanded": "false", "aria-controls": id, "aria-label": `Sobre: ${titulo}`, title: `Sobre: ${titulo}` }, cab, "?");
    const painel = h("div", { class: "ajuda-painel ajuda-painel-inline", id, role: "dialog", "aria-label": titulo }, cab);
    painel.hidden = true;
    const topo = h("div", { class: "ajuda-cab" }, painel);
    h("strong", {}, topo, titulo);
    const x = h("button", { type: "button", class: "ajuda-fechar", "aria-label": "Fechar" }, topo, "×");
    for (const el of itens) painel.appendChild(el);
    const fechar = () => { painel.hidden = true; btn.setAttribute("aria-expanded", "false"); };
    btn.addEventListener("click", (e) => { e.stopPropagation(); const abrir = painel.hidden; fechar(); if (abrir) { painel.hidden = false; btn.setAttribute("aria-expanded", "true"); } });
    x.addEventListener("click", (e) => { e.stopPropagation(); fechar(); btn.focus(); });
    painel.addEventListener("click", (e) => e.stopPropagation());
    document.addEventListener("click", fechar);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !painel.hidden) { fechar(); btn.focus(); } });
  }

  ajudaSecao("llms", ["llm-intro"], "Como as LLMs foram usadas");
  render();
  const filtros = document.querySelector(".filtros");
  if (filtros) filtros.addEventListener("change", (e) => { if (e.target.name === "disp" || e.target.name === "amostra") render(); });
  const alvo = document.getElementById("llms");
  if (alvo) {
    let larg = alvo.clientWidth, timer;
    new ResizeObserver(() => { const wd = alvo.clientWidth; if (Math.abs(wd - larg) < 8) return; larg = wd; clearTimeout(timer); timer = setTimeout(render, 160); }).observe(alvo);
  }
})();
