"""Aplica os ajustes de 18/12/2026 em assets/app.js: eficiência com a regra dos tempos
(telemetria/transcrição -> roteiro -> desistência). Os tempos vêm de data/correcoes_tarefas.js (no zip).

Uso (na raiz do repositório, depois dos scripts de 04/12, 09/12 e 16/12):  python3 ferramentas/aplicar_ajustes_2026-12-18.py
Cada trecho precisa existir uma única vez; se algo não bater, nada é gravado. Pode rodar de novo.
"""
import json, sys
from pathlib import Path

TROCAS = json.loads('[[["  const PRECISAO_PONTUAL = new Set([\\"segundos\\", \\"aproximada\\"]);"], "  // Regra de 18/12/2026: tempo medido (telemetria/transcrição, inclusive baixa precisão e até o encerramento) ou, sem medição, estimado no roteiro\\n  const PRECISAO_PONTUAL = new Set([\\"segundos\\", \\"aproximada\\", \\"baixa\\", \\"até encerramento\\", \\"roteiro\\", \\"roteiro (ajustado)\\"]);"], [["    { chave: \\"valido\\", rotulo: \\"Tempo de conclusão válido\\", nota: \\"concluída, tempo de conclusão com precisão segundos ou aproximada\\" },"], "    { chave: \\"valido\\", rotulo: \\"Tempo de conclusão válido\\", nota: \\"concluída, com tempo medido ou, sem medição, estimado no roteiro\\" },"], [["de quem concluiu a tarefa e teve o tempo medido com precisão."], "de quem concluiu a tarefa: tempo medido na telemetria e na transcrição ou, sem medição, estimado no roteiro."], [["\\"Tempo indisponível ou impedida\\"], linhas,"], "\\"Sem tempo (desistência ou impedida)\\"], linhas,"], [["    G.nota(fig, \\"Só entram no gráfico tarefas concluídas com o tempo de conclusão medido em segundos ou de forma aproximada. Os demais registros (desistências, respostas incorretas, tarefas com apenas um intervalo de tempo ou sem tempo) aparecem na tabela, cada um em sua categoria, e não entram na mediana. Até 23/11 o gráfico também mostrava respostas incorretas com tempo registrado (3 no desktop e 8 no smartphone). Há ainda tarefas concluídas em que a fonte guarda só o tempo até o fim do registro, e não o momento exato da conclusão; elas ficam fora até a decisão da pesquisa.\\");"], "    G.nota(fig, \\"Regra dos tempos (18/12/2026), nesta ordem: (1) tempo medido na telemetria e na transcrição, em segundos ou aproximado, inclusive o de baixa precisão e, nas tarefas concluídas, o tempo até o encerramento do registro; (2) sem medição, o tempo estimado no roteiro, em minutos (0 min = 30 s), ajustado ao intervalo medido quando o contradiz; (3) sem tempo no roteiro, a tarefa conta como desistência, sem tempo. Os tempos do roteiro têm precisão de minuto: medianas redondas, como 60 s ou 120 s, vêm deles. Só tarefas concluídas entram no gráfico; as não alcançadas aparecem na tabela, com o tempo até a desistência ou o encerramento.\\");"], [["Tempo válido: tarefa concluída com tempo de conclusão em precisão segundos ou aproximada."], "Tempo válido: tarefa concluída com tempo medido ou, sem medição, estimado no roteiro (regra de 18/12/2026)."]]')  # [[trechos antigos aceitos], trecho novo]


def aplicar(caminho, trocas):
    p = Path(caminho)
    texto = p.read_text(encoding="utf-8")
    for velhos, novo in trocas:
        achados = [v for v in velhos if texto.count(v) == 1]
        if not achados:
            if novo in texto:
                continue  # já aplicado
            sys.exit(f"{caminho}: trecho não encontrado. Nada foi gravado.\n  Início do trecho: {velhos[0][:90]!r}")
        texto = texto.replace(achados[0], novo)
    p.write_text(texto, encoding="utf-8")
    print(f"ok: {caminho}")


aplicar("assets/app.js", TROCAS)
