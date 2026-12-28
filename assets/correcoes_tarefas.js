/* Aplica as correções de data/correcoes_tarefas.js sobre window.DADOS.tarefas, antes de app.js:
   o tempo de cada tarefa pela regra de 18/12/2026
   (telemetria/transcrição; sem medição, roteiro; sem tempo no roteiro, desistência).
   Cada tarefa é achada por sessão + tarefa. Tarefas corrigidas ganham corr = true. */
(function () {
  "use strict";
  const D = window.DADOS, C = window.CORRECOES_TAREFAS;
  const res = { total: 0, aplicadas: 0, falhas: [] };
  window.CORRECOES_APLICADAS = res;
  if (!D || !Array.isArray(D.tarefas) || !C || !Array.isArray(C.tarefas)) return;
  res.total = C.tarefas.length;
  res.data = C.data;
  if (D.meta) D.meta.revisado_em = "2026-12-27";
  const porChave = new Map(D.tarefas.map((t) => [`${t.s}|${t.t}`, t]));
  for (const c of C.tarefas) {
    const x = porChave.get(`${c.s}|${c.t}`);
    if (!x) { res.falhas.push(`${c.s} ${c.t}`); continue; }
    if (c.inter !== undefined) x.inter_rot = c.inter; // só sensibilidade (27/12/2026)
    if (c.tc !== undefined) x.tc = c.tc;
    if (c.te !== undefined) x.te = c.te;
    if (c.prec !== undefined) { x.prec_ant = x.prec; x.prec = c.prec; }
    if (c.prec === "desistência") x.enc = "desistência";
    if (c.fonte_tempo) x.fonte_tempo = c.fonte_tempo;
    x.corr = true;
    res.aplicadas += 1;
  }
  if (res.falhas.length) console.warn("Correções de tarefas não encontradas nos dados do painel:", res.falhas);
})();
