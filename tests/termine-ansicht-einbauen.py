import sys,re
root=sys.argv[1]
p=root+'/app.js'; s=open(p).read()
n=s.index('function termineLaden(b) {')
end=s.index('\n  });\n}\n', n)
body=s[n:end]
old="  datenLaden(schluessel, 'termine', daten, (r, ausGeraet, fehler) => {"
assert old in body
body=body.replace(old,"  const zeichnen = (r, ausGeraet, fehler) => {",1)
old2="""        <h2>${titel} · 6 Wochen</h2>
        ${termineListe(r, mitAktionen, null, a === 'spieler' && !(r.auswahl && (r.auswahl.spielt || []).length) ? 'Wähle oben, wo du spielst.' : '')}"""
assert old2 in body
body=body.replace(old2,"""        <h2>${titel}</h2>
        ${TerminAnsicht.html(r, {
          detail: (liste, leer) => termineListe(r, mitAktionen, liste, leer),
          leer: a === 'spieler' && !(r.auswahl && (r.auswahl.spielt || []).length) ? 'Wähle oben, wo du spielst.' : ''
        })}""",1)
old3="    if (a === 'obmann') return;\n"
assert old3 in body
body=body.replace(old3,"    TerminAnsicht.binden(ziel, () => zeichnen(r, ausGeraet, fehler));\n"+old3,1)
s=s[:n]+body+"\n  };\n  datenLaden(schluessel, 'termine', daten, zeichnen);\n}\n"+s[end+len('\n  });\n}\n'):]
s=s.replace("daten: { alle: true, tage: 42 }","daten: { alle: true, tage: 70 }").replace("daten: { spieler: true, tage: 42 }","daten: { spieler: true, tage: 70 }").replace("return { schluessel: 'termine', daten: { tage: 42 } };","return { schluessel: 'termine', daten: { tage: 70 } };")
open(p,'w').write(s)
p=root+'/index.html'; s=open(p).read()
if 'termine-ansicht.js' not in s:
    s=s.replace('  <script src="app.js"></script>','  <script src="termine-ansicht.js"></script>\n  <script src="app.js"></script>',1)
open(p,'w').write(s)
p=root+'/sw.js'; s=open(p).read()
if 'termine-ansicht.js' not in s:
    s=s.replace("  './app.js',","  './termine-ansicht.js',\n  './app.js',",1)
open(p,'w').write(s)
