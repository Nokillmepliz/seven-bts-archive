#!/usr/bin/env python3
import json,pathlib
root=pathlib.Path(__file__).parent
p=root/'data'
d={}
for k in ('members','albums','tours','media','news','eras'):
    f=p/(k+'.json')
    d[k]=json.loads(f.read_text()) if f.exists() else ([] if k!='tours' else {})
notifications=p/'public-notifications.json'
d['notificationEvents']=json.loads(notifications.read_text()) if notifications.exists() else {'schema':1,'events':[]}
(p/'catalog.js').write_text('window.SEVEN_DATA = '+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
print('Built:',{k:len(v) for k,v in d.items()})
