/* Aplica as correções de data/correcoes_tarefas.js sobre window.DADOS.tarefas, antes de app.js:
   interação esperada decidida pelo roteiro e, onde houver, o tempo estimado do roteiro.
   Cada tarefa é achada por sessão + tarefa. Tarefas corrigidas ganham corr = true e inter_ant. */
(function () {
  "use strict";
  const D = window.DADOS, C = window.CORRECOES_TAREFAS;
  const res = { total: 0, aplicadas: 0, falhas: [] };
  window.CORRECOES_APLICADAS = res;
  if (!D || !Array.isArray(D.tarefas) || !C || !Array.isArray(C.tarefas)) return;
  res.total = C.tarefas.length;
  res.data = C.data;
  for (const c of C.tarefas) {
    const x = D.tarefas.find((t) => t.s === c.s && t.t === c.t);
    if (!x) { res.falhas.push(`${c.s} ${c.t}`); continue; }
    x.inter_ant = x.inter;
    x.inter = c.inter;
    if (c.tc !== undefined) { x.tc = c.tc; x.prec = c.prec || x.prec; }
    if (c.te !== undefined) x.te = c.te;
    if (c.fonte_tempo) x.fonte_tempo = c.fonte_tempo;
    x.corr = true;
    res.aplicadas += 1;
  }
  if (res.falhas.length) console.warn("Correções de tarefas não encontradas nos dados do painel:", res.falhas);
})();
