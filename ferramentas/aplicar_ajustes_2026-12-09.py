"""Aplica os ajustes de 09/12/2026 em assets/app.js do repositório do painel.

Uso (na raiz do repositório, depois do script de 04/12):  python3 ferramentas/aplicar_ajustes_2026-12-09.py
- Síntese das LLMs: título dentro de figcaption e cautelas como notas (vão para o botão «?»).
- Rodapé: autoria, vínculo ao PPGCG/UFPR e data da última atualização.
Cada trecho precisa existir uma única vez; se algo não bater, nada é gravado.
"""
import sys
from pathlib import Path

APP = [
    ("""      h("h3", {}, box, "Semelhanças e diferenças entre os quatro modelos");""",
     """      h("h3", {}, h("figcaption", {}, box), "Semelhanças e diferenças entre os quatro modelos");"""),
    ("""      lista("Cautelas", [""",
     """      // cautelas: vão para o botão «?» do quadro (p.nota)
      ["""),
    ("""        "Os números seguem os filtros do topo (dispositivo e amostra).",
      ]);""",
     """        "Os números seguem os filtros do topo (dispositivo e amostra).",
      ].forEach((t) => G.nota(box, t));"""),
    ("""    document.getElementById("rodape").textContent = `Dados referentes a uma pesquisa acadêmica vinculada ao Programa de Pós-Graduação em Ciências Geodésicas (PPGCG) da Universidade Federal do Paraná (UFPR). Última atualização: ${dia}/${mes}/${ano}.`;""",
     """    document.getElementById("rodape").textContent = `Nicolas dos Santos Rosa · Pesquisa vinculada ao PPGCG/UFPR · Última atualização: ${dia}/${mes}/${ano}`;"""),
]


def aplicar(caminho, trocas):
    p = Path(caminho)
    texto = p.read_text(encoding="utf-8")
    for velho, novo in trocas:
        if novo in texto and velho not in texto:
            continue  # já aplicado
        n = texto.count(velho)
        if n != 1:
            sys.exit(f"{caminho}: trecho encontrado {n} vez(es), esperado 1. Nada foi gravado.\n  Início do trecho: {velho[:90]!r}")
        texto = texto.replace(velho, novo)
    p.write_text(texto, encoding="utf-8")
    print(f"ok: {caminho}")


aplicar("assets/app.js", APP)
