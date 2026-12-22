import re, sys, subprocess, collections, unicodedata
pdf, md = sys.argv[1], sys.argv[2]
def toks(s):
    s = unicodedata.normalize('NFC', s).lower().replace('’', "'").replace('\\\\', ' ')
    return collections.Counter(re.findall(r'[^\W_]+', s))
pages = re.split(r'^@page \d+\n', open(md, encoding='utf-8').read(), flags=re.M)[1:]
bad = 0
for i, mine in enumerate(pages, 1):
    src = subprocess.run(['pdftotext','-f',str(i),'-l',str(i),'-layout',pdf,'-'],capture_output=True,text=True).stdout
    src = re.sub(r'Cours DELF B2 – Guide de préparation\s+Page \d+', '', src)
    src = re.sub(r'(\w)-\n\s*', r'\1-', src)
    a, b = toks(src), toks(mine)
    miss, extra = a - b, b - a
    if miss or extra: bad += 1
    print(i, sum(a.values()), 'manquants', dict(miss), 'ajoutés', dict(extra))
print('pages', len(pages), 'avec écart', bad)
