"""Aplica os ajustes de 04/12/2026 em assets/app.js e data/dados.js do repositório do painel.

Uso (na raiz do repositório):  python3 ferramentas/aplicar_ajustes_2026-12-04.py
- NASA-TLX: perguntas e extremos do formulário aplicado (1 = muito baixo, 20 = muito alto);
  Desempenho = sucesso percebido, direção inversa à do original.
- Piloto manual codificado por duas pessoas: vale como validação humana.
- Motivos das sessões kjt-rgmh-ano (aceita) e vba-stwx-rdz (invalidada).
Cada trecho precisa existir uma única vez; se algo não bater, nada é gravado naquele arquivo.
"""
import sys
from pathlib import Path

APP = [
    ("""  // Extremos e direção conforme o instrumento original (NASA TLX, Hart & Staveland, 1988; versão papel e lápis da NASA Ames).
  const NASA = [
    { chave: "mental", rotulo: "Mental", pergunta: "Quanta atividade mental e perceptiva foi exigida?", extremos: "Muito baixa – Muito alta", direcao: "maior = mais demanda" },
    { chave: "fisica", rotulo: "Física", pergunta: "Quanta atividade física foi exigida?", extremos: "Muito baixa – Muito alta", direcao: "maior = mais demanda" },
    { chave: "temporal", rotulo: "Temporal", pergunta: "Quanta pressão de tempo você sentiu?", extremos: "Muito baixa – Muito alta", direcao: "maior = mais pressão de tempo percebida" },
    { chave: "esforco", rotulo: "Esforço", pergunta: "Quanto você precisou se esforçar para atingir seu nível de desempenho?", extremos: "Muito baixo – Muito alto", direcao: "maior = mais esforço" },
    { chave: "frustracao", rotulo: "Frustração", pergunta: "Quão inseguro, desanimado, irritado ou estressado você se sentiu?", extremos: "Muito baixa – Muito alta", direcao: "maior = mais frustração" },
    { chave: "desempenho", rotulo: "Desempenho (direção a confirmar)", destaque: true, pergunta: "Quão bem-sucedido você foi em fazer o que foi pedido?", extremos: "Perfeito – Fracasso (original)", direcao: "no original, maior = pior desempenho percebido; a direção do formulário usado não está documentada" },
  ];""",
     """  // Perguntas e extremos do formulário aplicado (adaptação do NASA TLX, Hart & Staveland, 1988): escala de 1 a 20,
  // com 1 = «muito baixo» e 20 = «muito alto» em todas as perguntas. Em Desempenho a pergunta é sobre sucesso,
  // então a direção é inversa à do original (Perfeito–Fracasso).
  const NASA = [
    { chave: "mental", rotulo: "Mental", pergunta: "Quão mentalmente exigente foi a tarefa?", extremos: "1 muito baixo – 20 muito alto", direcao: "maior = mais demanda" },
    { chave: "fisica", rotulo: "Física", pergunta: "Quão fisicamente exigente foi a tarefa?", extremos: "1 muito baixo – 20 muito alto", direcao: "maior = mais demanda" },
    { chave: "temporal", rotulo: "Temporal", pergunta: "Quão apressado ou corrido foi o ritmo da tarefa?", extremos: "1 muito baixo – 20 muito alto", direcao: "maior = mais pressão de tempo percebida" },
    { chave: "esforco", rotulo: "Esforço", pergunta: "O quanto você teve que trabalhar (mental e fisicamente) para atingir seu nível de desempenho?", extremos: "1 muito baixo – 20 muito alto", direcao: "maior = mais esforço" },
    { chave: "frustracao", rotulo: "Frustração", pergunta: "Quão inseguro, desanimado, irritado, estressado e incomodado você se sentiu?", extremos: "1 muito baixo – 20 muito alto", direcao: "maior = mais frustração" },
    { chave: "desempenho", rotulo: "Desempenho (sucesso percebido)", destaque: true, pergunta: "Quão bem-sucedido você foi em realizar o que lhe foi pedido?", extremos: "1 muito baixo – 20 muito alto", direcao: "maior = mais sucesso percebido (inverso do original, em que maior = fracasso)" },
  ];"""),
    ("""    ext.textContent = "Extremos do instrumento original: «Muito baixa» à esquerda e «Muito alta» à direita nas cinco dimensões de demanda; em Desempenho, «Perfeito» à esquerda e «Fracasso» à direita.";""",
     """    ext.textContent = "Extremos do formulário aplicado: 1 = «muito baixo» e 20 = «muito alto» nas seis perguntas. Em Desempenho a pergunta é «Quão bem-sucedido você foi em realizar o que lhe foi pedido?», então valores altos indicam mais sucesso percebido, ao contrário do instrumento original (Perfeito–Fracasso).";"""),
    ("""G.tabela(fig, ["Dimensão", "Pergunta (original, traduzida)", "Extremos", "Direção",""",
     """G.tabela(fig, ["Dimensão", "Pergunta (formulário aplicado)", "Extremos", "Direção","""),
    ("""    G.nota(fig, "O instrumento original tem 21 marcas (0 a 100 em passos de 5); o arquivo traz valores de 1 a 20, então a conversão usada no formulário precisa ser confirmada. *Desempenho: no original, valores altos indicam desempenho percebido pior (fracasso); como a direção do formulário aplicado não está documentada, a dimensão é lida à parte e não há escore composto. A demanda temporal é percepção de pressão de tempo, não tempo medido.");""",
     """    G.nota(fig, "O formulário aplicado usou escala de 1 a 20 (o original tem 21 marcas, de 0 a 100 em passos de 5), com os extremos «muito baixo» e «muito alto» em todas as perguntas. *Desempenho: valores altos = mais sucesso percebido, direção inversa à das outras cinco dimensões; num escore composto (Raw TLX) ela teria de ser invertida (21 − valor). O painel não calcula escore composto. A demanda temporal é percepção de pressão de tempo, não tempo medido.");"""),
    ("""A independência do piloto em relação ao consolidado ainda está pendente de confirmação; não é gabarito. A matriz""",
     """O piloto foi codificado manualmente por duas pessoas e é a referência de validação humana da detecção. A matriz"""),
    ("""A comparação com o piloto manual de sete sessões depende da confirmação de que o piloto foi feito sem ver as saídas dos modelos.""",
     """A validação humana vem do piloto manual de sete sessões, codificado por duas pessoas."""),
]
DADOS = [
    ("""Pendente: sessão sem compartilhamento de tela (asterisco)""",
     """Sem compartilhamento de tela: aceita (não é critério de exclusão)"""),
    ("""Pendente: T4 'atividade diferente devido problema no layer' (Obs sem asterisco)""",
     """Teste invalidado: tarefa alterada na T4 (atividade diferente devido a problema no layer)"""),
]


def aplicar(caminho, trocas):
    p = Path(caminho)
    texto = p.read_text(encoding="utf-8")
    for velho, novo in trocas:
        if novo in texto and velho not in texto:
            continue  # já aplicado
        n = texto.count(velho)
        if n != 1:
            sys.exit(f"{caminho}: trecho encontrado {n} vez(es), esperado 1. Nada foi gravado neste arquivo.\n  Início do trecho: {velho[:90]!r}")
        texto = texto.replace(velho, novo)
    p.write_text(texto, encoding="utf-8")
    print(f"ok: {caminho}")


aplicar("assets/app.js", APP)
aplicar("data/dados.js", DADOS)
