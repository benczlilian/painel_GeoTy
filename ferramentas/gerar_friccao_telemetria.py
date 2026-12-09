import pandas as pd, json, re, sys
src = sys.argv[1]; out = sys.argv[2]
x = pd.ExcelFile(src)
e = x.parse('Episódios consolidados'); te = x.parse('Telemetria – episódios')
sq = x.parse('Telemetria – sequências'); dr = x.parse('Diretrizes')
b = e[(e.evidencia == 'localizada e compatível') & (e.conta_ocorrencia == True)]
b = b.merge(te[['ep_id', 'relacao', 'o_que_sustenta', 'n_acoes_relevantes_intervalo']], on='ep_id', how='left', suffixes=('', '_te'))
REL = ['corroborou', 'complementou', 'contextualizou', 'contrariou', 'sem eventos relevantes no intervalo',
       'sem ação instrumentada correspondente', 'sem vínculo temporal', 'sem cobertura da fonte necessária']
assert set(b.relacao) <= set(REL), set(b.relacao) - set(REL)
def sem_fala(t):
    if not isinstance(t, str): return ''
    t = re.sub(r"[«\"“][^»\"”]{2,}[»\"”]", "[fala omitida]", t)
    t = re.sub(r"(?<![A-Za-zÀ-ú])'[A-Za-zÀ-ú][^']{3,}'", "[fala omitida]", t)
    return t.strip()
eps = []
for r in b.itertuples():
    rel = REL.index(r.relacao)
    apoio = rel <= 3
    eps.append([r.ep_id, r.sessao_id, r.tarefa, r.padrao, r.impacto, rel,
                sem_fala(r.o_que_sustenta) if apoio else '',
                sem_fala(r.obstaculo) if apoio else '',
                1 if r.origem_deteccao == 'telemetria' else 0])
ST = {'vinculada a episódio (automático)': 'v', 'vinculada a episódio (revisão manual)': 'm',
      'episódio identificado pela telemetria (revisão manual)': 'n',
      'indício de telemetria (alinhamento amplo: sem vínculo à fala)': 'i1',
      'indício de telemetria (sem fala de dificuldade no trecho estimado)': 'i2',
      'indício de telemetria (revisão manual: a fala não sustenta obstáculo)': 'i3',
      'indício de telemetria (fora do intervalo transcrito)': 'i4'}
assert set(sq.status_triagem) <= set(ST)
seqs = []
for r in sq.itertuples():
    hs = [h.split('_')[0] for h in str(r.heuristicas).split('; ')]
    seqs.append([r.sessao_id, hs, ST[r.status_triagem], int(r.n_eventos)])
dirs = [{'id': r.id, 'prioridade': r.prioridade, 'padroes': [p.strip() for p in str(r.padroes).split(';')], 'telemetria': r.telemetria}
        for r in dr.itertuples()]
D = {
  'fonte': 'Consolidado_friccoes.xlsx: abas «Episódios consolidados» (evidência localizada e compatível, contada como ocorrência), «Telemetria – episódios», «Telemetria – sequências» e «Diretrizes».',
  'relacoes': REL,
  'ep_campos': ['ep_id', 's', 't', 'p', 'imp', 'rel', 'sustenta', 'obstaculo', 'origem_tel'],
  'ep': eps,
  'seq_campos': ['s', 'heuristicas', 'status', 'n_eventos'],
  'seq': seqs,
  'heuristicas': {
    'H1': 'Repetição do mesmo controle: ≥3 acionamentos seguidos em ≤10 s',
    'H1b': 'Cliques no mapa: ≥6 em ≤15 s',
    'H2': 'Alternância Ver mapa/Ver história: ≥3 em ≤60 s',
    'H3': 'Pins sucessivos: ≥3 seleções em ≤30 s',
    'H4': 'Recarregamento: nova carga da página depois da primeira',
    'H5': 'Retorno ao início fora da T6 ou repetido em ≤60 s',
    'H6': 'Imagem ampliada: ≥2 tentativas de fechar em ≤15 s',
    'H7': 'Camadas: ≥4 alternâncias em ≤30 s',
    'H8': 'Indicador de abertura: ≥2 cliques em ≤20 s'},
  'status_seq': {'v': 'vinculada a episódio (automático)', 'm': 'vinculada a episódio (revisão manual)', 'n': 'episódio novo identificado pela telemetria',
                 'i1': 'indício: alinhamento amplo, sem vínculo à fala', 'i2': 'indício: sem fala de dificuldade no trecho estimado',
                 'i3': 'indício: a fala não sustenta obstáculo (revisão manual)', 'i4': 'indício: fora do intervalo transcrito'},
  'diretrizes': dirs,
}
js = '/* Cruzamento fricção × telemetria, gerado de Consolidado_friccoes.xlsx (provisório). */\nwindow.FRIC_TEL = ' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(out, 'w', encoding='utf-8').write(js)
print(len(eps), len(seqs), len(dirs), len(js))
