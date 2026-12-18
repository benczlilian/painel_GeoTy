/* Botão «?» em cada quadro: move para um painel suspenso a descrição do figcaption (p.sub),
   as notas (p.nota), os quadros explicativos (div.explica) e as linhas de detalhe (p.ct-det)
   filhos diretos do quadro. Remonta sozinho quando os quadros são redesenhados. */
(function () {
  "use strict";
  const h = (tag, attrs, parent, text) => {
    const e = document.createElement(tag);
    for (const k in attrs || {}) { if (k === "class") e.className = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  };
  let aberta = null, n = 0;
  function fechar() {
    if (!aberta) return;
    aberta.painel.hidden = true;
    aberta.btn.setAttribute("aria-expanded", "false");
    aberta = null;
  }
  function montar(fig) {
    if (fig.querySelector(":scope > .ajuda-btn")) return;
    const itens = [...fig.querySelectorAll(":scope > figcaption > p.sub, :scope > p.nota, :scope > div.explica, :scope > p.ct-det")];
    if (!itens.length) return;
    const id = `ajuda-q-${++n}`;
    const btn = h("button", { type: "button", class: "ajuda-btn", "aria-expanded": "false", "aria-controls": id, "aria-label": "Sobre este gráfico", title: "Sobre este gráfico" }, null, "?");
    const painel = h("div", { class: "ajuda-painel", id, role: "dialog", "aria-label": "Sobre este gráfico" });
    painel.hidden = true;
    const cab = h("div", { class: "ajuda-cab" }, painel);
    const tit = fig.querySelector(":scope > figcaption h3");
    h("strong", {}, cab, tit ? tit.textContent : "Sobre este gráfico");
    const x = h("button", { type: "button", class: "ajuda-fechar", "aria-label": "Fechar" }, cab, "×");
    for (const el of itens) painel.appendChild(el);
    fig.prepend(painel);
    fig.prepend(btn);
    fig.classList.add("com-ajuda");
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const abrir = painel.hidden;
      fechar();
      if (abrir) { painel.hidden = false; btn.setAttribute("aria-expanded", "true"); aberta = { painel, btn }; }
    });
    x.addEventListener("click", (e) => { e.stopPropagation(); fechar(); btn.focus(); });
    painel.addEventListener("click", (e) => e.stopPropagation());
  }
  const todas = () => { for (const fig of document.querySelectorAll("figure.cartao")) montar(fig); };
  document.addEventListener("click", fechar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && aberta) { const b = aberta.btn; fechar(); b.focus(); } });
  let agendado = false;
  new MutationObserver(() => {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => { agendado = false; todas(); });
  }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState !== "loading") todas(); else document.addEventListener("DOMContentLoaded", todas);
})();
