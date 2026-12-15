/* Aplica a validação humana do impacto (data/validacao_humana.js) sobre window.DADOS.episodios,
   antes de app.js desenhar o painel. Cada episódio é achado pela posição e conferido por sessão,
   tarefa, padrão e impacto anterior; se a posição não bater, procura o mesmo par na sessão.
   Episódios validados ganham val = true e imp_ant = impacto anterior. */
(function () {
  "use strict";
  const D = window.DADOS, V = window.VALIDACAO_HUMANA;
  const res = { total: 0, aplicados: 0, falhas: [] };
  window.VALIDACAO_APLICADA = res;
  if (!D || !Array.isArray(D.episodios) || !V || !Array.isArray(V.episodios)) return;
  res.total = V.episodios.length;
  res.data = V.data;
  const usados = new Set();
  const confere = (e, v) => e && e.s === v.s && e.t === v.t && e.p === v.p && e.imp === v.de;
  for (const v of V.episodios) {
    let idx = confere(D.episodios[v.i], v) && !usados.has(v.i) ? v.i : -1;
    if (idx < 0) idx = D.episodios.findIndex((e, k) => !usados.has(k) && confere(e, v));
    if (idx < 0) { res.falhas.push(v.ep); continue; }
    const e = D.episodios[idx];
    usados.add(idx);
    e.imp_ant = e.imp;
    e.imp = v.para;
    e.val = true;
    res.aplicados += 1;
  }
  if (res.falhas.length) console.warn(`Validação humana: ${res.falhas.length} episódio(s) não encontrados nos dados do painel`, res.falhas);
})();
