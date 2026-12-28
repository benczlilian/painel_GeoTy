/* Painel de usabilidade — estado, agregações e renderização. */
(function () {
  "use strict";
  const D = window.DADOS;
  const G = window.Graf;
  const { h, nf, pf } = G;

  const DISP = [
    { chave: "desktop", rotulo: "Desktop", classe: "desktop", curto: "D" },
    { chave: "smartphone", rotulo: "Smartphone", classe: "smartphone", curto: "S" },
  ];
  // Objetivo e interação esperada: «Roteiro - gabarito.docx». Critério: resumo do enunciado; a eficácia vem do campo «Concluído» do roteiro de cada sessão.
  const TAREFAS = [
    { chave: "T1", rotulo: "T1 · Paranaguá", rotuloLongo: "T1 · Localizar Paranaguá no mapa histórico", esperado: "zoom", padrao: "P21",
      objetivo: "Localizar Paranaguá no mapa histórico, ajustando a visualização com os botões de zoom.",
      criterio: "Paranaguá identificada no mapa.", acao: "Acionar os botões de aproximar e afastar (+/−)." },
    { chave: "T2", rotulo: "T2 · Imagem", rotuloLongo: "T2 · Ver mais detalhes da obra de Poty (ampliar a imagem)", esperado: "imagens", padrao: "P10",
      objetivo: "Reconhecer a imagem da obra de Poty como interativa e abri-la ampliada.",
      criterio: "Ação de abrir a imagem indicada e executada.", acao: "Clicar ou tocar na imagem para abrir a visualização ampliada." },
    { chave: "T3", rotulo: "T3 · Reservatório", rotuloLongo: "T3 · Localizar o primeiro reservatório de água", esperado: "modo", padrao: "P08",
      objetivo: "Usar a indicação de localização do texto, acionar «Ver mapa» e identificar o pin do primeiro reservatório de água.",
      criterio: "Pin do primeiro reservatório identificado no mapa.", acao: "Acionar «Ver mapa» e explorar o mapa até o pin." },
    { chave: "T4", rotulo: "T4 · Mapa de 1927", rotuloLongo: "T4 · Rua com outro nome em 1927 (camadas)", esperado: "camadas", padrao: "P07",
      objetivo: "Ocultar e reexibir o mapa de 1927 com o controle de camadas e comparar os nomes das ruas.",
      criterio: "Rua com nome diferente em 1927 citada.", acao: "Alternar o controle de camadas («Ver layer»)." },
    { chave: "T5", rotulo: "T5 · Parques e rios", rotuloLongo: "T5 · Parques atravessados pelos rios", esperado: "modo", padrao: "P12",
      objetivo: "Articular texto e mapa para listar os parques citados que são atravessados ou limitados pelos rios destacados.",
      criterio: "Parques citados listados com a relação correta com os rios.", acao: "Acionar «Ver mapa» e explorar rios e parques." },
    { chave: "T6", rotulo: "T6 · Áudio", rotuloLongo: "T6 · Ouvir o áudio sobre Poty e voltar ao início", esperado: "audio", padrao: "P14",
      objetivo: "Encontrar o áudio sobre Poty, ouvir um trecho, sair do conteúdo e voltar ao início.",
      criterio: "Trecho do áudio reproduzido e retorno ao início.", acao: "Iniciar o áudio, ouvir um trecho e usar «Voltar ao início»." },
  ];
  const INTERACOES = [
    { chave: "zoom", rotulo: "Botões de zoom" }, { chave: "modo", rotulo: "Ver mapa / Ver história" },
    { chave: "camadas", rotulo: "Camadas" }, { chave: "imagens", rotulo: "Imagens abertas" },
    { chave: "pins", rotulo: "Pins" }, { chave: "mapa", rotulo: "Toques/cliques no mapa" },
    { chave: "audio", rotulo: "Áudio" }, { chave: "fora", rotulo: "Fora do capítulo" },
  ];
  // Perguntas e extremos do formulário aplicado (adaptação do NASA TLX, Hart & Staveland, 1988): escala de 1 a 20,
  // com 1 = «muito baixo» e 20 = «muito alto» em todas as perguntas. Em Desempenho a pergunta é sobre sucesso,
  // então a direção é inversa à do original (Perfeito–Fracasso).
  const NASA = [
    { chave: "mental", rotulo: "Mental", pergunta: "Quão mentalmente exigente foi a tarefa?", extremos: "1 muito baixo – 20 muito alto", direcao: "maior = mais demanda" },
    { chave: "fisica", rotulo: "Física", pergunta: "Quão fisicamente exigente foi a tarefa?", extremos: "1 muito baixo – 20 muito alto", direcao: "maior = mais demanda" },
    { chave: "temporal", rotulo: "Temporal", pergunta: "Quão apressado ou corrido foi o ritmo da tarefa?", extremos: "1 muito baixo – 20 muito alto", direcao: "maior = mais pressão de tempo percebida" },
    { chave: "esforco", rotulo: "Esforço", pergunta: "O quanto você teve que trabalhar (mental e fisicamente) para atingir seu nível de desempenho?", extremos: "1 muito baixo – 20 muito alto", direcao: "maior = mais esforço" },
    { chave: "frustracao", rotulo: "Frustração", pergunta: "Quão inseguro, desanimado, irritado, estressado e incomodado você se sentiu?", extremos: "1 muito baixo – 20 muito alto", direcao: "maior = mais frustração" },
    { chave: "desempenho", rotulo: "Desempenho (sucesso percebido)", destaque: true, pergunta: "Quão bem-sucedido você foi em realizar o que lhe foi pedido?", extremos: "1 muito baixo – 20 muito alto", direcao: "maior = mais sucesso percebido (inverso do original, em que maior = fracasso)" },
  ];
  // Regra de 18/12/2026: tempo medido (telemetria/transcrição, inclusive baixa precisão e até o encerramento) ou, sem medição, estimado no roteiro
  const PRECISAO_PONTUAL = new Set(["segundos", "aproximada", "baixa", "até encerramento", "roteiro", "roteiro (ajustado)"]);
  function trocaURL(...args) { try { history.replaceState(...args); } catch (e) { /* visualizador em moldura: segue sem atualizar a URL */ } }
  const minusc = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  const pct = (n, N) => (N ? pf.format(n / N) : "—");
  const frac = (n, N) => `${pct(n, N)} · ${n}/${N}`;

  function quantil(arr, q) {
    const a = arr.filter((v) => v !== null && v !== undefined && !Number.isNaN(v)).sort((x, y) => x - y);
    if (!a.length) return null;
    const pos = (a.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return a[lo] + (a[hi] - a[lo]) * (pos - lo);
  }
  const mediana = (a) => quantil(a, 0.5);
  const media = (a) => { const b = a.filter((v) => v !== null && v !== undefined); return b.length ? b.reduce((x, y) => x + y, 0) / b.length : null; };


  /* ---------- cálculos compartilhados (a comparação por tarefa e as seções detalhadas usam os mesmos) ---------- */
  // classificação do tempo de cada registro sessão × tarefa (categorias da fonte: status_tempo e precisao_tempo)
  const ESTADOS_TEMPO = [
    { chave: "valido", rotulo: "Tempo de conclusão válido", nota: "concluída, com tempo medido ou, sem medição, estimado no roteiro" },
    { chave: "baixa", rotulo: "Conclusão com tempo de baixa precisão" },
    { chave: "nao_alc", rotulo: "Tempo até resposta final não alcançada" },
    { chave: "encerr_c", rotulo: "Concluída, tempo só até encerramento indeterminado" },
    { chave: "encerr", rotulo: "Tempo até desistência, pulo ou encerramento (não concluída)" },
    { chave: "limites", rotulo: "Só limites temporais" },
    { chave: "impedida", rotulo: "Impedida (falha técnica)" },
    { chave: "indisp", rotulo: "Tempo indisponível" },
  ];
  function estadoTempo(x) {
    if (x.res === "completo" && x.tc !== null && PRECISAO_PONTUAL.has(x.prec)) return "valido";
    if (x.res === "completo" && x.tc !== null) return "baixa";
    if (x.res === "não alcançado" && x.tc !== null) return "nao_alc";
    if (x.te !== null) return x.res === "completo" ? "encerr_c" : "encerr";
    if (x.prec === "somente limites") return "limites";
    if (x.estrato === "impedida (falha técnica)") return "impedida";
    return "indisp";
  }
  const tempoValido = (x) => estadoTempo(x) === "valido";
  const C = {
    conclusao(T) {
      const n = T.filter((x) => x.res === "completo").length;
      return { n, N: T.length, nao: T.filter((x) => x.res === "não alcançado").length, puladas: T.filter((x) => x.estrato === "não alcançado (pulada)").length,
        indet: T.filter((x) => x.res === "indeterminado").length, imped: T.filter((x) => x.estrato === "impedida (falha técnica)").length,
        ajuda: T.filter((x) => x.ajuda === "com ajuda").length };
    },
    interacao(T) {
      const ob = T.filter((x) => x.inter === "sim" || x.inter === "não");
      return { n: ob.filter((x) => x.inter === "sim").length, N: ob.length, naoObs: T.length - ob.length };
    },
    tempo(T) {
      const v = T.filter(tempoValido).map((x) => x.tc);
      const cat = Object.fromEntries(ESTADOS_TEMPO.map((e) => [e.chave, 0]));
      for (const x of T) cat[estadoTempo(x)] += 1;
      return { valores: v.slice().sort((a, b) => a - b), n: v.length, concl: T.filter((x) => x.res === "completo").length, med: mediana(v), q1: quantil(v, 0.25), q3: quantil(v, 0.75), cat, N: T.length };
    },
    // telemetria de uma categoria de ação: cobertura, tarefas com ≥1 ação, quantidade de ações e fonte
    telemetria(T, cat) {
      const cob = T.filter((x) => x.g[cat] !== null && x.g[cat] !== undefined);
      const fonte = [0, 0, 0];
      for (const x of cob) { const f = (x.ev || {})[cat]; if (f) f.forEach((n, i) => { fonte[i] += n; }); }
      return { cob: cob.length, N: T.length, com: cob.filter((x) => x.g[cat] > 0).length, acoes: cob.reduce((a, x) => a + (x.g[cat] || 0), 0), fonte };
    },
    friccaoTarefa(S, E, tk) {
      const e = E.filter((x) => x.t === tk);
      const imp = { grave: 0, moderado: 0, leve: 0, indeterminado: 0 };
      e.forEach((x) => { imp[x.imp] = (imp[x.imp] || 0) + 1; });
      return { sess: new Set(e.map((x) => x.s)).size, N: S.length, eps: e.length, imp };
    },
    padraoSessoes(E, p) { return new Set(E.filter((x) => x.p === p).map((x) => x.s)); },
  };
  const txtFonte = (f) => `JS ${f[0]} · PostHog ${f[1]} · ambos ${f[2]}`;
  const segs = (v) => (v === null || v === undefined ? "—" : `${nf.format(Math.round(v))} s`);

  /* ---------- estado (também na URL, para compartilhar) ---------- */
  const qs = new URLSearchParams(location.search);
  const estado = {
    disp: ["ambos", "desktop", "smartphone"].includes(qs.get("disp")) ? qs.get("disp") : "ambos",
    amostra: qs.get("amostra") === "todas" ? "todas" : "elegível",
    tarefa: TAREFAS.some((t) => t.chave === qs.get("tarefa")) ? qs.get("tarefa") : "T1",
  };
  document.querySelectorAll('input[name="disp"]').forEach((i) => { i.checked = i.value === estado.disp; });
  document.querySelectorAll('input[name="amostra"]').forEach((i) => { i.checked = i.value === estado.amostra; });
  function atualizaURL() {
    const p = new URLSearchParams(location.search);
    p.delete("disp"); p.delete("amostra"); p.delete("tarefa");
    if (estado.disp !== "ambos") p.set("disp", estado.disp);
    if (estado.amostra !== "elegível") p.set("amostra", estado.amostra);
    if (estado.tarefa !== "T1") p.set("tarefa", estado.tarefa);
    trocaURL(null, "", p.toString() ? "?" + p : location.pathname);
  }
  document.querySelector(".filtros").addEventListener("change", (e) => {
    if (e.target.name === "disp" || e.target.name === "amostra") {
      estado[e.target.name] = e.target.value;
      atualizaURL();
      render();
    }
  });
  const selTarefa = document.getElementById("sel-tarefa");
  if (selTarefa) selTarefa.addEventListener("change", (e) => {
    if (e.target.name === "tarefa") { estado.tarefa = e.target.value; atualizaURL(); comparacaoTarefa(recorte()); }
  });

  /* ---------- recorte ---------- */
  function recorte() {
    const sess = D.sessoes.filter((s) => (estado.amostra === "todas" || s.amostra === "elegível") && (estado.disp === "ambos" || s.disp === estado.disp));
    const ids = new Set(sess.map((s) => s.id));
    const porId = Object.fromEntries(D.sessoes.map((s) => [s.id, s]));
    const tarefas = D.tarefas.filter((t) => ids.has(t.s)).map((t) => Object.assign({ disp: porId[t.s].disp }, t));
    const epis = D.episodios.filter((e) => ids.has(e.s)).map((e) => Object.assign({ disp: porId[e.s].disp }, e));
    const series = DISP.filter((d) => estado.disp === "ambos" || d.chave === estado.disp);
    return { sess, tarefas, epis, series, porDisp: (lista, d) => lista.filter((x) => x.disp === d) };
  }

  const phCobre = (x) => x.ph && x.ph.cob;
  const phAlinhado = (x) => x.ph && x.ph.cob && x.ph.recargas !== null && x.ph.recargas !== undefined;

  /* ---------- KPIs ---------- */
  function kpis(R) {
    const box = document.getElementById("kpis");
    box.replaceChildren();
    const defs = [
      { rotulo: "Sessões", f: (d) => { const n = R.porDisp(R.sess, d).length; return { v: String(n), base: estado.amostra === "todas" ? "todas as sessões coletadas" : "sessões elegíveis" }; } },
      { rotulo: "Tarefas concluídas", f: (d) => { const t = R.porDisp(R.tarefas, d); const n = t.filter((x) => x.res === "completo").length; return { v: pct(n, t.length), base: `${n}/${t.length} tarefas` }; } },
      { rotulo: "Interação esperada observada", f: (d) => { const t = R.porDisp(R.tarefas, d).filter((x) => x.inter === "sim" || x.inter === "não"); const n = t.filter((x) => x.inter === "sim").length; return { v: pct(n, t.length), base: `${n}/${t.length} tarefas observáveis` }; } },
      { rotulo: "Mediana do tempo de conclusão", f: (d) => { const T = R.porDisp(R.tarefas, d); const v = T.filter(tempoValido).map((x) => x.tc); const m = mediana(v); return { v: m === null ? "—" : nf.format(Math.round(m)) + " s", base: `${v.length} de ${T.filter((x) => x.res === "completo").length} conclusões com tempo válido` }; } },
      { rotulo: "Sessões com fricção grave", f: (d) => { const s = R.porDisp(R.sess, d); const g = new Set(R.porDisp(R.epis, d).filter((e) => e.imp === "grave").map((e) => e.s)); return { v: pct(g.size, s.length), base: `${g.size}/${s.length} sessões com ≥1 episódio grave` }; } },
      { rotulo: "Avaliação global positiva", f: (d) => { const s = R.porDisp(R.sess, d); const g = s.filter((x) => x.sat.status === "avaliação global"); const n = g.filter((x) => x.sat.pol === "positiva").length; return { v: pct(n, g.length), base: `${n}/${g.length} sessões com avaliação global` }; } },
      { rotulo: "Recarregamento da página (PostHog)", f: (d) => { const s = R.porDisp(R.sess, d).filter(phAlinhado); const n = s.filter((x) => x.ph.recargas > 0).length; return { v: s.length ? pct(n, s.length) : "—", base: `${n}/${s.length} sessões com PostHog alinhado` }; } },
      { rotulo: "Frustração (NASA-TLX, mediana)", f: (d) => { const v = R.porDisp(R.sess, d).map((x) => x.nasa.frustracao); const m = mediana(v); return { v: m === null ? "—" : nf.format(m), base: "escala 1–20; maior = mais frustração" }; } },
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

  /* ---------- Comparação por tarefa (prioridade da atualização) ---------- */
  const ROT_CAT = Object.fromEntries(INTERACOES.map((i) => [i.chave, i.rotulo]));
  function blocoComp(col, titulo, fonte) {
    const b = h("div", { class: "ct-bloco" }, col);
    const cab = h("div", { class: "ct-bloco-cab" }, b);
    h("h4", {}, cab, titulo);
    if (fonte) h("span", { class: "fonte" }, cab, fonte);
    return b;
  }
  function linhaValor(b, valor, texto) {
    const p = h("p", { class: "ct-valor" }, b);
    h("strong", {}, p, valor);
    if (texto) p.appendChild(document.createTextNode(" " + texto));
    return p;
  }
  function barraMini(b, frac, classe) {
    const w = h("div", { class: "barra-mini", "aria-hidden": "true" }, b);
    const f = h("span", { class: `fill-bg-${classe}` }, w);
    f.style.width = `${Math.max(0, Math.min(1, frac || 0)) * 100}%`;
  }
  function dadosTarefa(R, d, tk) {
    const S = R.porDisp(R.sess, d), ids = new Set(S.map((x) => x.id));
    const T = R.porDisp(R.tarefas, d).filter((x) => x.t === tk.chave);
    const E = R.porDisp(R.epis, d);
    const conc = C.conclusao(T), inter = C.interacao(T), tempo = C.tempo(T), tel = C.telemetria(T, tk.esperado);
    const fr = C.friccaoTarefa(S, E, tk.chave);
    const comPadrao = C.padraoSessoes(E, tk.padrao);
    const concl = new Set(T.filter((x) => x.res === "completo").map((x) => x.s));
    const cruz = { fc: 0, fn: 0, sc: 0, sn: 0 };
    for (const x of T) { const f = comPadrao.has(x.s), c = concl.has(x.s); cruz[(f ? "f" : "s") + (c ? "c" : "n")] += 1; }
    const todas = [0, 0, 0];
    T.forEach((x) => Object.values(x.ev || {}).forEach((f) => f.forEach((n, i) => { todas[i] += n; })));
    const js = S.filter((x) => x.js).length, phA = S.filter(phAlinhado).length;
    const rec = S.filter(phAlinhado).filter((x) => (x.ph.recargas_tarefa || {})[tk.chave]);
    return { S, T, E, conc, inter, tempo, tel, fr, comPadrao, cruz, todas, js, phA, rec, ids };
  }
  function comparacaoTarefa(R) {
    const sec = document.getElementById("tarefa");
    if (!sec) return;
    const tk = TAREFAS.find((t) => t.chave === estado.tarefa);
    document.querySelectorAll('input[name="tarefa"]').forEach((i) => { i.checked = i.value === tk.chave; });
    const cab = document.getElementById("ct-cabecalho");
    cab.replaceChildren();
    h("h3", {}, cab, tk.rotuloLongo);
    const dl = h("dl", { class: "ct-def" }, cab);
    for (const [k, v] of [["Objetivo", tk.objetivo], ["Critério de conclusão", tk.criterio + " Registro «Concluído» no roteiro da sessão, conforme o gabarito."], ["Interação esperada", tk.acao], ["Fricção-chave", `${tk.padrao} · ${D.padroes[tk.padrao] || ""}`]]) {
      const w = h("div", {}, dl); h("dt", {}, w, k); h("dd", {}, w, v);
    }
    const box = document.getElementById("ct-colunas");
    box.replaceChildren();
    const dados = {};
    for (const se of R.series) {
      const X = dados[se.chave] = dadosTarefa(R, se.chave, tk);
      const col = h("article", { class: `ct-col ct-${se.classe}`, "aria-label": `${tk.rotulo}, ${se.rotulo}` }, box);
      const tit = h("h3", { class: "ct-col-titulo" }, col);
      h("i", { class: `chave chave-${se.classe}` }, tit);
      tit.appendChild(document.createTextNode(` ${se.rotulo} · ${X.S.length} sessões`));

      let b = blocoComp(col, "Eficácia", "roteiro da sessão");
      linhaValor(b, pct(X.conc.n, X.conc.N), `${X.conc.n} de ${X.conc.N} participantes concluíram`);
      barraMini(b, X.conc.N ? X.conc.n / X.conc.N : 0, se.classe);
      h("p", { class: "ct-det" }, b, `Não alcançadas: ${X.conc.nao}${X.conc.puladas ? ` (${X.conc.puladas} pulada${X.conc.puladas > 1 ? "s" : ""})` : ""} · indeterminadas: ${X.conc.indet} · com ajuda: ${X.conc.ajuda}`);

      b = blocoComp(col, "Interação esperada", "telemetria");
      linhaValor(b, X.inter.N ? pct(X.inter.n, X.inter.N) : "—", `observada em ${X.inter.n} de ${X.inter.N} tarefas que permitiam observá-la`);
      barraMini(b, X.inter.N ? X.inter.n / X.inter.N : 0, se.classe);
      h("p", { class: "ct-det" }, b, X.inter.naoObs ? `${X.inter.naoObs} tarefa${X.inter.naoObs > 1 ? "s" : ""} sem condição de observação (fora do denominador).` : "Todas as tarefas permitiam observação.");

      b = blocoComp(col, "Eficiência", "tempo da tarefa");
      linhaValor(b, segs(X.tempo.med), X.tempo.n ? "mediana do tempo de conclusão" : "sem mediana: nenhuma conclusão com tempo válido");
      h("p", { class: "ct-destaque" }, b, `${se.rotulo}: ${X.tempo.n} de ${X.tempo.concl} conclusões com tempo válido`);
      if (X.tempo.n) h("p", { class: "ct-det" }, b, `Valores: ${X.tempo.valores.map((v) => nf.format(Math.round(v))).join(", ")} s${X.tempo.n > 1 ? ` · Q1–Q3 ${segs(X.tempo.q1)}–${segs(X.tempo.q3)}` : ""}`);
      h("p", { class: "ct-det" }, b, `Demais registros: ${X.tempo.cat.limites} só com limites · ${X.tempo.cat.encerr_c} ${X.tempo.cat.encerr_c === 1 ? "conclusão" : "conclusões"} com tempo só até encerramento indeterminado · ${X.tempo.cat.encerr} até desistência ou encerramento sem conclusão · ${X.tempo.cat.nao_alc} até resposta não alcançada · ${X.tempo.cat.baixa} conclusão de baixa precisão · ${X.tempo.cat.indisp + X.tempo.cat.impedida} sem tempo.`);

      b = blocoComp(col, "Telemetria", "JS e PostHog");
      const rc = ROT_CAT[tk.esperado];
      linhaValor(b, X.tel.cob ? pct(X.tel.com, X.tel.cob) : "—", `das tarefas cobertas tiveram ≥1 ação de «${minusc(rc)}» (${X.tel.com} de ${X.tel.cob})`);
      h("p", { class: "ct-det" }, b, `Quantidade de ações de «${minusc(rc)}»: ${X.tel.acoes} (${txtFonte(X.tel.fonte)}). Cobertura: ${X.tel.cob} de ${X.tel.N} tarefas; ${X.tel.N - X.tel.cob} sem cobertura da fonte (não é zero).`);
      h("p", { class: "ct-det" }, b, `Todas as ações registradas na tarefa: ${X.todas[0] + X.todas[1] + X.todas[2]} (${txtFonte(X.todas)}). Sessões com JS: ${X.js}/${X.S.length}; com PostHog alinhado: ${X.phA}/${X.S.length}.`);
      if (tk.chave === "T6") {
        const ouv = X.inter;
        h("p", { class: "ct-alerta" }, b, `Limitação de captura: o controle de áudio quase não gera evento na telemetria. ${pct(X.tel.com, X.tel.cob)} aqui não significa que o áudio não foi ouvido; a interação esperada da T6 é o comando de retorno ao início, registrado pela telemetria em ${ouv.n} de ${ouv.N} tarefas.`);
      }
      if (X.rec.length) h("p", { class: "ct-det" }, b, `Recarga da página durante esta tarefa: ${X.rec.length} de ${X.phA} sessões com PostHog alinhado (${X.rec.map((x) => `${x.id}: ${((x.ph.recargas_efeito || {})[tk.chave] || []).join(", ") || "efeito não determinado"}`).join("; ")}).`);

      b = blocoComp(col, "Fricção", "episódios consolidados");
      linhaValor(b, pct(X.fr.sess, X.fr.N), `das sessões com ≥1 episódio nesta tarefa (${X.fr.sess} de ${X.fr.N}; ${X.fr.eps} episódios)`);
      barraMini(b, X.fr.N ? X.fr.sess / X.fr.N : 0, se.classe);
      h("p", { class: "ct-det" }, b, `Impacto dos episódios: ${X.fr.imp.grave} grave${X.fr.imp.grave === 1 ? "" : "s"} · ${X.fr.imp.moderado} moderado${X.fr.imp.moderado === 1 ? "" : "s"} · ${X.fr.imp.leve} leve${X.fr.imp.leve === 1 ? "" : "s"} · ${X.fr.imp.indeterminado} indeterminado${X.fr.imp.indeterminado === 1 ? "" : "s"}`);
      h("p", { class: "ct-destaque" }, b, `${tk.padrao}: ${X.comPadrao.size} de ${X.S.length} sessões (${pct(X.comPadrao.size, X.S.length)}) · conclusão: ${X.conc.n} de ${X.conc.N} (${pct(X.conc.n, X.conc.N)})`);
      const tb = h("table", { class: "ct-cruz" }, b);
      const tr0 = h("tr", {}, h("thead", {}, tb));
      ["Mesmas pessoas", "Concluiu", "Não concluiu"].forEach((c, i) => h("th", { scope: "col", class: i ? "num" : "" }, tr0, c));
      const tbody = h("tbody", {}, tb);
      for (const [rot, a1, a2] of [[`Com ${tk.padrao}`, X.cruz.fc, X.cruz.fn], [`Sem ${tk.padrao}`, X.cruz.sc, X.cruz.sn]]) {
        const r = h("tr", {}, tbody); h("th", { scope: "row" }, r, rot); h("td", { class: "num" }, r, a1); h("td", { class: "num" }, r, a2);
      }

      b = blocoComp(col, "Evidência qualitativa", "episódio anonimizado");
      const ev = (D.evidencias || []).find((x) => x.tipo === "tarefa" && x.t === tk.chave && D.sessoes.find((s2) => s2.id === x.s).disp === se.chave && X.ids.has(x.s));
      if (!ev) h("p", { class: "ct-det" }, b, "Sem episódio do padrão-chave nesta tarefa e recorte.");
      else {
        h("p", { class: "ct-det" }, b, `Sessão ${ev.s} · ${ev.p} · impacto ${ev.imp} · detectado por ${ev.ms.length} modelo${ev.ms.length > 1 ? "s" : ""}${ev.linhas ? ` · linhas ${ev.linhas} da transcrição` : ""}`);
        h("p", {}, b, `Obstáculo: ${ev.obst}`);
        if (ev.efeito) h("p", {}, b, `Efeito: ${ev.efeito}`);
        if (ev.tel) h("p", { class: "ct-det" }, b, `Telemetria: ${ev.tel}`);
        h("p", { class: "ct-det" }, b, ev.cit ? `Fala: «${ev.cit}»` : "Fala literal fora do painel até a autorização de divulgação (ver arquivo de revisão).");
      }
    }
    // leitura conjunta
    const lei = document.getElementById("ct-leitura");
    lei.replaceChildren();
    h("h3", {}, lei, "Como ler esta tarefa");
    const ul = h("ul", {}, lei);
    const dd = dados.desktop, ss = dados.smartphone;
    const item = (t) => h("li", {}, ul, t);
    const compara = (a, b, rot) => {
      if (!a.N || !b.N) return null;
      const pa = a.n / a.N, pb = b.n / b.N, dif = Math.round((pb - pa) * 100);
      if (dif === 0) return `${rot}: ${a.n}/${a.N} no desktop e ${b.n}/${b.N} no smartphone (mesma proporção observada).`;
      return `${rot}: ${a.n}/${a.N} no desktop e ${b.n}/${b.N} no smartphone; frequência observada ${dif > 0 ? "maior" : "menor"} no smartphone (${dif > 0 ? "+" : ""}${dif} pp).`;
    };
    if (dd && ss) {
      item(compara(dd.conc, ss.conc, "Conclusão"));
      item(compara({ n: dd.comPadrao.size, N: dd.S.length }, { n: ss.comPadrao.size, N: ss.S.length }, `Sessões com ${tk.padrao}`));
    }
    for (const se of R.series) {
      const X = dados[se.chave];
      item(`${se.rotulo}: ${X.tempo.n} de ${X.tempo.concl} conclusões têm tempo válido; ${X.tempo.n < 5 ? "a mediana descreve poucos casos e não representa o grupo" : "a mediana descreve só quem concluiu com tempo válido"}.`);
      item(`${se.rotulo}, pessoas com ${tk.padrao}: ${X.cruz.fc} concluíram e ${X.cruz.fn} não; sem ${tk.padrao}: ${X.cruz.sc} concluíram e ${X.cruz.sn} não. Contagens agregadas iguais não identificam as mesmas pessoas.`);
    }
    if (tk.chave === "T3") item("Não há episódio consolidado sobre a distância citada no texto (o capítulo menciona cerca de 38 km de adutoras entre a represa e o reservatório). Os trechos de transcrição que discutem a posição do reservatório estão no arquivo de revisão, sem fala no painel.");
    if (tk.chave === "T6") item("Na T6 a interação esperada é o comando de retorno ao início; a telemetria de áudio é incompleta e não serve para afirmar ausência de reprodução.");
    item("Leitura descritiva: diferenças de frequência não foram testadas nesta página.");

    // resumo das seis tarefas
    const fig = document.getElementById("c-resumo-tarefas");
    fig.replaceChildren();
    const cap = h("figcaption", {}, fig);
    h("h3", {}, cap, "As seis tarefas lado a lado");
    h("p", { class: "sub" }, cap, "Mesmos cálculos da comparação acima, para todas as tarefas. Clique em uma linha para abrir a tarefa.");
    const w = h("div", { class: "rolagem" }, fig);
    const t = h("table", { class: "resumo-tarefas" }, w);
    const tr = h("tr", {}, h("thead", {}, t));
    const colunas = ["Tarefa", ...R.series.flatMap((se) => [`${se.rotulo}: concluíram`, `${se.rotulo}: tempo válido / conclusões`, `${se.rotulo}: mediana`, `${se.rotulo}: interação esperada`, `${se.rotulo}: fricção-chave`, `${se.rotulo}: graves na tarefa`])];
    colunas.forEach((c, i) => h("th", { scope: "col", class: i ? "num" : "" }, tr, c));
    const body = h("tbody", {}, t);
    for (const k of TAREFAS) {
      const r = h("tr", { class: k.chave === tk.chave ? "atual" : "", tabindex: "0" }, body);
      const abre = () => { estado.tarefa = k.chave; atualizaURL(); comparacaoTarefa(recorte()); document.getElementById("tarefa").scrollIntoView({ block: "start" }); };
      r.addEventListener("click", abre);
      r.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abre(); } });
      h("th", { scope: "row" }, r, `${k.rotulo} (${k.padrao})`);
      for (const se of R.series) {
        const X = dadosTarefa(R, se.chave, k);
        [`${X.conc.n}/${X.conc.N}`, `${X.tempo.n}/${X.tempo.concl}`, segs(X.tempo.med), `${X.inter.n}/${X.inter.N}`, `${X.comPadrao.size}/${X.S.length}`, X.fr.imp.grave].forEach((v) => h("td", { class: "num" }, r, v));
      }
    }
    G.nota(fig, "Tempo válido: tarefa concluída com tempo medido ou, sem medição, estimado no roteiro (regra de 18/12/2026). Fricção-chave: sessões com ≥1 episódio do padrão ligado à tarefa (T1 P21, T2 P10, T3 P08, T4 P07, T5 P12, T6 P14), em qualquer momento da sessão.");
  }

  /* ---------- Eficácia ---------- */
  function eficacia(R) {
    const fig = document.getElementById("c-conclusao");
    const corpo = G.cartao(fig, { titulo: "Resultado de cada tarefa", sub: "Todas as tarefas do recorte, por dispositivo: cor cheia = concluída; cinza = não alcançada; cinza claro = pulada; tracejado = indeterminada ou impedida (falha técnica). O rótulo traz quantas pessoas concluíram." });
    const SEG_RES = [
      { chave: "conc", rotulo: "Concluída", estilo: "cheio" },
      { chave: "nao", rotulo: "Não alcançada", estilo: "cinza" },
      { chave: "pul", rotulo: "Pulada", estilo: "cinza-claro" },
      { chave: "ind", rotulo: "Indeterminada ou impedida", estilo: "vazio" },
    ];
    const GX = window.GrafExtra;
    if (GX) {
      fig.insertBefore(GX.legenda(fig, R.series, SEG_RES), corpo);
      GX.empilhado100(corpo, {
        linhas: TAREFAS, series: R.series, segmentos: SEG_RES, espacoValor: 112,
        aria: "Barras empilhadas do resultado de cada tarefa, por dispositivo",
        contar: (l, se) => {
          const t = R.porDisp(R.tarefas, se.chave).filter((x) => x.t === l.chave);
          if (!t.length) return null;
          const c = (f) => t.filter(f).length;
          const pul = c((x) => x.estrato === "não alcançado (pulada)");
          const por = { conc: c((x) => x.res === "completo"), nao: c((x) => x.res === "não alcançado") - pul, pul, ind: c((x) => x.res === "indeterminado") };
          return { N: t.length, por, texto: `concluiu ${por.conc}/${t.length}`,
            tip: { titulo: l.rotuloLongo, linhas: [{ classe: se.classe, valor: frac(por.conc, t.length), rotulo: `${se.rotulo} · concluíram` }, { valor: String(por.nao), rotulo: "não alcançadas" }, { valor: String(por.pul), rotulo: "puladas" }, { valor: String(por.ind), rotulo: "indeterminadas ou impedidas" }],
              extra: `Concluídas com ajuda: ${c((x) => x.res === "completo" && x.ajuda === "com ajuda")}` } };
        },
      });
    }
    const linhas = [];
    for (const tk of TAREFAS) for (const se of R.series) {
      const t = R.porDisp(R.tarefas, se.chave).filter((x) => x.t === tk.chave);
      const c = (f) => t.filter(f).length;
      linhas.push([tk.rotulo, se.rotulo, c((x) => x.res === "completo"), c((x) => x.estrato === "não alcançado"), c((x) => x.estrato === "não alcançado (pulada)"),
        c((x) => x.res === "indeterminado"), c((x) => x.estrato === "impedida (falha técnica)"), c((x) => x.ajuda === "com ajuda"), t.length]);
    }
    G.tabela(fig, ["Tarefa", "Dispositivo", "Completas", "Não alcançadas", "Puladas", "Indeterminadas", "Impedidas", "Com ajuda", "Total"], linhas, { num: [2, 3, 4, 5, 6, 7, 8] });
    G.nota(fig, "Denominador: todas as tarefas do recorte. «Puladas» e «impedidas» estão contidas nas não alcançadas e indeterminadas, conforme o estrato de origem.");

    const fig2 = document.getElementById("c-interacao");
    const corpo2 = G.cartao(fig2, { titulo: "Interação esperada", sub: "Uso do controle previsto em cada tarefa (zoom, imagem, Ver mapa, camadas, retorno ao início), em todas as tarefas do recorte: cor cheia = usou; cinza = não usou; tracejado = a telemetria não permitia observar. O rótulo traz o uso entre as tarefas observáveis e quantas não eram observáveis." });
    const SEG_INT = [
      { chave: "sim", rotulo: "Usou", estilo: "cheio" },
      { chave: "nao", rotulo: "Não usou", estilo: "cinza" },
      { chave: "nobs", rotulo: "Não observável", estilo: "vazio" },
    ];
    if (GX) {
      fig2.insertBefore(GX.legenda(fig2, R.series, SEG_INT), corpo2);
      GX.empilhado100(corpo2, {
        linhas: TAREFAS, series: R.series, segmentos: SEG_INT, espacoValor: 150,
        aria: "Barras empilhadas da interação esperada por tarefa e dispositivo",
        contar: (l, se) => {
          const t = R.porDisp(R.tarefas, se.chave).filter((x) => x.t === l.chave);
          if (!t.length) return null;
          const sim = t.filter((x) => x.inter === "sim").length, nao = t.filter((x) => x.inter === "não").length;
          const por = { sim, nao, nobs: t.length - sim - nao }, ob = sim + nao;
          return { N: t.length, por, texto: ob ? `usou ${sim}/${ob}${por.nobs ? ` · ${por.nobs} n/obs.` : ""}` : "não observável",
            tip: { titulo: l.rotuloLongo, linhas: [{ classe: se.classe, valor: ob ? frac(sim, ob) : "—", rotulo: `${se.rotulo} · usou, entre as observáveis` }, { valor: String(nao), rotulo: "não usou" }, { valor: String(por.nobs), rotulo: "não observável" }],
              extra: `${t.length} tarefas no total` } };
        },
      });
    }
    const l2 = [];
    for (const tk of TAREFAS) for (const se of R.series) {
      const t = R.porDisp(R.tarefas, se.chave).filter((x) => x.t === tk.chave);
      l2.push([tk.rotulo, se.rotulo, t.filter((x) => x.inter === "sim").length, t.filter((x) => x.inter === "não").length, t.filter((x) => x.inter === "não observável").length]);
    }
    G.tabela(fig2, ["Tarefa", "Dispositivo", "Sim", "Não", "Não observável"], l2, { num: [2, 3, 4] });
    G.nota(fig2, "As barras somam todas as tarefas do recorte. O percentual do rótulo e do «?» usa só as tarefas em que a interação era observável (usou + não usou), como o indicador da visão geral. Fonte: eventos de telemetria na janela da tarefa. Sensibilidade, somando a anotação do roteiro em tarefas sem registro: " + R.series.map((se) => { const t = R.porDisp(R.tarefas, se.chave).map((x) => x.inter_rot || x.inter).filter((v) => v === "sim" || v === "não"); return `${se.rotulo} ${t.filter((v) => v === "sim").length}/${t.length}`; }).join("; ") + ". Essas anotações coincidem com o desfecho da própria tarefa e, por isso, não integram o indicador principal.");

    /*const fig3 = document.getElementById("c-condicional");
    fig3.replaceChildren();
    const cap = h("figcaption", {}, fig3);
    h("h3", {}, cap, "Conclusão conforme o uso da interação esperada");
    h("p", { class: "sub" }, cap, "Quem usou o controle previsto concluiu mais? Associação descritiva, sem teste estatístico.");
    const cab = ["Tarefa"];
    for (const se of R.series) cab.push(`${se.rotulo}: usou`, `${se.rotulo}: não usou`);
    const l3 = TAREFAS.map((tk) => {
      const row = [tk.rotulo];
      for (const se of R.series) {
        const t = R.porDisp(R.tarefas, se.chave).filter((x) => x.t === tk.chave);
        for (const cond of ["sim", "não"]) {
          const c = t.filter((x) => x.inter === cond);
          const n = c.filter((x) => x.res === "completo").length;
          row.push(c.length ? `${n}/${c.length} (${pct(n, c.length)})` : "—");
        }
      }
      return row;
    });
    const w = h("div", { class: "rolagem" }, fig3);
    const tb = h("table", {}, w);
    const tr = h("tr", {}, h("thead", {}, tb));
    cab.forEach((c, i) => h("th", { scope: "col", class: i ? "num" : "" }, tr, c));
    const body = h("tbody", {}, tb);
    for (const r of l3) { const rr = h("tr", {}, body); r.forEach((c, i) => h("td", { class: i ? "num" : "" }, rr, c)); }
    G.nota(fig3, "Cada célula: concluídas / tarefas com aquela condição. Tarefas com interação não observável ficam fora. Interação esperada: T1 botões de zoom; T2 abrir a imagem; T3 e T5 Ver mapa; T4 camadas; T6 áudio e retorno ao início.");
  */
  }

  /* ---------- Eficiência ---------- */
  function eficiencia(R) {
    const fig = document.getElementById("c-tempos");
    const corpo = G.cartao(fig, { titulo: "Tempo de conclusão por tarefa", sub: "Cada ponto é uma tarefa concluída, com o tempo medido na telemetria e na transcrição ou, sem medição, estimado no roteiro, em segundos. Toque ou passe o ponteiro num ponto para ver a sessão.", series: R.series, marca: "ponto", extraLegenda: [["mediana", "mediana do grupo"]] });
    const pontos = (tk, se) => R.porDisp(R.tarefas, se.chave).filter((x) => x.t === tk.chave && tempoValido(x))
      .map((x) => ({ v: x.tc, rotulo: x.s, extra: `precisão: ${x.prec}` }));
    const todos = R.tarefas.filter(tempoValido).map((x) => x.tc);
    const max = Math.max(120, Math.ceil((Math.max(0, ...todos) + 10) / 60) * 60);
    const passoT = max > 360 ? 120 : 60;
    const maxT = Math.ceil(max / passoT) * passoT;
    const ticks = []; for (let t = 0; t <= maxT; t += passoT) ticks.push(t);
    G.tira(corpo, {
      grupos: TAREFAS, series: R.series, max: maxT, ticks, formato: (v) => `${v} s`, altura: 320, aria: "Tempos de conclusão por tarefa, em segundos",
      pontos, mediana: (tk, se) => mediana(pontos(tk, se).map((p) => p.v)), semPontos: () => "sem tempo",
    });
    // bases junto ao gráfico, legíveis sem passar o ponteiro
    const bases = h("div", { class: "bases-tempo", "aria-label": "Base de cada grupo" }, fig);
    for (const tk of TAREFAS) {
      const d = h("div", {}, bases);
      h("b", {}, d, tk.rotulo);
      for (const se of R.series) {
        const X = C.tempo(R.porDisp(R.tarefas, se.chave).filter((x) => x.t === tk.chave));
        h("p", {}, d, `${se.rotulo}: ${X.n} de ${X.concl} conclusões com tempo válido${X.n ? ` · mediana ${segs(X.med)} · valores ${X.valores.map((v) => nf.format(Math.round(v))).join(", ")} s` : ""}`);
      }
    }
    const linhas = [];
    for (const tk of TAREFAS) for (const se of R.series) {
      const T = R.porDisp(R.tarefas, se.chave).filter((x) => x.t === tk.chave);
      const X = C.tempo(T);
      const lim = T.filter((x) => estadoTempo(x) === "limites");
      const te = T.filter((x) => estadoTempo(x) === "encerr").map((x) => x.te);
      linhas.push([tk.rotulo, se.rotulo, X.N, X.concl, X.cat.valido, segs(X.med), X.n > 1 ? `${segs(X.q1)}–${segs(X.q3)}` : "—", X.cat.baixa, X.cat.encerr_c, X.cat.nao_alc, X.cat.encerr, segs(mediana(te)), X.cat.limites,
        lim.length ? `${segs(mediana(lim.map((x) => x.li)))}–${segs(mediana(lim.map((x) => x.ls)))}` : "—", X.cat.impedida + X.cat.indisp]);
    }
    G.tabela(fig, ["Tarefa", "Dispositivo", "Participantes", "Concluídas", "Tempo de conclusão válido", "Mediana", "Q1–Q3", "Conclusão c/ precisão baixa", "Concluída, tempo só até encerramento indeterminado", "Até resposta não alcançada", "Até desistência, pulo ou encerramento (não concluída)", "Mediana até encerramento (não concluídas)", "Só limites", "Limites medianos", "Sem tempo (desistência ou impedida)"], linhas,
      { num: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], resumo: "Ver tabela: categorias de tempo por tarefa" });
    G.nota(fig, "Regra dos tempos (18/12/2026), nesta ordem: (1) tempo medido na telemetria e na transcrição, em segundos ou aproximado, inclusive o de baixa precisão e, nas tarefas concluídas, o tempo até o encerramento do registro; (2) sem medição, o tempo estimado no roteiro, em minutos (0 min = 30 s), ajustado ao intervalo medido quando o contradiz; (3) sem tempo no roteiro, a tarefa conta como desistência, sem tempo. Os tempos do roteiro têm precisão de minuto: valores redondos, como 60 s ou 120 s, vêm deles.");
    G.nota(fig, "Cada tarefa entra em uma só categoria, na ordem da tabela; as categorias somam o número de participantes. Tempo até desistência ou encerramento, até resposta não alcançada e limites temporais não são tempo de conclusão e ficam fora das medianas. Até 23/11 o gráfico incluía também respostas não alcançadas com tempo registrado (3 no desktop e 8 no smartphone); elas agora aparecem na coluna própria. «Concluída, tempo só até encerramento indeterminado»: a tarefa foi concluída, mas a fonte registra o tempo até um encerramento de tipo indeterminado (status_tempo), e não o tempo de conclusão; fica fora da mediana até sua decisão.");

    // tempo na tarefa × duração da sessão; exploração fora do capítulo
    const fig2 = document.getElementById("c-sessao-tempo");
    if (!fig2) return;
    fig2.replaceChildren();
    const cap = h("figcaption", {}, fig2);
    h("h3", {}, cap, "Tempo nas tarefas, duração do bloco de tarefas e navegação fora do capítulo");
    h("p", { class: "sub" }, cap, "O tempo de cada tarefa vai da apresentação ao cumprimento do objetivo. A duração do bloco (apresentação da T1 até o encerramento da T6) inclui a leitura da narrativa entre as tarefas e não é soma dos tempos das tarefas.");
    const L2 = R.series.map((se) => {
      const S = R.porDisp(R.sess, se.chave), T = R.porDisp(R.tarefas, se.chave), E = R.porDisp(R.epis, se.chave);
      const dur = S.filter((x) => x.dur).map((x) => x.dur.s / 60);
      const cobFora = T.filter((x) => x.g.fora !== null && x.g.fora !== undefined);
      const comFora = cobFora.filter((x) => x.g.fora > 0);
      const expl = new Set(E.filter((e) => e.fase === "exploração livre").map((e) => e.s));
      return [se.rotulo, `${dur.length}/${S.length}`, dur.length ? `${nf.format(Math.round(mediana(dur)))} min` : "—", dur.length > 1 ? `${nf.format(Math.round(quantil(dur, 0.25)))}–${nf.format(Math.round(quantil(dur, 0.75)))} min` : "—",
        `${comFora.length}/${cobFora.length}`, `${new Set(comFora.map((x) => x.s)).size}/${new Set(cobFora.map((x) => x.s)).size}`, `${expl.size}/${S.length}`];
    });
    G.tabela(fig2, ["Dispositivo", "Sessões com duração do bloco", "Duração do bloco (mediana)", "Q1–Q3", "Tarefas com ação fora do capítulo (telemetria)", "Sessões com ação fora do capítulo", "Sessões com episódio em exploração livre (transcrição)"], L2, { num: [1, 2, 3, 4, 5, 6], resumo: "Ver tabela" }).open = true;
    G.nota(fig2, "Duração do bloco: calculada pelas janelas das tarefas quando a apresentação da T1 e o encerramento da T6 têm horário na mesma base (relógio ou gravação); a incerteza de cada sessão está em janelas_das_tarefas.csv. Navegação fora do capítulo só é afirmada quando há registro: ação da telemetria fora do capítulo da tarefa (denominador = tarefas com cobertura) ou episódio codificado na fase «exploração livre». Nas demais sessões não há registro que sustente nem descarte exploração espontânea.");
  }

  /* ---------- Interações (telemetria) ---------- */
  function interacoes(R) {
    const fig = document.getElementById("c-telemetria");
    const corpo = G.cartao(fig, { titulo: "Tarefas com ao menos uma ação de cada tipo", sub: "Proporção das tarefas com cobertura da fonte em que a ação foi registrada pela telemetria (JavaScript do Story Map e PostHog). Toque numa célula para ver a quantidade de ações e a fonte.", extraLegenda: [["contorno", "interação esperada na tarefa (registrada na telemetria, como na seção Eficácia)"]] });
    const wrap = h("div", { class: "grade" }, corpo);
    const linhasTab = [];
    const ROTW = 170;
    const areas = R.series.map((se) => {
      const painel = h("div", {}, wrap);
      const tit = h("p", { class: "sub" }, painel);
      h("i", { class: `chave chave-${se.classe}` }, tit);
      tit.appendChild(document.createTextNode(" " + se.rotulo));
      return h("div", { class: "grafico" }, painel);
    });
    R.series.forEach((se, k) => {
      const area = areas[k];
      const svg = G.calor(area, {
        linhas: INTERACOES, colunas: TAREFAS.map((t) => ({ chave: t.chave, rotulo: t.chave })), classe: se.classe, rotW: ROTW,
        aria: `Mapa de calor de interações, ${se.rotulo}`,
        valor: (l, c) => {
          const T = R.porDisp(R.tarefas, se.chave).filter((x) => x.t === c.chave);
          const X = C.telemetria(T, l.chave);
          if (!X.cob) return null;
          const audioT6 = l.chave === "audio" && c.chave === "T6";
          return { v: X.com / X.cob, texto: pct(X.com, X.cob) + (audioT6 ? "*" : ""),
            tip: { titulo: `${l.rotulo} · ${TAREFAS.find((x) => x.chave === c.chave).rotuloLongo}`,
              linhas: [{ classe: se.classe, valor: pct(X.com, X.cob), rotulo: `${X.com}/${X.cob} tarefas com ≥1 ação` }, { valor: String(X.acoes), rotulo: "ações registradas" }],
              extra: (l.chave === "fora" ? "Eventos fora do capítulo da tarefa (JS/PostHog). " : `Fonte das ações: ${txtFonte(X.fonte)}. `) + `Sem cobertura: ${X.N - X.cob} tarefa(s).` + (audioT6 ? " *Captura limitada do áudio: 0% não indica que o áudio não foi ouvido." : "") } };
        },
      });
      const W = svg.viewBox.baseVal.width, esq = Math.min(ROTW, W * 0.42), cw = (W - esq) / TAREFAS.length;
      TAREFAS.forEach((tk, j) => {
        const i = INTERACOES.findIndex((x) => x.chave === tk.esperado);
        G.s("rect", { x: esq + cw * j + 1, y: 22 + i * 30 + 1, width: cw - 2, height: 28, rx: 4, fill: "none", stroke: "var(--ink)", "stroke-width": 1.5, "pointer-events": "none" }, svg);
      });
      for (const l of INTERACOES) {
        const row = [se.rotulo, l.rotulo];
        for (const tk of TAREFAS) {
          const X = C.telemetria(R.porDisp(R.tarefas, se.chave).filter((x) => x.t === tk.chave), l.chave);
          row.push(X.cob ? `${X.com}/${X.cob} · ${X.acoes} ações` : "sem cobertura");
        }
        linhasTab.push(row);
      }
    });
    G.tabela(fig, ["Dispositivo", "Ação", ...TAREFAS.map((t) => t.chave)], linhasTab, { num: [2, 3, 4, 5, 6, 7], resumo: "Ver tabela: tarefas com ≥1 ação / tarefas cobertas · quantidade de ações" });
    // de onde vem cada indicador
    const fontes = INTERACOES.filter((l) => l.chave !== "fora").map((l) => {
      const X = C.telemetria(R.tarefas, l.chave), tot = X.fonte[0] + X.fonte[1] + X.fonte[2];
      return [l.rotulo, tot, tot ? pct(X.fonte[0], tot) : "—", tot ? pct(X.fonte[1], tot) : "—", tot ? pct(X.fonte[2], tot) : "—"];
    });
    G.tabela(fig, ["Ação (telemetria)", "Ações no recorte", "Só JavaScript", "Só PostHog", "Nas duas fontes"], fontes, { num: [1, 2, 3, 4], resumo: "Ver tabela: fonte de cada ação registrada" });
    const ex = h("div", { class: "explica" }, fig);
    h("p", {}, ex, "Três origens: (1) JavaScript do Story Map (eventos de clique, camada, imagem, pin, áudio); (2) PostHog (autocaptura de cliques e cargas da página); (3) roteiro de observação, de onde vem a eficácia. A interação esperada é calculada a partir dos eventos de telemetria do controle previsto em cada tarefa. A telemetria conta ações; a interação esperada conta tarefas em que a ação prevista foi observada.");
    const t6 = R.series.map((se) => { const T = R.porDisp(R.tarefas, se.chave).filter((x) => x.t === "T6"); const X = C.telemetria(T, "audio"), I = C.interacao(T); return `${se.rotulo}: telemetria de áudio ${pct(X.com, X.cob)} (${X.com}/${X.cob}); retorno ao início registrado ${I.n}/${I.N}`; });
    h("p", {}, ex, `*Áudio na T6 — limitação de captura: o player de áudio quase não gera evento na telemetria. ${t6.join(" · ")}. Um valor de 0% aqui não indica ausência de reprodução.`);
    G.nota(fig, "Proporção = tarefas com ≥1 ação ÷ tarefas cobertas pela fonte. «Sem cobertura» (célula cinza, «—») é diferente de zero ação: a fonte não registrou aquela tarefa. Zoom por gesto (pinça, roda do mouse) e rolagem não são instrumentados.");
  }

  /* ---------- PostHog: cobertura e recarregamentos ---------- */
  function posthog(R) {
    const fig = document.getElementById("c-posthog");
    if (!fig) return;
    if (!D.sessoes.some((x) => x.ph)) { fig.hidden = true; return; }
    const corpo = G.cartao(fig, { titulo: "PostHog: cobertura e recarregamentos da página", sub: "Recarregamento = nova carga da página ($pageview do aparelho da pessoa participante) entre o início da T1 e o fim da T6.", series: R.series });
    const LIN = [
      { chave: "cob", rotulo: "PostHog registrou o teste", f: (S) => ({ n: S.filter(phCobre).length, N: S.length }) },
      { chave: "ali", rotulo: "Relógio alinhado às tarefas", f: (S) => ({ n: S.filter(phAlinhado).length, N: S.length }) },
      { chave: "rec", rotulo: "Recarregou durante o teste", f: (S) => { const A = S.filter(phAlinhado); return { n: A.filter((x) => x.ph.recargas > 0).length, N: A.length }; } },
      { chave: "tar", rotulo: "Recarregou dentro de uma tarefa", f: (S) => { const A = S.filter(phAlinhado); return { n: A.filter((x) => Object.keys(x.ph.recargas_tarefa || {}).length).length, N: A.length }; } },
    ];
    G.barrasH(corpo, {
      linhas: LIN, series: R.series, max: 1, ticks: [0, 0.5, 1], formato: (v) => pf.format(v), espacoValor: 92,
      valor: (l, se) => { const r = l.f(R.porDisp(R.sess, se.chave)); return r.N ? { v: r.n / r.N, texto: frac(r.n, r.N) } : null; },
    });
    const ex = h("div", { class: "explica" }, fig);
    const den = R.series.map((se) => { const S = R.porDisp(R.sess, se.chave); return `${se.rotulo}: ${S.filter(phAlinhado).length} de ${S.length} sessões`; }).join(" · ");
    h("p", {}, ex, "Como os relógios foram alinhados: (1) o horário do PostHog foi comparado ao do JavaScript por pares do mesmo evento (diferença estimada por sessão); (2) o JavaScript foi ligado à gravação por âncoras fala × ação ou, sem âncoras, pelo início anotado no roteiro; (3) as janelas das tarefas vêm do roteiro e da transcrição, com tolerância em segundos.");
    h("p", {}, ex, `Denominador dos recarregamentos: sessões em que o PostHog registrou o teste e o relógio ficou alinhado às tarefas (${den}). Sessões sem PostHog ou com relógio não alinhado ficam fora: não contam como zero.`);
    const cab = ["Tarefa", ...R.series.map((se) => `${se.rotulo}: sessões com recarga`), ...R.series.map((se) => `${se.rotulo}: o que aconteceu com o registro JS`)];
    const efeito = (A, tk) => { const l = A.filter((x) => (x.ph.recargas_tarefa || {})[tk]).map((x) => `${x.id}: ${((x.ph.recargas_efeito || {})[tk] || ["não determinado"]).join(", ")}`); return l.length ? l.join("; ") : "—"; };
    const linhas = TAREFAS.map((tk) => [tk.rotulo, ...R.series.map((se) => { const A = R.porDisp(R.sess, se.chave).filter(phAlinhado); return `${A.filter((x) => (x.ph.recargas_tarefa || {})[tk.chave]).length}/${A.length}`; }),
      ...R.series.map((se) => efeito(R.porDisp(R.sess, se.chave).filter(phAlinhado), tk.chave))]);
    linhas.push(["Entre tarefas", ...R.series.map((se) => { const A = R.porDisp(R.sess, se.chave).filter(phAlinhado); return `${A.filter((x) => x.ph.recargas > Object.values(x.ph.recargas_tarefa || {}).reduce((a, b) => a + b, 0)).length}/${A.length}`; }), ...R.series.map(() => "—")]);
    const conf = R.sess.filter((x) => x.perfil && typeof x.perfil.nav_confere === "boolean");
    linhas.push(["Navegador informado = registrado", ...R.series.map((se) => { const c = conf.filter((x) => x.disp === se.chave); return `${c.filter((x) => x.perfil.nav_confere).length}/${c.length}`; }), ...R.series.map(() => "—")]);
    G.tabela(fig, cab, linhas, { num: R.series.map((_, i) => i + 1), resumo: "Ver tabela: recargas por tarefa e efeito no registro" });
    const M = D.meta.posthog || {};
    G.nota(fig, `«Registro JS reiniciado»: uma nova sessão de registro do JavaScript começa até 30 s depois da recarga, ou seja, o registro da tarefa ficou dividido em dois; os eventos continuam contados na tarefa. A exportação tem ${nf.format(M.eventos_exportados || 0)} eventos de ${M.sessoes_na_exportacao || 0} sessões; ${nf.format(M.eventos_ja_usados || 0)} já estavam na análise de telemetria e ${M.eventos_outro_aparelho || 0} vieram de outro aparelho e ficam fora. Recarga pode ser manual ou do navegador ao voltar de outro aplicativo (como a chamada); o PostHog não distingue.`);
  }

  /* ---------- Fricções ---------- */
  // regra descritiva dos destaques (declarada no painel; ajustável aqui)
  const LIMIAR_FREQ = 1 / 3, LIMIAR_PP = 15;
  let ordemPadroes = qs.get("ordem") || "dif";
  function destaquePadrao(pd, ps) {
    const dif = (ps - pd) * 100;
    if (dif >= LIMIAR_PP) return { chave: "smartphone", rotulo: "frequência observada maior no smartphone" };
    if (dif <= -LIMIAR_PP) return { chave: "desktop", rotulo: "frequência observada maior no desktop" };
    if (pd >= LIMIAR_FREQ && ps >= LIMIAR_FREQ) return { chave: "ambos", rotulo: "frequente nos dois dispositivos" };
    return null;
  }
  function friccoes(R) {
    const sessN = (d) => R.porDisp(R.sess, d).length;
    const comPadrao = (d, p) => new Set(R.porDisp(R.epis, d).filter((e) => e.p === p).map((e) => e.s)).size;
    const prop = (d, p) => (sessN(d) ? comPadrao(d, p) / sessN(d) : null);
    const ambos = R.series.length === 2;
    const pads = Object.keys(D.padroes).map((p) => {
      const pd = prop("desktop", p), ps = prop("smartphone", p);
      const tag = ambos && pd !== null && ps !== null ? destaquePadrao(pd, ps) : null;
      return { chave: p, rotulo: `${p} ${D.padroes[p]}`, rotuloLongo: `${p} · ${D.padroes[p]}`, pd, ps, dif: ambos ? (ps - pd) * 100 : null, tag, destaque: !!tag };
    });
    const total = (p) => R.series.reduce((a, se) => a + (prop(se.chave, p.chave) || 0), 0);
    const graves = (p) => R.epis.filter((e) => e.p === p.chave && e.imp === "grave").length;
    const ORD = {
      dif: { rotulo: "diferença em pp (smartphone − desktop)", f: (a, b) => (b.dif ?? 0) - (a.dif ?? 0) },
      difd: { rotulo: "diferença em pp (desktop − smartphone)", f: (a, b) => (a.dif ?? 0) - (b.dif ?? 0) },
      freq: { rotulo: "frequência média nos dispositivos", f: (a, b) => total(b) - total(a) },
      grave: { rotulo: "episódios graves", f: (a, b) => graves(b) - graves(a) || total(b) - total(a) },
    };
    if (!ambos && ordemPadroes.startsWith("dif")) ordemPadroes = "freq";
    pads.sort((a, b) => (a.chave === "P99") - (b.chave === "P99") || ORD[ordemPadroes].f(a, b));
    const sel = document.getElementById("sel-ordem");
    if (sel) {
      sel.replaceChildren();
      for (const [k, o] of Object.entries(ORD)) if (ambos || !k.startsWith("dif")) h("option", { value: k }, sel, o.rotulo);
      sel.value = ordemPadroes;
      sel.onchange = () => { ordemPadroes = sel.value; const p = new URLSearchParams(location.search); p.set("ordem", sel.value); trocaURL(null, "", "?" + p); friccoes(recorte()); };
    }
    const fig = document.getElementById("c-padroes");
    const corpo = G.cartao(fig, { titulo: "Padrões de fricção: sessões afetadas", sub: `Proporção de sessões com ao menos um episódio do padrão (evidência compatível, contado como ocorrência). Ordem: ${ORD[ordemPadroes].rotulo}. Em negrito, padrões destacados pela regra abaixo.`, series: R.series });
    G.barrasH(corpo, {
      linhas: pads, series: R.series, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], formato: (v) => pf.format(v), espacoValor: 92, fracRotulo: 0.5,
      aria: "Barras de sessões afetadas por padrão de fricção",
      valor: (l, se) => { const N = sessN(se.chave); if (!N) return null; const n = comPadrao(se.chave, l.chave); return { v: n / N, texto: frac(n, N), tip: { titulo: l.rotuloLongo, linhas: [{ classe: se.classe, valor: frac(n, N), rotulo: `${se.rotulo} · sessões` }], extra: l.tag ? l.tag.rotulo : (l.dif !== null ? `Diferença ${l.dif > 0 ? "+" : ""}${Math.round(l.dif)} pp` : "") } }; },
    });
    if (ambos) {
      const fig2 = document.getElementById("c-padroes-dif");
      const c2 = G.cartao(fig2, { titulo: "Diferença entre dispositivos, com impacto ao lado", sub: "Smartphone − desktop, em pontos percentuais de sessões afetadas. A tabela mostra as contagens dos dois grupos e o impacto dos episódios." });
      G.diferenca(c2, { linhas: pads, max: 60, ticks: [-60, -30, 0, 30, 60], fracRotulo: 0.5, aria: "Diferença em pontos percentuais por padrão",
        valor: (l) => ({ v: l.dif, texto: `${l.dif > 0 ? "+" : ""}${Math.round(l.dif)} pp`, tip: { titulo: l.rotuloLongo, linhas: [{ classe: "desktop", valor: frac(comPadrao("desktop", l.chave), sessN("desktop")), rotulo: "desktop" }, { classe: "smartphone", valor: frac(comPadrao("smartphone", l.chave), sessN("smartphone")), rotulo: "smartphone" }], extra: l.tag ? l.tag.rotulo : "sem destaque pela regra" } }) });
      const imp = (d, p) => { const e = R.porDisp(R.epis, d).filter((x) => x.p === p); return `${e.length} (${e.filter((x) => x.imp === "grave").length} g · ${e.filter((x) => x.imp === "moderado").length} m)`; };
      G.tabela(fig2, ["Padrão", "Desktop: sessões", "Smartphone: sessões", "Diferença (pp)", "Destaque", "Desktop: episódios (graves · moderados)", "Smartphone: episódios (graves · moderados)"],
        pads.map((p) => [p.rotuloLongo, `${comPadrao("desktop", p.chave)}/${sessN("desktop")}`, `${comPadrao("smartphone", p.chave)}/${sessN("smartphone")}`, `${p.dif > 0 ? "+" : ""}${Math.round(p.dif)}`, p.tag ? p.tag.rotulo : "—", imp("desktop", p.chave), imp("smartphone", p.chave)]),
        { num: [1, 2, 3, 5, 6], resumo: "Ver tabela: contagens, diferença e impacto" });
      G.nota(fig2, `Regra dos destaques (descritiva, sem teste): «frequência observada maior» quando a diferença é de pelo menos ${LIMIAR_PP} pp; «frequente nos dois» quando o padrão aparece em pelo menos um terço das sessões de cada dispositivo e a diferença é menor que ${LIMIAR_PP} pp. Percentuais próximos não indicam que os dispositivos sejam equivalentes. Impacto: g = grave, m = moderado.`);
    } else {
      const fig2 = document.getElementById("c-padroes-dif"); fig2.replaceChildren(); h("p", { class: "sub" }, fig2, "A diferença entre dispositivos aparece quando o filtro «Ambos» está selecionado.");
    }
    G.tabela(fig, ["Padrão", ...R.series.flatMap((se) => [`${se.rotulo}: sessões`, `${se.rotulo}: episódios`, `${se.rotulo}: graves`])],
      pads.map((p) => [p.rotuloLongo, ...R.series.flatMap((se) => { const e = R.porDisp(R.epis, se.chave).filter((x) => x.p === p.chave); return [`${comPadrao(se.chave, p.chave)}/${sessN(se.chave)}`, e.length, e.filter((x) => x.imp === "grave").length]; })]),
      { num: R.series.flatMap((_, i) => [1 + i * 3, 2 + i * 3, 3 + i * 3]) });
    G.nota(fig, "Fonte: Episódios consolidados (Consolidado_friccoes.xlsx). Uma sessão conta uma vez por padrão.");
    interpretacaoCartografica(R);

    const TAR = [...TAREFAS.map((t) => ({ chave: t.chave, rotulo: t.rotulo, rotuloLongo: t.rotuloLongo })),
      { chave: "fora_de_tarefa", rotulo: "Fora de tarefa", rotuloLongo: "Fora de tarefa (abertura, transições, exploração livre)" },
      { chave: "indeterminada", rotulo: "Tarefa indeterminada" }];
    const fig2 = document.getElementById("c-friccao-tarefa");
    const corpo2 = G.cartao(fig2, { titulo: "Fricção por tarefa", sub: "Proporção de sessões com ao menos um episódio na tarefa.", series: R.series });
    G.barrasH(corpo2, {
      linhas: TAR, series: R.series, max: 1, ticks: [0, 0.5, 1], formato: (v) => pf.format(v), espacoValor: 92,
      valor: (l, se) => { const N = sessN(se.chave); if (!N) return null; const n = new Set(R.porDisp(R.epis, se.chave).filter((e) => e.t === l.chave).map((e) => e.s)).size; return { v: n / N, texto: frac(n, N) }; },
    });
    G.tabela(fig2, ["Tarefa", ...R.series.map((se) => `${se.rotulo}: episódios`)], TAR.map((t) => [t.rotuloLongo || t.rotulo, ...R.series.map((se) => R.porDisp(R.epis, se.chave).filter((e) => e.t === t.chave).length)]), { num: R.series.map((_, i) => i + 1) });

    const IMP = [{ chave: "grave", rotulo: "Grave" }, { chave: "moderado", rotulo: "Moderado" }, { chave: "leve", rotulo: "Leve" }, { chave: "indeterminado", rotulo: "Indeterminado" }];
    const fig3 = document.getElementById("c-impacto");
    const corpo3 = G.cartao(fig3, { titulo: "Episódios por sessão, por impacto", sub: "Média de episódios contados por sessão do recorte.", series: R.series });
    const medias = IMP.flatMap((im) => R.series.map((se) => { const N = sessN(se.chave); return N ? R.porDisp(R.epis, se.chave).filter((e) => e.imp === im.chave).length / N : 0; }));
    const mx = Math.max(1, Math.ceil(Math.max(...medias)));
    G.barrasH(corpo3, {
      linhas: IMP, series: R.series, max: mx, ticks: [0, mx / 2, mx], formato: (v) => nf.format(v), espacoValor: 64,
      valor: (l, se) => { const N = sessN(se.chave); if (!N) return null; const e = R.porDisp(R.epis, se.chave).filter((x) => x.imp === l.chave); const ns = new Set(e.map((x) => x.s)).size;
        return { v: e.length / N, texto: nf.format(e.length / N), tip: { titulo: `Impacto ${l.rotulo.toLowerCase()}`, linhas: [{ classe: se.classe, valor: nf.format(e.length / N), rotulo: `${se.rotulo} · episódios por sessão` }], extra: `${e.length} episódios · ${ns}/${N} sessões com ≥1` } }; },
    });
    G.tabela(fig3, ["Impacto", ...R.series.flatMap((se) => [`${se.rotulo}: episódios`, `${se.rotulo}: sessões com ≥1`])],
      IMP.map((im) => [im.rotulo, ...R.series.flatMap((se) => { const e = R.porDisp(R.epis, se.chave).filter((x) => x.imp === im.chave); return [e.length, `${new Set(e.map((x) => x.s)).size}/${sessN(se.chave)}`]; })]),
      { num: R.series.flatMap((_, i) => [1 + i * 2, 2 + i * 2]) });
  }

  /* ---------- Interpretação cartográfica: consulta por categorias documentadas ---------- */
  const FACETAS = {
    foco: { rotulo: "Pontos de atenção (padrões e elementos documentados)", cats: [
      { chave: "rol", rotulo: "Rolagem da história", regra: "padrões P01 e P02 ou elemento «Rolagem»", f: (e) => ["P01", "P02"].includes(e.p) || e.el === "Rolagem" },
      { chave: "img", rotulo: "Ampliação da imagem", regra: "padrões P10 e P11", f: (e) => ["P10", "P11"].includes(e.p) },
      { chave: "aud", rotulo: "Controle de áudio", regra: "padrão P14 ou elemento «Áudio»", f: (e) => e.p === "P14" || e.el === "Áudio" },
      { chave: "top", rotulo: "Nomes no mapa histórico", regra: "padrão P06 ou elemento «Topônimo»", f: (e) => e.p === "P06" || e.el === "Topônimo" },
      { chave: "ref", rotulo: "Perda de referência após zoom ou deslocamento", regra: "padrão P05", f: (e) => e.p === "P05" },
      { chave: "zoom", rotulo: "Controles de zoom e deslocamento", regra: "padrão P04 ou elementos de zoom/arrasto", f: (e) => e.p === "P04" || /zoom|Arrastar/i.test(e.el || "") },
      { chave: "txm", rotulo: "Ver mapa / Ver história (texto–mapa)", regra: "padrão P03 ou elementos «Ver mapa»/«Ver história»", f: (e) => e.p === "P03" || /^Ver (mapa|história)$/.test(e.el || "") },
    ] },
    efeito: { rotulo: "Efeito na compreensão (codificado no consolidado)", cats: ["dificultou a ligação texto–mapa", "dificultou a interpretação espacial", "comprometeu a comparação histórica", "interrompeu a leitura"].map((c) => ({ chave: c, rotulo: c.charAt(0).toUpperCase() + c.slice(1), regra: `efeito_compreensao contém «${c}»`, f: (e) => (e.ef || []).includes(c) })) },
    dim: { rotulo: "Dimensão (codificada no consolidado)", cats: ["acionamento da interface", "compreensão da narrativa e do mapa", "enunciado/protocolo"].map((c) => ({ chave: c, rotulo: c.charAt(0).toUpperCase() + c.slice(1), regra: `dimensao = «${c}»`, f: (e) => e.dim === c })) },
  };
  let facetaAtual = FACETAS[qs.get("faceta")] ? qs.get("faceta") : "foco";
  function interpretacaoCartografica(R) {
    const fig = document.getElementById("c-carto");
    if (!fig) return;
    const sel = document.getElementById("sel-faceta");
    if (sel && !sel.options.length) {
      for (const [k, f] of Object.entries(FACETAS)) h("option", { value: k }, sel, f.rotulo);
      sel.addEventListener("change", () => { facetaAtual = sel.value; const p = new URLSearchParams(location.search); p.set("faceta", sel.value); trocaURL(null, "", "?" + p); interpretacaoCartografica(recorte()); });
    }
    if (sel) sel.value = facetaAtual;
    const F = FACETAS[facetaAtual];
    const cats = F.cats.map((c) => Object.assign({ rotuloLongo: `${c.rotulo} (${c.regra})` }, c));
    const sessN = (d) => R.porDisp(R.sess, d).length;
    const corpo = G.cartao(fig, { titulo: `Fricções por ${minusc(F.rotulo)}`, sub: "Sessões com ≥1 episódio da categoria. Episódios podem estar em mais de uma categoria.", series: R.series });
    G.barrasH(corpo, { linhas: cats, series: R.series, max: 1, ticks: [0, 0.5, 1], formato: (v) => pf.format(v), espacoValor: 92, fracRotulo: 0.45,
      valor: (l, se) => { const N = sessN(se.chave); if (!N) return null; const e = R.porDisp(R.epis, se.chave).filter(l.f); const n = new Set(e.map((x) => x.s)).size;
        return { v: n / N, texto: frac(n, N), tip: { titulo: l.rotuloLongo, linhas: [{ classe: se.classe, valor: frac(n, N), rotulo: `${se.rotulo} · sessões` }], extra: `${e.length} episódios · ${e.filter((x) => x.imp === "grave").length} graves · ${e.filter((x) => x.imp === "moderado").length} moderados` } }; } });
    G.tabela(fig, ["Categoria", "Regra", ...R.series.flatMap((se) => [`${se.rotulo}: sessões`, `${se.rotulo}: episódios (graves · moderados)`])],
      cats.map((c) => [c.rotulo, c.regra, ...R.series.flatMap((se) => { const e = R.porDisp(R.epis, se.chave).filter(c.f); return [`${new Set(e.map((x) => x.s)).size}/${sessN(se.chave)}`, `${e.length} (${e.filter((x) => x.imp === "grave").length} · ${e.filter((x) => x.imp === "moderado").length})`]; })]),
      { num: R.series.flatMap((_, i) => [2 + i * 2, 3 + i * 2]), resumo: "Ver tabela e regras" });
    G.nota(fig, "Categorias documentadas: dimensão, efeito na compreensão, padrão e elemento dos Episódios consolidados. Os pontos de atenção reúnem padrões e elementos já codificados, com a regra ao lado. A classificação em controles e navegação, legibilidade e simbologia, articulação texto–mapa e orientação espacial é uma proposta de correspondência por padrão e está no arquivo de revisão; não entra no painel antes da sua revisão.");
  }

  /* ---------- Uso das LLMs ---------- */
  function llms(R) {
    const sec = document.getElementById("llms");
    if (!sec) return;
    const L = D.llm;
    if (!L) { sec.hidden = true; return; }
    const MOD = L.modelos.map((m) => ({ chave: m.sigla, rotulo: m.nome, rotuloLongo: `${m.nome} (${m.config.includes("padrão") ? "padrão" : "alto"})` }));
    const nome = Object.fromEntries(L.modelos.map((m) => [m.sigla, m.nome]));
    const ids = new Set(R.sess.map((x) => x.id));
    const dispDe = Object.fromEntries(D.sessoes.map((x) => [x.id, x.disp]));
    const COB = L.cobertura.filter((c) => ids.has(c.s)).map((c) => Object.assign({ disp: dispDe[c.s] }, c));
    const CAN = L.candidatos.filter((c) => ids.has(c.s)).map((c) => Object.assign({ disp: dispDe[c.s] }, c));
    const PIL = L.piloto.filter((c) => ids.has(c.s)).map((c) => Object.assign({ disp: dispDe[c.s] }, c));
    const EP = R.epis;
    const doDisp = (lista, d) => (d ? lista.filter((x) => x.disp === d) : lista);

    // métricas por modelo (d = dispositivo ou null para o recorte inteiro)
    const M = {
      volume: (m, d) => { const c = doDisp(COB, d).filter((x) => x.m === m); return c.length ? { v: c.reduce((a, x) => a + x.nc, 0) / c.length, n: c.length } : null; },
      recall: (m, d) => { const e = doDisp(EP, d); return e.length ? { n: e.filter((x) => x.ms.includes(m)).length, N: e.length } : null; },
      exclusivo: (m, d) => { const e = doDisp(EP, d); return e.length ? { n: e.filter((x) => x.ms.length === 1 && x.ms[0] === m).length, N: e.length } : null; },
      aproveitamento: (m, d) => { const c = doDisp(CAN, d).filter((x) => x.m === m); return c.length ? { n: c.filter((x) => x.conta).length, N: c.length } : null; },
      impacto: (m, d) => { const e = doDisp(EP, d).filter((x) => x.im && x.im[m]); return e.length ? { n: e.filter((x) => x.im[m] === x.imp).length, N: e.length } : null; },
      piloto: (m, d) => { const p = doDisp(PIL, d); return p.length ? { n: p.filter((x) => x.ms.includes(m)).length, N: p.length } : null; },
    };
    const fracBar = (f) => (l, se) => { const r = f(l.chave, se.chave); return r && r.N ? { v: r.n / r.N, texto: frac(r.n, r.N) } : null; };
    const pctOpts = { max: 1, ticks: [0, 0.5, 1], formato: (v) => pf.format(v), espacoValor: 92 };
    const cartaoModelos = (id, titulo, sub, f, extra, notaTxt) => {
      const fig = document.getElementById(id);
      const corpo = G.cartao(fig, { titulo, sub, series: R.series });
      G.barrasH(corpo, Object.assign({ linhas: MOD, series: R.series, valor: fracBar(f) }, pctOpts, extra || {}));
      G.tabela(fig, ["Modelo", ...R.series.map((se) => se.rotulo), "Recorte inteiro"],
        MOD.map((m) => [m.rotuloLongo, ...R.series.map((se) => { const r = f(m.chave, se.chave); return r ? frac(r.n, r.N) : "—"; }), (() => { const r = f(m.chave, null); return r ? frac(r.n, r.N) : "—"; })()]),
        { num: [1, 2, 3].slice(0, R.series.length + 1) });
      G.nota(fig, notaTxt);
    };

    document.getElementById("llm-intro").textContent =
      `Quatro modelos leram as mesmas transcrições de think-aloud, em lotes de ${L.sessoes_por_lote} sessões por arquivo, e devolveram candidatos a fricção com citação e localizador. ChatGPT, Claude e Gemini rodaram na versão de desempenho alto; o DeepSeek, na versão padrão disponível (configuração informada; as versões não estão registradas nos arquivos processados). Os candidatos foram verificados no TXT e fundidos em episódios consolidados; os gráficos abaixo usam os episódios com evidência compatível e contados como ocorrência, no recorte dos filtros do topo.`;

    // volume
    {
      const fig = document.getElementById("c-llm-volume");
      const corpo = G.cartao(fig, { titulo: "Candidatos por sessão", sub: "Pergunta: quantos candidatos a fricção cada modelo devolve por sessão? Média por sessão.", series: R.series });
      const vals = MOD.flatMap((m) => R.series.map((se) => (M.volume(m.chave, se.chave) || { v: 0 }).v));
      const mx = Math.max(1, Math.ceil(Math.max(...vals)));
      G.barrasH(corpo, { linhas: MOD, series: R.series, max: mx, ticks: [0, mx / 2, mx], formato: (v) => nf.format(v), espacoValor: 60,
        valor: (l, se) => { const r = M.volume(l.chave, se.chave); return r ? { v: r.v, texto: nf.format(r.v), tip: { titulo: l.rotuloLongo, linhas: [{ classe: se.classe, valor: nf.format(r.v), rotulo: `${se.rotulo} · candidatos por sessão` }], extra: `${r.n} sessões` } } : null; } });
      G.tabela(fig, ["Modelo", ...R.series.map((se) => `${se.rotulo}: média`), "Total de candidatos"],
        MOD.map((m) => [m.rotuloLongo, ...R.series.map((se) => { const r = M.volume(m.chave, se.chave); return r ? nf.format(r.v) : "—"; }), COB.filter((x) => x.m === m.chave).reduce((a, x) => a + x.nc, 0)]),
        { num: R.series.map((_, i) => i + 1).concat([R.series.length + 1]) });
      G.nota(fig, "Volume não é qualidade: um modelo pode devolver mais candidatos por fragmentar o mesmo episódio ou por registrar indícios fracos.");
    }
    cartaoModelos("c-llm-recall", "Cobertura dos episódios consolidados", "Pergunta: que parte dos episódios consolidados cada modelo encontrou?", M.recall, null,
      "O consolidado é a união dos quatro modelos, mais piloto manual e telemetria; por isso a cobertura favorece quem detecta mais. Não é uma medida de acerto contra um gabarito externo.");
    cartaoModelos("c-llm-exclusivos", "Episódios que só esse modelo encontrou", "Pergunta: quanto do consolidado depende só deste modelo? Proporção dos episódios detectados por um único modelo.", M.exclusivo, (() => { const vs = MOD.flatMap((m) => R.series.map((se) => { const r = M.exclusivo(m.chave, se.chave); return r && r.N ? r.n / r.N : 0; })); const mx = Math.max(0.1, Math.ceil(Math.max(...vs) * 20) / 20); return { max: mx, ticks: [0, mx / 2, mx] }; })(),
      "Episódio exclusivo pode ser sensibilidade a mais ou interpretação isolada; todos passaram pela verificação da citação e da compatibilidade.");
    cartaoModelos("c-llm-aproveitamento", "Candidatos que viraram ocorrência", "Pergunta: que parte do que o modelo apontou se sustentou na verificação e virou ocorrência?", M.aproveitamento, null,
      "Candidatos fundidos em relatos retrospectivos, duplicados de outro episódio ou com interpretação inconclusiva não contam como ocorrência.");
    cartaoModelos("c-llm-impacto", "Impacto igual ao consolidado", "Pergunta: o modelo atribui o mesmo impacto que a regra final? Proporção dos episódios encontrados por ele.", M.impacto, null,
      "O impacto final segue a regra documentada no consolidado (evidência de consequência, retrabalho, ajuda), não o voto da maioria.");
    cartaoModelos("c-llm-piloto", "Comparação com o piloto manual de sete sessões", "Pergunta: os itens que a codificação manual registrou também aparecem nos episódios do modelo? Unidade: item do piloto.", M.piloto, null,
      "Piloto: 37 itens codificados à mão em 7 sessões (bdz, bkq, bny, cxj, hng, jmz, vae; jmz e vae estão entre as excluídas, por isso só entram no recorte «Todas»). O piloto foi codificado manualmente por duas pessoas e é a referência de validação humana da detecção. A matriz de acertos, omissões e itens fora do piloto está no arquivo de revisão.");

    // exemplos verificáveis
    {
      const fig = document.getElementById("c-llm-exemplos");
      if (fig) {
        fig.replaceChildren();
        const cap = h("figcaption", {}, fig);
        h("h3", {}, cap, "Um episódio que vários modelos detectaram e um que só um detectou");
        h("p", { class: "sub" }, cap, "Pergunta: como é, na prática, um episódio de consenso e um episódio exclusivo? Descrição codificada, sem fala literal.");
        const g = h("div", { class: "grade" }, fig);
        for (const ev of (D.evidencias || []).filter((x) => x.tipo.startsWith("llm"))) {
          const c = h("div", { class: "explica" }, g);
          h("p", {}, c, `${ev.ms.length === 4 ? "Detectado pelos quatro modelos" : `Detectado só por ${ev.ms.map((m) => nome[m]).join(", ")}`} · ${ev.t} · ${ev.p} · impacto ${ev.imp} · sessão ${ev.s}${ev.linhas ? ` · linhas ${ev.linhas}` : ""}`);
          h("p", {}, c, `Obstáculo: ${ev.obst}`);
          if (ev.efeito) h("p", {}, c, `Efeito: ${ev.efeito}`);
          if (ev.tel) h("p", { class: "ct-det" }, c, `Telemetria: ${ev.tel}`);
        }
        G.nota(fig, "A causa da divergência (gíria, hesitação, interpretação espacial) não é atribuída aqui: depende de conferir a fala e o contexto na transcrição, o que está no arquivo de revisão.");
      }
    }
    // concordância par a par
    {
      const fig = document.getElementById("c-llm-concordancia");
      const corpo = G.cartao(fig, { titulo: "Concordância entre pares de modelos", sub: "Pergunta: quanto dois modelos coincidem nos episódios que encontram? Índice de Jaccard: encontrados pelos dois ÷ encontrados por pelo menos um." });
      const jac = (a, b) => { const A = EP.filter((x) => x.ms.includes(a) || x.ms.includes(b)); const n = A.filter((x) => x.ms.includes(a) && x.ms.includes(b)).length; return A.length ? { v: n / A.length, n, N: A.length } : null; };
      G.calor(corpo, { linhas: MOD, colunas: MOD.map((m) => ({ chave: m.chave, rotulo: m.rotulo })), classe: "llm", limiarTexto: 0.85, rotW: 90, aria: "Matriz de concordância entre modelos",
        valor: (l, c) => { if (l.chave === c.chave) return null; const r = jac(l.chave, c.chave); return r ? { v: r.v, texto: pf.format(r.v), tip: { titulo: `${l.rotulo} × ${c.rotulo}`, linhas: [{ valor: pf.format(r.v), rotulo: "Jaccard" }], extra: `${r.n} em comum de ${r.N}` } } : null; } });
      G.tabela(fig, ["Par", "Em comum", "União", "Jaccard"], MOD.flatMap((a, i) => MOD.slice(i + 1).map((b) => { const r = jac(a.chave, b.chave); return [`${a.rotulo} × ${b.rotulo}`, r ? r.n : 0, r ? r.N : 0, r ? pf.format(r.v) : "—"]; })), { num: [1, 2, 3] });
    }
    // consenso
    {
      const fig = document.getElementById("c-llm-consenso");
      const corpo = G.cartao(fig, { titulo: "Quantos modelos encontraram cada episódio", sub: "Pergunta: que parte dos episódios tem consenso e que parte depende de um só modelo?", series: R.series });
      const NIV = [4, 3, 2, 1, 0].map((k) => ({ chave: k, rotulo: k === 0 ? "Nenhum (piloto ou telemetria)" : `${k} modelo${k > 1 ? "s" : ""}` }));
      G.barrasH(corpo, Object.assign({ linhas: NIV, series: R.series, valor: (l, se) => { const e = doDisp(EP, se.chave); return e.length ? { v: e.filter((x) => x.ms.length === l.chave).length / e.length, texto: frac(e.filter((x) => x.ms.length === l.chave).length, e.length) } : null; } }, pctOpts));
      G.tabela(fig, ["Modelos", ...R.series.map((se) => se.rotulo)], NIV.map((l) => [l.rotulo, ...R.series.map((se) => { const e = doDisp(EP, se.chave); return frac(e.filter((x) => x.ms.length === l.chave).length, e.length); })]), { num: R.series.map((_, i) => i + 1) });
    }
    // padrões × modelos
    {
      const fig = document.getElementById("c-llm-padroes");
      const corpo = G.cartao(fig, { titulo: "Cobertura por padrão de fricção", sub: "Pergunta: em que tipos de fricção os modelos divergem? Proporção dos episódios de cada padrão que cada modelo encontrou (os dois dispositivos somados)." });
      const pads = Object.keys(D.padroes).filter((p) => EP.some((x) => x.p === p)).sort((a, b) => EP.filter((x) => x.p === b).length - EP.filter((x) => x.p === a).length)
        .map((p) => ({ chave: p, rotulo: `${p} ${D.padroes[p]}` }));
      G.calor(corpo, { linhas: pads, colunas: MOD.map((m) => ({ chave: m.chave, rotulo: m.rotulo })), classe: "llm", limiarTexto: 0.85, rotW: 320, celula: 26, aria: "Cobertura por padrão e modelo",
        valor: (l, c) => { const e = EP.filter((x) => x.p === l.chave); if (!e.length) return null; const n = e.filter((x) => x.ms.includes(c.chave)).length; return { v: n / e.length, texto: pf.format(n / e.length), tip: { titulo: `${l.rotulo} · ${c.rotulo}`, linhas: [{ valor: frac(n, e.length), rotulo: "episódios encontrados" }] } }; } });
      G.tabela(fig, ["Padrão", "Episódios", ...MOD.map((m) => m.rotulo)], pads.map((l) => { const e = EP.filter((x) => x.p === l.chave); return [l.rotulo, e.length, ...MOD.map((m) => `${e.filter((x) => x.ms.includes(m.chave)).length}/${e.length}`)]; }), { num: [1, 2, 3, 4, 5] });
    }
    // posição no lote
    {
      const fig = document.getElementById("c-llm-lote");
      const corpo = G.cartao(fig, { titulo: "Candidatos pela posição da sessão no lote", sub: `Pergunta: a quantidade de candidatos muda com a posição da sessão no arquivo de ${L.sessoes_por_lote} sessões? Média de candidatos por sessão.` });
      const POS = [1, 2, 3].map((k) => ({ chave: k, rotulo: `${k}ª sessão` }));
      const med = (m, k) => { const c = COB.filter((x) => x.m === m && L.pos_lote[x.s] === k); return c.length ? { v: c.reduce((a, x) => a + x.nc, 0) / c.length, n: c.length } : null; };
      const mx = Math.max(1, ...MOD.flatMap((m) => POS.map((p) => (med(m.chave, p.chave) || { v: 0 }).v)));
      G.calor(corpo, { linhas: MOD, colunas: POS, classe: "llm", limiarTexto: 0.85, rotW: 90, aria: "Candidatos por posição no lote",
        valor: (l, c) => { const r = med(l.chave, c.chave); return r ? { v: r.v / mx, texto: nf.format(r.v), tip: { titulo: `${l.rotulo} · ${c.rotulo}`, linhas: [{ valor: nf.format(r.v), rotulo: "candidatos por sessão" }], extra: `${r.n} sessões` } } : null; } });
      G.tabela(fig, ["Modelo", ...POS.map((p) => p.rotulo)], MOD.map((m) => [m.rotulo, ...POS.map((p) => { const r = med(m.chave, p.chave); return r ? `${nf.format(r.v)} (n ${r.n})` : "—"; })]), { num: [1, 2, 3] });
      G.nota(fig, "Intensidade relativa ao maior valor. A ordem das sessões no lote é alfabética pelo código, sem relação com dispositivo ou data. Quantidade de candidatos não é precisão: uma queda na 3ª posição, sozinha, não mostra que o terceiro teste foi lido com menos precisão. O reprocessamento individual da 3ª sessão de cada lote está pendente.");
    }
    // estilo de resposta
    {
      const fig = document.getElementById("c-llm-estilo");
      fig.replaceChildren();
      const cap = Graf.h("figcaption", {}, fig);
      h("h3", {}, cap, "Estilo de resposta de cada modelo");
      h("p", { class: "sub" }, cap, "Pergunta: como cada modelo expressa incerteza, sustenta a evidência e pede revisão?");
      const linhas = MOD.map((m) => {
        const c = CAN.filter((x) => x.m === m.chave), cb = COB.filter((x) => x.m === m.chave);
        const comImp = c.filter((x) => x.imp);
        return [m.rotuloLongo, c.length, frac(c.filter((x) => x.st === "inconclusivo").length, c.length), frac(comImp.filter((x) => x.imp === "indeterminado").length, comImp.length),
          frac(c.filter((x) => x.cit !== "exata").length, c.length), cb.reduce((a, x) => a + x.al, 0), frac(cb.filter((x) => x.al > 0).length, cb.length), nf.format(cb.length ? cb.reduce((a, x) => a + x.lac, 0) / cb.length : 0)];
      });
      const w = h("div", { class: "rolagem" }, fig);
      const tb = h("table", {}, w);
      const tr = h("tr", {}, h("thead", {}, tb));
      ["Modelo", "Candidatos", "Inconclusivos", "Impacto «indeterminado»", "Citação não exata", "Alertas de reprocessamento", "Sessões com alerta", "Lacunas declaradas por sessão"].forEach((c, i) => h("th", { scope: "col", class: i ? "num" : "" }, tr, c));
      const body = h("tbody", {}, tb);
      for (const l of linhas) { const r = h("tr", {}, body); l.forEach((c, i) => h("td", { class: i ? "num" : "" }, r, c)); }
      G.nota(fig, "Citação não exata: localizada em outra linha, em trechos unidos, como paráfrase próxima ou não localizada; foi corrigida ou descartada na verificação. Alertas: pedidos do próprio modelo para conferir um trecho (todos resolvidos pelo roteiro).");
    }

    // síntese
    {
      const box = document.getElementById("c-llm-sintese");
      box.replaceChildren();
      h("h3", {}, h("figcaption", {}, box), "Semelhanças e diferenças entre os quatro modelos");
      const pctM = (f, m) => { const r = f(m, null); return r && r.N ? r.n / r.N : null; };
      const ord = (f) => MOD.map((m) => ({ m, v: pctM(f, m.chave) })).filter((x) => x.v !== null).sort((a, b) => b.v - a.v);
      const vol = MOD.map((m) => ({ m, v: (M.volume(m.chave, null) || { v: 0 }).v })).sort((a, b) => b.v - a.v);
      const rec = ord(M.recall), imp = ord(M.impacto), pil = ord(M.piloto), exc = MOD.map((m) => ({ m, n: (M.exclusivo(m.chave, null) || { n: 0 }).n })).sort((a, b) => b.n - a.n);
      const jacs = MOD.flatMap((a, i) => MOD.slice(i + 1).map((b) => { const A = EP.filter((x) => x.ms.includes(a.chave) || x.ms.includes(b.chave)); return A.length ? A.filter((x) => x.ms.includes(a.chave) && x.ms.includes(b.chave)).length / A.length : null; })).filter((x) => x !== null);
      const cons = (k) => (EP.length ? EP.filter((x) => x.ms.length === k).length / EP.length : 0);
      const maisSmart = MOD.filter((m) => { const d = M.volume(m.chave, "desktop"), s2 = M.volume(m.chave, "smartphone"); return d && s2 && s2.v > d.v; });
      const caiLote = MOD.filter((m) => { const c1 = COB.filter((x) => x.m === m.chave && L.pos_lote[x.s] === 1), c3 = COB.filter((x) => x.m === m.chave && L.pos_lote[x.s] === 3); const a1 = c1.reduce((a, x) => a + x.nc, 0) / Math.max(1, c1.length), a3 = c3.reduce((a, x) => a + x.nc, 0) / Math.max(1, c3.length); return c1.length && c3.length && a3 < a1; });
      const inc = MOD.map((m) => { const c = CAN.filter((x) => x.m === m.chave); const ci = c.filter((x) => x.imp); return { m, inc: c.length ? c.filter((x) => x.st === "inconclusivo").length / c.length : 0, ind: ci.length ? ci.filter((x) => x.imp === "indeterminado").length / ci.length : 0 }; });
      const exata = MOD.map((m) => { const c = CAN.filter((x) => x.m === m.chave); return { m, n: c.filter((x) => x.cit !== "exata").length, N: c.length }; });
      const alertas = MOD.map((m) => ({ m, n: COB.filter((x) => x.m === m.chave).reduce((a, x) => a + x.al, 0) })).sort((a, b) => b.n - a.n);
      const nm = (x) => x.m.rotulo;
      const juntar = (a) => (a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " e " + a[a.length - 1]);
      const lista = (titulo, itens) => { h("h4", {}, box, titulo); const ul = h("ul", {}, box); itens.filter(Boolean).forEach((t) => h("li", {}, ul, t)); };
      lista("Semelhanças", [
        `Os quatro sustentam o que afirmam com citação literal: ${juntar(exata.filter((x) => x.n === 0).map(nm)) || "nenhum"} ${exata.filter((x) => x.n === 0).length === 1 ? "teve" : "tiveram"} todas as citações no localizador indicado; ${exata.filter((x) => x.n > 0).map((x) => `${nm(x)} teve ${x.n} de ${x.N} fora do lugar ou parafraseadas`).join("; ") || "nenhum teve citação fora do lugar"}.`,
        `Há um núcleo comum: ${pf.format(cons(4))} dos episódios foram encontrados pelos quatro e ${pf.format(cons(3) + cons(4))} por três ou mais. A concordância entre pares (Jaccard) fica entre ${pf.format(Math.min(...jacs))} e ${pf.format(Math.max(...jacs))}.`,
        maisSmart.length === MOD.length ? "Todos devolveram mais candidatos por sessão no smartphone que no desktop, acompanhando a diferença de fricção entre os dispositivos." : (maisSmart.length ? `Devolveram mais candidatos no smartphone: ${juntar(maisSmart.map((x) => x.rotulo))}.` : null),
        (() => {
          const quedas = MOD.map((m) => { const md = (k) => { const c = COB.filter((x) => x.m === m.chave && L.pos_lote[x.s] === k); return c.length ? c.reduce((a, x) => a + x.nc, 0) / c.length : null; }; const a1 = md(1), a3 = md(3); return a1 && a3 !== null ? (a1 - a3) / a1 : 0; });
          const maior = Math.max(...quedas);
          const base = caiLote.length === MOD.length ? "Nos quatro modelos, a 3ª sessão de cada lote rendeu um pouco menos candidatos que a 1ª" : (caiLote.length ? `Em ${juntar(caiLote.map((x) => x.rotulo))}, a 3ª sessão do lote rendeu menos candidatos que a 1ª` : "A posição da sessão no lote não mudou o número de candidatos");
          const continua = MOD.filter((m) => { const md = (k) => { const c = COB.filter((x) => x.m === m.chave && L.pos_lote[x.s] === k); return c.length ? c.reduce((a, x) => a + x.nc, 0) / c.length : null; }; const v = [md(1), md(2), md(3)]; return v.every((x) => x !== null) && v[0] > v[1] && v[1] > v[2]; });
          const sobre = continua.length ? `; a queda é contínua da 1ª à 3ª em ${juntar(continua.map((m) => m.rotulo))}` : "; em nenhum a queda é contínua ao longo do lote";
          return caiLote.length ? `${base} (até ${pf.format(maior)} a menos)${sobre}. Isso descreve quantidade, não precisão: a queda não permite concluir que a 3ª sessão foi lida com menos precisão. O reprocessamento individual está pendente; a ordem no lote é alfabética pelo código.` : `${base}.`;
        })(),
        `Os padrões mais explícitos na fala, como mapa bloqueado (P03) e topônimos ilegíveis (P06), têm cobertura alta em todos; as diferenças aparecem nos padrões mais sutis, como enunciado (P16), volume de texto (P19) e parques e rios (P12).`,
      ]);
      lista("Diferenças", [
        `Volume: ${nm(vol[0])} devolveu ${nf.format(vol[0].v)} candidatos por sessão; ${nm(vol[vol.length - 1])}, ${nf.format(vol[vol.length - 1].v)}.`,
        rec.length ? `Cobertura do consolidado: de ${pf.format(rec[0].v)} (${nm(rec[0])}) a ${pf.format(rec[rec.length - 1].v)} (${nm(rec[rec.length - 1])}). ${nm(exc[0])} também tem mais episódios exclusivos (${exc[0].n}); ${nm(exc[exc.length - 1])}, menos (${exc[exc.length - 1].n}).` : null,
        `Incerteza: ${inc.slice().sort((a, b) => b.inc - a.inc).slice(0, 2).map((x) => `${nm(x)} (${pf.format(x.inc)} inconclusivos; ${pf.format(x.ind)} de impacto indeterminado)`).join(" e ")} sinalizam dúvida com frequência; ${inc.slice().sort((a, b) => a.inc - b.inc).slice(0, 2).map((x) => `${nm(x)} (${pf.format(x.inc)}; ${pf.format(x.ind)})`).join(" e ")} quase sempre afirmam.`,
        imp.length ? `Impacto: o mais alinhado ao impacto final foi ${nm(imp[0])} (${pf.format(imp[0].v)}); o menos, ${nm(imp[imp.length - 1])} (${pf.format(imp[imp.length - 1].v)}).` : null,
        `Pedidos de revisão (alertas de reprocessamento): ${juntar(alertas.map((x) => `${nm(x)} ${x.n}`))}.`,
        pil.length ? `Na comparação com o piloto manual de sete sessões, ${nm(pil[0])} encontrou ${pf.format(pil[0].v)} dos itens e ${nm(pil[pil.length - 1])}, ${pf.format(pil[pil.length - 1].v)}.` : null,
      ]);
      // cautelas: vão para o botão «?» do quadro (p.nota)
      [
        "O DeepSeek rodou na versão padrão e os demais na versão de desempenho alto: as diferenças misturam modelo e configuração e não devem ser lidas como ranking dos modelos.",
        "O consolidado nasceu da união dos próprios modelos; a cobertura mede contribuição para o conjunto, não acerto contra um gabarito independente. A validação humana vem do piloto manual de sete sessões, codificado por duas pessoas.",
        `Versões dos modelos: ${(L.versoes_registradas || []).length ? L.versoes_registradas.join(", ") : "não registradas nos arquivos processados (campo versao_modelo vazio)"}; a configuração (alto × padrão) é a informada pela pesquisadora.`,
        "Os números seguem os filtros do topo (dispositivo e amostra).",
      ].forEach((t) => G.nota(box, t));
    }
  }

  /* ---------- Satisfação ---------- */
  let ordTemas = qs.get("temas") || "crit_s";
  function satisfacao(R) {
    const CL = [
      { chave: "pos", rotulo: "Positiva", f: (s) => s.sat.status === "avaliação global" && s.sat.pol === "positiva" && !s.sat.ressalva },
      { chave: "posr", rotulo: "Positiva com ressalva", f: (s) => s.sat.status === "avaliação global" && s.sat.pol === "positiva" && s.sat.ressalva },
      { chave: "mis", rotulo: "Mista", f: (s) => s.sat.status === "avaliação global" && s.sat.pol === "mista" },
      { chave: "neg", rotulo: "Negativa", f: (s) => s.sat.status === "avaliação global" && s.sat.pol === "negativa" },
      { chave: "asp", rotulo: "Só por aspectos", f: (s) => s.sat.status === "avaliação por aspectos" },
    ];
    const fig = document.getElementById("c-polaridade");
    const corpo = G.cartao(fig, { titulo: "Avaliação global da experiência", sub: "Classificação de cada sessão pelo relato da entrevista, não pela contagem de falas.", series: R.series });
    G.barrasH(corpo, {
      linhas: CL, series: R.series, max: 1, ticks: [0, 0.5, 1], formato: (v) => pf.format(v), espacoValor: 92,
      valor: (l, se) => { const s = R.porDisp(R.sess, se.chave); if (!s.length) return null; const n = s.filter(l.f).length; return { v: n / s.length, texto: frac(n, s.length) }; },
    });
    G.tabela(fig, ["Classe", ...R.series.map((se) => se.rotulo)], CL.map((c) => [c.rotulo, ...R.series.map((se) => { const s = R.porDisp(R.sess, se.chave); return `${s.filter(c.f).length}/${s.length}`; })]), { num: R.series.map((_, i) => i + 1) });
    G.nota(fig, "«Só por aspectos»: a resposta à pergunta geral tratou apenas de aspectos. «Com ressalva»: juízo positivo dominante com reserva explícita na mesma resposta.");

    const fig2 = document.getElementById("c-temas");
    const DEST = new Set(["CLA", "NAV", "DIS", "TXM"]);
    const nTema = (d, k, t) => R.porDisp(R.sess, d).filter((x) => x.temas[k].includes(t)).length;
    const ORDT = {
      crit_s: { rotulo: "críticas no smartphone", f: (t) => nTema("smartphone", "crit", t) * 100 + nTema("desktop", "crit", t) },
      crit_d: { rotulo: "críticas no desktop", f: (t) => nTema("desktop", "crit", t) * 100 + nTema("smartphone", "crit", t) },
      total: { rotulo: "total de menções (críticas e elogios)", f: (t) => ["desktop", "smartphone"].reduce((a2, d) => a2 + nTema(d, "crit", t) + nTema(d, "pos", t), 0) },
    };
    if (!ORDT[ordTemas]) ordTemas = "crit_s";
    const ordT = ordTemas;
    const selT = document.getElementById("sel-temas");
    if (selT && !selT.options.length) {
      for (const [k, o] of Object.entries(ORDT)) h("option", { value: k }, selT, o.rotulo);
      selT.addEventListener("change", () => { ordTemas = selT.value; const p2 = new URLSearchParams(location.search); p2.set("temas", selT.value); trocaURL(null, "", "?" + p2); satisfacao(recorte()); });
    }
    if (selT) selT.value = ordT;
    const temas = Object.keys(D.temas).map((k) => ({ chave: k, rotulo: (DEST.has(k) ? "◆ " : "") + D.temas[k], destaque: DEST.has(k) }))
      .sort((x, y) => ORDT[ordT].f(y.chave) - ORDT[ordT].f(x.chave));
    const corpo2 = G.cartao(fig2, { titulo: "Temas avaliados", sub: `Sessões com ao menos uma avaliação crítica (esquerda) ou positiva (direita) do tema. Ordem: ${ORDT[ordT].rotulo}. ◆ = temas em destaque (clareza, navegação e controles, conforto no dispositivo, articulação texto–mapa).`, series: R.series });
    G.divergente(corpo2, {
      linhas: temas, series: R.series, max: 1, ticks: [0, 0.5, 1], formato: (v) => pf.format(v), rotuloEsq: "← crítica", rotuloDir: "positiva →",
      valor: (l, se, lado) => {
        const S = R.porDisp(R.sess, se.chave); if (!S.length) return null;
        const k = lado === "esq" ? "crit" : "pos";
        const n = S.filter((x) => x.temas[k].includes(l.chave)).length;
        const o = S.filter((x) => x.temas[lado === "esq" ? "pos" : "crit"].includes(l.chave)).length;
        return { v: n / S.length, texto: String(n), tip: { titulo: l.rotulo.replace("◆ ", ""), linhas: [{ classe: se.classe, valor: frac(n, S.length), rotulo: `${se.rotulo} · ${lado === "esq" ? "crítica" : "positiva"}` }], extra: `Do outro lado (${lado === "esq" ? "positiva" : "crítica"}): ${o}/${S.length}` } };
      },
    });
    G.tabela(fig2, ["Tema", ...R.series.flatMap((se) => [`${se.rotulo}: positiva`, `${se.rotulo}: crítica`, `${se.rotulo}: sugestão`])],
      temas.map((t) => [t.rotulo, ...R.series.flatMap((se) => { const S = R.porDisp(R.sess, se.chave); return ["pos", "crit", "sug"].map((k) => `${S.filter((x) => x.temas[k].includes(t.chave)).length}/${S.length}`); })]),
      { num: R.series.flatMap((_, i) => [1 + i * 3, 2 + i * 3, 3 + i * 3]) });
    G.nota(fig2, "Números nas barras = sessões. Uma sessão pode aparecer dos dois lados do mesmo tema. «Assunto histórico» separa o elogio ao tema da avaliação da apresentação.");

    // avaliação positiva com dificuldade observada
    const fig3 = document.getElementById("c-sat-casos");
    if (fig3) {
      fig3.replaceChildren();
      const cap = h("figcaption", {}, fig3);
      h("h3", {}, cap, "Avaliação positiva com dificuldade observada");
      h("p", { class: "sub" }, cap, "Sessões com avaliação global positiva (com ou sem ressalva) e dificuldade observada — critério declarado: ao menos um episódio grave ou ao menos duas tarefas não alcançadas. Útil para examinar elogios à estética e ao potencial educativo ao lado das dificuldades.");
      const casos = R.sess.filter((x) => x.sat.status === "avaliação global" && x.sat.pol === "positiva").map((x) => {
        const T = R.tarefas.filter((t) => t.s === x.id), E = R.epis.filter((e) => e.s === x.id);
        const nao = T.filter((t) => t.res === "não alcançado").map((t) => t.t);
        const gm = E.filter((e) => e.imp === "grave" || e.imp === "moderado");
        return { x, nao, gm };
      });
      const com = casos.filter((c) => c.nao.length >= 2 || c.gm.some((e) => e.imp === "grave"));
      const res = h("p", {}, fig3);
      res.textContent = R.series.map((se) => { const a2 = casos.filter((c) => c.x.disp === se.chave), b2 = com.filter((c) => c.x.disp === se.chave); return `${se.rotulo}: ${b2.length} de ${a2.length} sessões com avaliação positiva tiveram dificuldade observada (${b2.filter((c) => c.x.temas.pos.includes("EST") || c.x.temas.pos.includes("EDU")).length} delas elogiaram estética ou valor educativo)`; }).join(" · ") + ".";
      const nomeT = (l) => l.map((k) => D.temas[k]).join(", ") || "—";
      G.tabela(fig3, ["Sessão", "Dispositivo", "Avaliação", "Temas elogiados", "Temas criticados", "Tarefas não alcançadas", "Episódios graves · moderados", "Padrões desses episódios"],
        com.map((c) => [c.x.id, c.x.disp, c.x.sat.ressalva ? "positiva com ressalva" : "positiva", nomeT(c.x.temas.pos), nomeT(c.x.temas.crit), c.nao.join(", ") || "—", `${c.gm.filter((e) => e.imp === "grave").length} · ${c.gm.filter((e) => e.imp === "moderado").length}`, [...new Set(c.gm.map((e) => e.p))].sort().join(", ") || "—"]),
        { num: [6], resumo: `Ver os ${com.length} casos` });
      G.nota(fig3, "As falas da entrevista ficam fora do painel; os trechos para examinar cada caso estão em Satisfacao_Story_Map.xlsx (aba Evidências), pelo código da sessão.");
    }
  }

  /* ---------- Carga de trabalho ---------- */
  function carga(R) {
    const fig = document.getElementById("c-nasa");
    const corpo = G.cartao(fig, { titulo: "NASA-TLX por dimensão", sub: "Ponto = mediana; traço = intervalo interquartil (Q1–Q3). Valores como estão no arquivo de origem (1 a 20). Uma resposta por sessão, sobre o teste inteiro.", series: R.series, marca: "ponto" });
    const est = (d, k) => { const v = R.porDisp(R.sess, d).map((x) => x.nasa[k]).filter((x) => x !== null); return v.length ? { n: v.length, med: mediana(v), q1: quantil(v, 0.25), q3: quantil(v, 0.75), media: media(v), min: Math.min(...v), max: Math.max(...v) } : null; };
    G.intervalo(corpo, { linhas: NASA.map((l) => Object.assign({}, l, { rotulo: l.chave === "desempenho" ? "Desempenho*" : l.rotulo })), series: R.series, min: 1, max: 20, ticks: [1, 5, 10, 15, 20], valor: (l, se) => est(se.chave, l.chave), aria: "Medianas e intervalos interquartis do NASA-TLX" });
    const ext = h("p", { class: "ct-det" }, fig);
    ext.textContent = "Extremos do formulário aplicado: 1 = «muito baixo» e 20 = «muito alto» nas seis perguntas. Em Desempenho a pergunta é «Quão bem-sucedido você foi em realizar o que lhe foi pedido?», então valores altos indicam mais sucesso percebido, ao contrário do instrumento original (Perfeito–Fracasso).";
    G.tabela(fig, ["Dimensão", "Pergunta (formulário aplicado)", "Extremos", "Direção", "Dispositivo", "n", "Mediana", "Q1", "Q3", "Mín.–máx. observados"],
      NASA.flatMap((l) => R.series.map((se) => { const e = est(se.chave, l.chave); return [l.rotulo, l.pergunta, l.extremos, l.direcao, se.rotulo, e ? e.n : 0, e && nf.format(e.med), e && nf.format(e.q1), e && nf.format(e.q3), e ? `${e.min}–${e.max}` : "—"]; })),
      { num: [5, 6, 7, 8, 9], resumo: "Ver tabela: escala, extremos e direção" });
    G.nota(fig, "O formulário aplicado usou escala de 1 a 20 (o original tem 21 marcas, de 0 a 100 em passos de 5), com os extremos «muito baixo» e «muito alto» em todas as perguntas. *Desempenho: valores altos = mais sucesso percebido, direção inversa à das outras cinco dimensões; num escore composto (Raw TLX) ela teria de ser invertida (21 − valor). O painel não calcula escore composto. A demanda temporal é percepção de pressão de tempo, não tempo medido.");

    // cruzamentos por sessão
    const fig2 = document.getElementById("c-nasa-cruz");
    if (!fig2) return;
    fig2.replaceChildren();
    const cap = h("figcaption", {}, fig2);
    h("h3", {}, cap, "NASA-TLX cruzado com medidas observadas, por sessão");
    h("p", { class: "sub" }, cap, "O questionário se refere ao teste inteiro, então cada ponto é uma sessão. Leitura descritiva; coeficientes e testes estão no arquivo de revisão.");
    const lg = G.legenda(fig2, R.series, "ponto");
    const grade = h("div", { class: "grade grade-3" }, fig2);
    const acoes = (x) => R.tarefas.filter((t) => t.s === x.id).reduce((a2, t) => a2 + Object.values(t.ev || {}).reduce((b2, f) => b2 + f[0] + f[1] + f[2], 0), 0);
    const CRZ = [
      { dim: "fisica", rot: "Física × ações registradas (T1–T6)", xr: "ações registradas", ok: (x) => x.js, xv: acoes, nota: "sessões com telemetria JS" },
      { dim: "temporal", rot: "Temporal × duração do bloco de tarefas", xr: "duração T1→T6 (min)", ok: (x) => !!x.dur, xv: (x) => Math.round(x.dur.s / 60), nota: "sessões com duração do bloco" },
      { dim: "frustracao", rot: "Frustração × episódios de fricção", xr: "episódios na sessão", ok: () => true, xv: (x) => R.epis.filter((e) => e.s === x.id).length, nota: "todas as sessões" },
      { dim: "frustracao", rot: "Frustração × tarefas não alcançadas", xr: "tarefas não alcançadas (de 6)", ok: () => true, xv: (x) => R.tarefas.filter((t) => t.s === x.id && t.res === "não alcançado").length, nota: "todas as sessões" },
    ];
    const resumo = [];
    const paineis = CRZ.map((c) => { const painel = h("div", {}, grade); const sub = h("p", { class: "sub" }, painel); return { sub, area: h("div", { class: "grafico" }, painel) }; });
    for (const [ci, c] of CRZ.entries()) {
      const pts = [];
      const ns = {};
      for (const se of R.series) {
        const S = R.porDisp(R.sess, se.chave).filter((x) => c.ok(x) && x.nasa[c.dim] !== null);
        ns[se.chave] = [S.length, R.porDisp(R.sess, se.chave).length];
        for (const x of S) pts.push({ x: c.xv(x), y: x.nasa[c.dim], rotulo: `${x.id} (${se.rotulo})`, classe: se.classe });
      }
      paineis[ci].sub.textContent = `${c.rot} — ${R.series.map((se) => `${se.rotulo}: ${ns[se.chave][0]} de ${ns[se.chave][1]} sessões com as duas medidas`).join(" · ")}`;
      const area = paineis[ci].area;
      const xmax = Math.max(1, ...pts.map((p2) => p2.x));
      const passo = xmax > 200 ? 200 : xmax > 40 ? 20 : xmax > 10 ? 5 : 1;
      const xm = Math.ceil(xmax / passo) * passo;
      const xt = []; for (let t2 = 0; t2 <= xm; t2 += xm / Math.min(4, xm / passo || 1)) xt.push(Math.round(t2));
      G.dispersao(area, { pontos: pts, classe: "desktop", xmin: 0, xmax: xm, ymin: 0, ymax: 20, xticks: xt, yticks: [0, 5, 10, 15, 20], xrotulo: c.xr, yrotulo: NASA.find((n) => n.chave === c.dim).rotulo, xtexto: (v) => nf.format(v), ytexto: (v) => nf.format(v), aria: c.rot });
      resumo.push([c.rot, c.nota, ...R.series.map((se) => `${ns[se.chave][0]}/${ns[se.chave][1]}`)]);
    }
    G.tabela(fig2, ["Cruzamento", "Inclusão", ...R.series.map((se) => `${se.rotulo}: sessões com as duas medidas`)], resumo, { num: R.series.map((_, i) => i + 2) });
    G.nota(fig2, "Ações registradas: soma das ações da telemetria nas seis tarefas (JS e PostHog), só em sessões com JS. Duração do bloco: da apresentação da T1 ao encerramento da T6; inclui leitura da narrativa. Episódios: todos os episódios contados da sessão, em qualquer fase.");
  }

  /* ---------- Sessões ---------- */
  let ordem = { col: 0, asc: true };
  function sessoes(R) {
    const box = document.getElementById("c-sessoes");
    box.replaceChildren();
    h("h3", {}, box, "Indicadores por sessão");
    h("p", { class: "sub" }, box, "Códigos pseudônimos. Clique no cabeçalho para ordenar.");
    const linhas = R.sess.map((s) => {
      const t = R.tarefas.filter((x) => x.s === s.id);
      const e = R.epis.filter((x) => x.s === s.id);
      const ob = t.filter((x) => x.inter === "sim" || x.inter === "não");
      const sat = s.sat.status === "avaliação global" ? s.sat.pol + (s.sat.ressalva ? " (ressalva)" : "") : `aspectos (${s.sat.pol})`;
      return [s.id, s.disp, s.amostra, t.filter((x) => x.res === "completo").length, `${ob.filter((x) => x.inter === "sim").length}/${ob.length}`,
        e.length, e.filter((x) => x.imp === "grave").length, sat, s.nasa.mental, s.nasa.frustracao, s.js ? "sim" : "não",
        !s.ph ? "sem PostHog" : !s.ph.cob ? "fora do teste" : (s.ph.recargas === null ? "relógio não alinhado" : s.ph.recargas)];
    });
    const cab = ["Sessão", "Dispositivo", "Amostra", "Concluídas (de 6)", "Interação esperada", "Episódios", "Graves", "Satisfação", "NASA mental", "NASA frustração", "Telemetria JS", "Recargas (PostHog)"];
    const num = [3, 5, 6, 8, 9, 11];
    const chave = (v) => (typeof v === "number" ? v : String(v));
    linhas.sort((a, b) => { const x = chave(a[ordem.col]), y = chave(b[ordem.col]); const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "pt-BR"); return ordem.asc ? c : -c; });
    const w = h("div", { class: "rolagem" }, box);
    const tb = h("table", {}, w);
    const tr = h("tr", {}, h("thead", {}, tb));
    cab.forEach((c, i) => {
      const th = h("th", { scope: "col", class: num.includes(i) ? "num" : "" }, tr);
      if (ordem.col === i) th.setAttribute("aria-sort", ordem.asc ? "ascending" : "descending");
      const b = h("button", { type: "button" }, th, c);
      b.addEventListener("click", () => { ordem = { col: i, asc: ordem.col === i ? !ordem.asc : true }; sessoes(recorte()); });
    });
    const body = h("tbody", {}, tb);
    for (const l of linhas) { const r = h("tr", {}, body); l.forEach((c, i) => h("td", { class: num.includes(i) ? "num" : "" }, r, c === null ? "—" : c)); }
    const exc = D.sessoes.filter((s) => s.amostra !== "elegível");
    if (estado.amostra === "todas" && exc.length) {
      h("p", { class: "nota" }, box, "Motivos de exclusão: " + exc.filter((s) => estado.disp === "ambos" || s.disp === estado.disp).map((s) => `${s.id} — ${s.motivo}`).join("; "));
    }
  }

  /* ---------- rodapé (não depende do filtro) ---------- */
  function cabecalhoRodape() {
    const br = (v) => String(v).slice(0, 10).split("-").reverse().join("/");
    document.getElementById("rodape").textContent = `Lilian Bencz · Pesquisa vinculada ao PPGCG/UFPR · Última atualização: ${br(D.meta.revisado_em || D.meta.gerado_em)} · base gerada em ${br(D.meta.gerado_em)}`;
  }

  /* ---------- Perfil dos participantes × métricas ---------- */
  const CARAC = [
    { chave: "idade", rotulo: "Faixa etária", cats: ["18–24 anos", "25–34 anos", "35 anos ou mais"] },
    { chave: "form", rotulo: "Escolaridade", cats: ["Até a graduação", "Pós-graduação"] },
    { chave: "area", rotulo: "Área de formação", cats: ["Cartografia, agrimensura e geografia", "Outras áreas"] },
    { chave: "freq", rotulo: "Uso de mapas digitais", cats: ["Muito frequentemente", "Frequentemente ou menos"] },
    { chave: "sm", rotulo: "Experiência com story maps", cats: ["Nunca", "1 ou 2 vezes", "Algumas ou muitas vezes"] },
    { chave: "tela", rotulo: "Tamanho da tela", cats: ['Até 14"', '15" a 16"', '17" ou mais', 'Até 6,5"', 'Acima de 6,5"'] },
    { chave: "nav", rotulo: "Navegador (informado)", cats: ["Chrome", "Safari", "Outros"] },
    { chave: "nav_ph", rotulo: "Navegador (PostHog)", cats: ["Chrome", "Safari", "Outros", "Sem PostHog"] },
    { chave: "so_ph", rotulo: "Sistema operacional (PostHog)", cats: ["Windows", "macOS", "Android", "iOS", "Linux", "Sem PostHog"] },
    { chave: "vw_ph", rotulo: "Largura da janela (PostHog)", cats: ["até 1366 px", "1367–1919 px", "1920 px ou mais", "até 384 px", "390–402 px", "acima de 402 px", "Sem PostHog"] },
  ];
  // cada métrica devolve {v, texto, n} para um conjunto de sessões e as tarefas/episódios delas
  const METRICAS = [
    { chave: "conclusao", rotulo: "Tarefas concluídas", tipo: "pct", f: (S, T) => { const n = T.filter((x) => x.res === "completo").length; return T.length ? { v: n / T.length, texto: frac(n, T.length), base: `${T.length} tarefas` } : null; } },
    { chave: "interacao", rotulo: "Interação esperada observada", tipo: "pct", f: (S, T) => { const o = T.filter((x) => x.inter === "sim" || x.inter === "não"); const n = o.filter((x) => x.inter === "sim").length; return o.length ? { v: n / o.length, texto: frac(n, o.length), base: `${o.length} tarefas observáveis` } : null; } },
    { chave: "grave", rotulo: "Sessões com fricção grave", tipo: "pct", f: (S, T, E) => { const g = new Set(E.filter((e) => e.imp === "grave").map((e) => e.s)); return S.length ? { v: g.size / S.length, texto: frac(g.size, S.length), base: `${S.length} sessões` } : null; } },
    { chave: "episodios", rotulo: "Episódios de fricção por sessão", tipo: "num", f: (S, T, E) => (S.length ? { v: E.length / S.length, texto: `${nf.format(E.length / S.length)} · n ${S.length}`, base: `${S.length} sessões` } : null) },
    { chave: "satisf", rotulo: "Avaliação global positiva", tipo: "pct", f: (S) => { const g = S.filter((x) => x.sat.status === "avaliação global"); const n = g.filter((x) => x.sat.pol === "positiva").length; return g.length ? { v: n / g.length, texto: frac(n, g.length), base: `${g.length} sessões com avaliação global` } : null; } },
    { chave: "mental", rotulo: "NASA-TLX mental (mediana)", tipo: "nasa", f: (S) => nasaMed(S, "mental") },
    { chave: "esforco", rotulo: "NASA-TLX esforço (mediana)", tipo: "nasa", f: (S) => nasaMed(S, "esforco") },
    { chave: "frustracao", rotulo: "NASA-TLX frustração (mediana)", tipo: "nasa", f: (S) => nasaMed(S, "frustracao") },
    { chave: "recarga", rotulo: "Sessões com recarregamento (PostHog)", tipo: "pct", f: (S) => { const A = S.filter(phAlinhado); const n = A.filter((x) => x.ph.recargas > 0).length; return A.length ? { v: n / A.length, texto: frac(n, A.length), base: `${A.length} sessões com PostHog alinhado` } : null; } },
    { chave: "tempo", rotulo: "Mediana do tempo de conclusão", tipo: "seg", f: (S, T) => { const v = T.filter(tempoValido).map((x) => x.tc); const m = mediana(v); return m === null ? null : { v: m, texto: `${nf.format(Math.round(m))} s · n ${v.length}`, base: `${v.length} conclusões com tempo válido` }; } },
  ];
  function nasaMed(S, k) { const v = S.map((x) => x.nasa[k]).filter((x) => x !== null); const m = mediana(v); return m === null ? null : { v: m, texto: `${nf.format(m)} · n ${v.length}`, base: `${v.length} sessões` }; }

  const selC = document.getElementById("sel-carac"), selM = document.getElementById("sel-metrica");
  const temPerfil = D.sessoes.some((x) => x.perfil);
  if (selC) {
    for (const c of CARAC) h("option", { value: c.chave }, selC, c.rotulo);
    for (const m of METRICAS) h("option", { value: m.chave }, selM, m.rotulo);
    selC.value = CARAC.some((c) => c.chave === qs.get("carac")) ? qs.get("carac") : "freq";
    selM.value = METRICAS.some((m) => m.chave === qs.get("metrica")) ? qs.get("metrica") : "conclusao";
    const muda = () => {
      const p = new URLSearchParams(location.search);
      p.set("carac", selC.value); p.set("metrica", selM.value);
      trocaURL(null, "", "?" + p);
      perfilMetricas(recorte());
    };
    selC.addEventListener("change", muda);
    selM.addEventListener("change", muda);
  }

  function perfilMetricas(R) {
    const sec = document.getElementById("perfil");
    if (!sec) return;
    if (!temPerfil) { sec.hidden = true; return; }
    const car = CARAC.find((c) => c.chave === selC.value);
    const met = METRICAS.find((m) => m.chave === selM.value);
    const grupo = (d, cat) => {
      const S = R.porDisp(R.sess, d).filter((x) => x.perfil && x.perfil[car.chave] === cat);
      const ids = new Set(S.map((x) => x.id));
      return { S, T: R.tarefas.filter((x) => ids.has(x.s)), E: R.epis.filter((x) => ids.has(x.s)) };
    };
    const cats = car.cats.filter((cat) => R.series.some((se) => grupo(se.chave, cat).S.length)).map((c) => ({ chave: c, rotulo: c }));

    const fig = document.getElementById("c-composicao");
    const corpo = G.cartao(fig, { titulo: `Composição da amostra: ${minusc(car.rotulo)}`, sub: `Proporção das sessões de cada dispositivo em cada categoria (${R.series.map((se) => `${se.rotulo} n ${R.porDisp(R.sess, se.chave).filter((x) => x.perfil).length}`).join(", ")}). Mostra se os grupos são comparáveis.`, series: R.series });
    G.barrasH(corpo, {
      linhas: cats, series: R.series, max: 1, ticks: [0, 0.5, 1], formato: (v) => pf.format(v), espacoValor: 92, omitirNulos: true,
      valor: (l, se) => { const N = R.porDisp(R.sess, se.chave).filter((x) => x.perfil).length; const n = grupo(se.chave, l.chave).S.length; return n ? { v: n / N, texto: frac(n, N) } : null; },
    });

    const fig2 = document.getElementById("c-cruzamento");
    const corpo2 = G.cartao(fig2, { titulo: `${met.rotulo} por ${minusc(car.rotulo)}`, sub: "Cada barra é calculada só com as sessões daquela categoria e dispositivo; o n aparece no rótulo.", series: R.series });
    const vals = cats.flatMap((l) => R.series.map((se) => { const g = grupo(se.chave, l.chave); return met.f(g.S, g.T, g.E); })).filter(Boolean).map((x) => x.v);
    let max = 1, ticks = [0, 0.5, 1], formato = (v) => pf.format(v);
    if (met.tipo === "nasa") { max = 20; ticks = [0, 5, 10, 15, 20]; formato = (v) => nf.format(v); }
    if (met.tipo === "num") { max = Math.max(1, Math.ceil(Math.max(0, ...vals))); ticks = [0, max / 2, max]; formato = (v) => nf.format(v); }
    if (met.tipo === "seg") { max = Math.max(60, Math.ceil(Math.max(0, ...vals) / 60) * 60); ticks = [0, max / 2, max]; formato = (v) => `${nf.format(v)} s`; }
    G.barrasH(corpo2, {
      linhas: cats, series: R.series, max, ticks, formato, espacoValor: 104, omitirNulos: true,
      valor: (l, se) => {
        const g = grupo(se.chave, l.chave);
        if (!g.S.length) return null;
        const r = met.f(g.S, g.T, g.E);
        if (!r) return null;
        return { v: r.v, texto: r.texto, tip: { titulo: `${l.rotulo} · ${se.rotulo}`, linhas: [{ classe: se.classe, valor: r.texto, rotulo: met.rotulo }], extra: `${g.S.length} sessões · base: ${r.base}` } };
      },
    });
    const pequenos = cats.flatMap((l) => R.series.map((se) => ({ l, se, n: grupo(se.chave, l.chave).S.length }))).filter((g) => g.n > 0 && g.n < 5);
    G.nota(fig2, `${pequenos.length ? `Grupos com menos de 5 sessões: ${pequenos.map((g) => `${g.l.rotulo} · ${g.se.rotulo} (n ${g.n})`).join("; ")} — não interpretar diferenças nesses grupos. ` : ""}Leitura descritiva, sem teste estatístico. As categorias de tela e de largura da janela são diferentes em cada dispositivo. Navegador, sistema e largura «PostHog» são os registrados pela telemetria, não os informados no questionário.`);
    const aviso = document.getElementById("perfil-aviso");
    if (aviso) {
      const dist = (chave, cat) => R.series.map((se) => { const S = R.porDisp(R.sess, se.chave).filter((x) => x.perfil); return `${se.rotulo} ${S.filter((x) => x.perfil[chave] === cat).length}/${S.length}`; }).join(", ");
      aviso.textContent = `Antes de interpretar: 35 anos ou mais — ${dist("idade", "35 anos ou mais")}; uso muito frequente de mapas digitais — ${dist("freq", "Muito frequentemente")}. Familiaridade com o aparelho, com Curitiba ou com Paranaguá não tem variável correspondente no questionário de caracterização e não entra no cruzamento.`;
    }

    const fig3 = document.getElementById("c-perfil-tabela");
    fig3.replaceChildren();
    const cap = h("figcaption", {}, fig3);
    h("h3", {}, cap, `Todas as métricas por ${minusc(car.rotulo)}`);
    h("p", { class: "sub" }, cap, "Mesmo recorte dos filtros do topo. Percentuais com numerador e denominador; medianas com o n usado.");
    const cab = ["Categoria", "Dispositivo", "Sessões", ...METRICAS.map((m) => m.rotulo)];
    const w = h("div", { class: "rolagem" }, fig3);
    const tb = h("table", {}, w);
    const tr = h("tr", {}, h("thead", {}, tb));
    cab.forEach((c, i) => h("th", { scope: "col", class: i > 1 ? "num" : "" }, tr, c));
    const body = h("tbody", {}, tb);
    for (const l of cats) for (const se of R.series) {
      const g = grupo(se.chave, l.chave);
      if (!g.S.length) continue;
      const rr = h("tr", {}, body);
      [l.rotulo, se.rotulo, g.S.length, ...METRICAS.map((m) => { const r = m.f(g.S, g.T, g.E); return r ? r.texto : "—"; })]
        .forEach((c, i) => h("td", { class: i > 1 ? "num" : "" }, rr, c));
    }
    G.nota(fig3, "A caracterização entra no painel só em categorias agrupadas. Área: cartografia inclui engenharia cartográfica e de agrimensura, ciências geodésicas e geografia; as demais formações ficam em «outras áreas».");
  }

  /* ---------- render ---------- */
  function render() {
    const R = recorte();
    const nD = R.porDisp(R.sess, "desktop").length, nS = R.porDisp(R.sess, "smartphone").length;
    document.getElementById("resumo-filtro").textContent =
      `${R.sess.length} sessões (${R.series.map((d) => `${d.rotulo.toLowerCase()} ${d.chave === "desktop" ? nD : nS}`).join(", ")}) · ${R.tarefas.length} tarefas · ${R.epis.length} episódios`;
    G.esconder();
    kpis(R); comparacaoTarefa(R); eficacia(R); eficiencia(R); interacoes(R); posthog(R); friccoes(R); llms(R); satisfacao(R); carga(R); perfilMetricas(R); sessoes(R);
  }
  cabecalhoRodape(); render();
  let larguraAnterior = document.querySelector("main").clientWidth, timer;
  new ResizeObserver(() => {
    const w = document.querySelector("main").clientWidth;
    if (Math.abs(w - larguraAnterior) < 8) return;
    larguraAnterior = w;
    clearTimeout(timer);
    timer = setTimeout(render, 150);
  }).observe(document.querySelector("main"));
})();
