"""Gera js/data.js a partir da planilha original (somente leitura).

Uso: python3 tools/build_data.py <planilha.xlsx convertida> <saida js/data.js>
A planilha deve ser o .xlsx convertido do .xls original (ex.: via soffice --convert-to xlsx).
"""
import json, re, sys, zipfile
from xml.etree import ElementTree as ET

M = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'

src, out = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(src)
ss = [''.join(t.text or '' for t in si.iter(M + 't'))
      for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall(M + 'si')]
wb = ET.fromstring(z.read('xl/workbook.xml'))
rels = {r.get('Id'): r.get('Target') for r in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}

def sheet_xml(name):
    for s in wb.find(M + 'sheets'):
        if s.get('name') == name:
            return ET.fromstring(z.read('xl/' + rels[s.get(R)]))
    raise KeyError(name)

def cells(name):
    """Retorna {ref: (texto_ou_None, formula_ou_None, valor_ou_None)}."""
    res = {}
    for c in sheet_xml(name).iter(M + 'c'):
        f = c.find(M + 'f'); v = c.find(M + 'v'); t = c.get('t')
        txt = None; val = None
        if v is not None:
            if t == 's':
                txt = ss[int(v.text)]
            elif t == 'inlineStr':
                txt = ''.join(x.text or '' for x in c.iter(M + 't'))
            else:
                try: val = float(v.text)
                except (TypeError, ValueError): txt = v.text
        if txt is None and t == 'inlineStr':
            txt = ''.join(x.text or '' for x in c.iter(M + 't'))
        res[c.get('r')] = (txt, f.text if f is not None else None, val)
    return res

# ---------- VOLUMES: 33 linhas (revestimento x coluna) com fatores das fórmulas ----------
vc = cells('VOLUMES')
def tubing_norm(s):
    s = s.strip().replace('3.1/2"', '3 1/2"').replace('3.1/2', '3 1/2')
    return s
# peso do revestimento derivado da capacidade interna (constante na coluna G): ID = sqrt(G/0.003187)
WEIGHT_BY_G = {'0.0801': 14, '0.0781': 15.5, '0.0763': 17, '0.0728': 20,
               '0.1328': 20, '0.1292': 23, '0.1255': 26, '0.1219': 29,
               '0.2536': 36, '0.2488': 40, '0.2443': 43.5}
rows = {}
for ref, (txt, f, val) in vc.items():
    m = re.match(r'([A-Z]+)(\d+)$', ref)
    rows.setdefault(int(m.group(2)), {})[m.group(1)] = (txt, f)
volume_rows = []
casing = None
for r in range(8, 41):
    cols = rows.get(r, {})
    if 'B' in cols and cols['B'][0]:
        casing = cols['B'][0].strip().replace('9.5/8', '9 5/8')
        size_line = casing
    if 'E' not in cols or not cols['E'][0]:
        continue
    factors = []
    for col in 'FGHIJ':
        f = cols[col][1]
        mm = re.search(r'\*(0\.\d+)\)?\s*$', f or '')
        if not mm:
            mm = re.search(r'\*(0\.\d+)', f or '')
        factors.append(float(mm.group(1)))
    g_key = f"{factors[1]:.4f}"
    volume_rows.append({
        'casing': casing.replace('"', '″'),
        'weight': WEIGHT_BY_G[g_key],
        'tubing': tubing_norm(cols['E'][0]).replace('"', '″'),
        'factors': factors,          # [anular+tubo, revestimento, anular, coluna, aço]  (bbl/m)
        'row': r,
    })

# ---------- Tabelas estáticas ----------
cc = cells('VAZÃO DE CIRCULAÇÃO')
circ = [
    ['Diâmetro do tubo', 'Revestimento', 'Circulação direta (bbl/min)', 'Circulação reversa (bbl/min)'],
]
# Lê as linhas da tabela diretamente (texto e valores)
def cval(ref):
    t, f, v = cc.get(ref, (None, None, None))
    return t if t is not None else v
rows_circ = []
tubo_atual = None
for r in range(6, 12):
    # B = diâmetro do tubo (só na 1ª linha do grupo), E = revestimento, K = circulação direta, Q = reversa
    if cval(f'B{r}'):
        tubo_atual = cval(f'B{r}').strip()
    rev = (cval(f'E{r}') or '').strip()
    direta = cval(f'K{r}')
    reversa = cval(f'Q{r}')
    rows_circ.append({'tubo': tubo_atual, 'revestimento': rev, 'direta': direta,
                      'reversa': reversa if isinstance(reversa, float) else None})

ca = cells('SEPARADORES CAVINS')
def cv(ref):
    t, f, v = ca.get(ref, (None, None, None))
    return t if t is not None else v
cavins = []
for r in range(6, 15):
    modelo = [cv(f'{c}{r}') for c in 'BCD']
    vals = [cv(f'{c}{r}') for c in 'EFGHIJKL']
    cavins.append({'modelos': modelo, 'bcs_max': vals[0], 'bcp_min': vals[2], 'bm_max': vals[4], 'bm_min': vals[6]})


# ---------- DIFERENCIAL DE PRESSÃO (packer): tabelas de consulta e textos de orientação ----------
dp = cells('DIFERENCIAL DE PRESSÃO')
def dv(ref):
    t, f, val = dp.get(ref, (None, None, None))
    return t if t is not None else val
def limpa(t):
    return ' '.join(str(t or '').replace('"', '″').split())
def junta(*ref):
    return limpa(' '.join(str(dv(r) or '') for r in ref))
dp_casings = []
for r in range(5, 25):
    rotulo = dv(f'AA{r}')
    if not rotulo:
        continue
    dp_casings.append({'label': limpa(rotulo), 'id': dv(f'AD{r}')})
dp_tubings = []
for r in range(25, 32):
    rotulo = dv(f'AA{r}')
    if not rotulo:
        continue
    dp_tubings.append({'label': limpa(rotulo), 'id': dv(f'AD{r}'), 'od': dv(f'AE{r}'),
                       'peso': dv(f'AF{r}'), 'tracao': dv(f'AG{r}')})
# textos de orientação: código = operação (1 equipar / 2 desequipar) + resultado (1 impossível / 2 perigosa / 3 segura)
dp_textos = {
    '11': junta('D26', 'D27'),
    '21': junta('D28', 'D29'),
    '12': junta('D30', 'D31'),
    '22': junta('D32', 'D33'),
    '13': junta('D34', 'D35'),
    '23': junta('D36', 'D37'),
}
payload_dp = {'casings': dp_casings, 'tubings': dp_tubings, 'textos': dp_textos}

# ---------- Escrita ----------
payload = {
    'origem': 'Planilha de utilitários de sonda — abas VOLUMES, VAZÃO DE CIRCULAÇÃO, SEPARADORES CAVINS',
    'volumes': volume_rows,
    'circulacao_rows': rows_circ,
    'cavins': cavins,
    'diferencial': payload_dp,
}
with open(out, 'w', encoding='utf-8') as fh:
    fh.write('// Gerado por tools/build_data.py a partir da planilha original. Não editar à mão.\n')
    fh.write('export const DATA = ')
    json.dump(payload, fh, ensure_ascii=False, indent=1)
    fh.write(';\n')
print('linhas de volumes:', len(volume_rows))
print('circulação:', rows_circ)
print('packer casings/tubings:', len(dp_casings), len(dp_tubings)); print('cavins linhas:', len(cavins), cavins[0])
