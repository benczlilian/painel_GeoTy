/* Barras empilhadas em 100% para a seção Eficácia: cada tarefa × dispositivo mostra todos os
   resultados (não só a parte «concluída» ou «sim»). Usado por app.js em eficacia(). */
(function () {
  "use strict";
  const G = () => window.Graf;

  // estilo de cada segmento: "cheio" (cor do dispositivo), "cinza", "cinza-claro", "vazio" (contorno tracejado)
  function pinta(g, x, y, w, h, estilo, se) {
    const { s } = G();
    const base = { x: x + 0.5, y, width: Math.max(0, w - 1), height: h, rx: 2 };
    if (estilo === "cheio") return s("rect", Object.assign(base, { class: `pintura fill-${se.classe}` }), g);
    if (estilo === "cinza") return s("rect", Object.assign(base, { class: "pintura", fill: "var(--axis)", "fill-opacity": 0.75 }), g);
    if (estilo === "cinza-claro") return s("rect", Object.assign(base, { class: "pintura", fill: "var(--axis)", "fill-opacity": 0.35 }), g);
    return s("rect", Object.assign(base, { class: "pintura", fill: "var(--surface)", stroke: "var(--axis)", "stroke-dasharray": "3 2" }), g);
  }

  function legenda(fig, series, segmentos) {
    const { h, s } = G();
    const l = h("div", { class: "legenda" }, fig);
    for (const sg of segmentos) {
      const doDisp = sg.estilo === "cheio";
      for (const se of doDisp ? series : [series[0]]) {
        const it = h("span", {}, l);
        const sv = s("svg", { width: 14, height: 10, "aria-hidden": "true" }, it);
        pinta(sv, 0.5, 1, 13, 8, sg.estilo, se);
        it.appendChild(document.createTextNode(doDisp && series.length > 1 ? `${sg.rotulo} (${se.rotulo.toLowerCase()})` : sg.rotulo));
      }
    }
    return l;
  }

  /* o.linhas [{chave, rotulo, rotuloLongo}], o.series, o.segmentos [{chave, rotulo, estilo}],
     o.contar(l, se) -> {N, por: {chave: n}, texto, tip} | null */
  function empilhado100(corpo, o) {
    const { s, txt, pf } = G();
    const W = Math.max(300, corpo.clientWidth || 600);
    const nS = o.series.length;
    const barra = nS > 1 ? 11 : 14, folga = 3, pad = 8;
    const linhaH = nS * barra + (nS - 1) * folga + pad * 2;
    const larg = (t) => String(t).length * 12 * 0.56;
    const esq = Math.min(Math.max(60, Math.max(...o.linhas.map((l) => larg(l.rotulo))) + 12), W * 0.34);
    const dir = o.espacoValor || 128, topo = 4, base = 22;
    const H = topo + o.linhas.length * linhaH + base;
    const pw = W - esq - dir;
    const x = (v) => esq + v * pw;
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "group", "aria-label": o.aria || "" }, corpo);
    const gE = s("g", { class: "eixo" }, svg);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      s("line", { x1: x(t), x2: x(t), y1: topo, y2: H - base + 4, class: "grade-linha" }, gE);
      txt(gE, x(t), H - 6, pf.format(t), { "text-anchor": "middle" });
    }
    o.linhas.forEach((l, i) => {
      const y0 = topo + i * linhaH;
      const r = txt(svg, esq - 8, y0 + linhaH / 2 + 4, l.rotulo, { "text-anchor": "end" });
      if (l.rotuloLongo) { const tt = s("title", {}, r); tt.textContent = l.rotuloLongo; }
      o.series.forEach((se, j) => {
        const y = y0 + pad + j * (barra + folga);
        const val = o.contar(l, se);
        const g = s("g", { class: "marca" }, svg);
        s("rect", { x: esq, y: y - 1, width: pw + dir, height: barra + 2, class: "alvo" }, g);
        if (!val || !val.N) { txt(g, esq + 4, y + barra - 1, "sem dados", { class: "rotulo" }); return; }
        let acc = 0;
        for (const sg of o.segmentos) {
          const n = val.por[sg.chave] || 0;
          if (!n) continue;
          const w = (n / val.N) * pw;
          pinta(g, esq + acc, y, w, barra, sg.estilo, se);
          acc += w;
        }
        txt(g, x(1) + 6, y + barra - 1, val.texto, { class: "rotulo" });
        const rot = `${l.rotuloLongo || l.rotulo}, ${se.rotulo}: ${val.texto}`;
        g.setAttribute("tabindex", "0"); g.setAttribute("role", "img"); g.setAttribute("aria-label", rot);
        g.addEventListener("pointermove", (e) => G().mostrar(val.tip, e.clientX, e.clientY));
        g.addEventListener("pointerleave", G().esconder);
        g.addEventListener("focus", () => { const b = g.getBoundingClientRect(); G().mostrar(val.tip, b.right, b.top); });
        g.addEventListener("click", (e) => { e.stopPropagation(); const b = g.getBoundingClientRect(); G().mostrar(val.tip, Math.min(b.right, window.innerWidth - 20), b.top); });
        g.addEventListener("blur", G().esconder);
      });
    });
    return svg;
  }

  window.GrafExtra = { empilhado100, legenda };
})();
