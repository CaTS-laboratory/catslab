import base64,json,time,subprocess,urllib.request,socket,tempfile
from pathlib import Path
base=Path(__file__).resolve().parent.parent
artifacts=tempfile.TemporaryDirectory(prefix='cats-home-browser-')
out=Path(artifacts.name)
def port():
 with socket.socket() as sock:
  sock.bind(('127.0.0.1',0));return sock.getsockname()[1]
app_port,driver_port=port(),port()
origin='http://127.0.0.1:'+str(app_port)
driver='http://127.0.0.1:'+str(driver_port)
app=subprocess.Popen(['python3','-m','http.server',str(app_port),'--bind','127.0.0.1','--directory',str(base/'cats-dist')],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
gecko=subprocess.Popen(['geckodriver','--host','127.0.0.1','--port',str(driver_port)],stdout=(out/'gecko.log').open('w'),stderr=subprocess.STDOUT)
def req(url,body=None,method=None):
 data=None if body is None else json.dumps(body).encode()
 with urllib.request.urlopen(urllib.request.Request(url,data=data,method=method,headers={'Content-Type':'application/json'}),timeout=45) as r:
  return json.loads(r.read()) if r.headers.get('Content-Type','').startswith('application/json') else None
def wait(url):
 for _ in range(100):
  try: req(url);return
  except Exception: time.sleep(.1)
 raise RuntimeError('Service not ready '+url)
session=None
try:
 wait(origin);wait(driver+'/status')
 session=req(driver+'/session',{'capabilities':{'alwaysMatch':{'browserName':'firefox','moz:firefoxOptions':{'args':['-headless'],'prefs':{'webgl.force-enabled':True,'gfx.webrender.software':True,'webgl.disabled':False,'layout.css.prefers-color-scheme.content-override':1}}}}})['value']['sessionId']
 def wd(path,body=None,method=None): return req(driver+'/session/'+session+path,body,method)['value']
 def js(code,*args):return wd('/execute/sync',{'script':code,'args':list(args)})
 def until(code):
  for _ in range(100):
   if js(code):return
   time.sleep(.15)
  raise RuntimeError('condition failed '+code+' '+str(js('return [document.querySelector("#error").textContent,document.querySelector("#status").textContent,document.querySelector("#proof-stage").hidden,window.innerWidth,window.innerHeight]')))
 def click(id): js('document.getElementById(arguments[0]).click()',id)
 def snap(name): (out/name).write_bytes(base64.b64decode(wd('/screenshot')))
 wd('/window/rect',{'width':1440,'height':920})
 wd('/url',{'url':origin})
 until('return !document.querySelector("#proof-stage").hidden && document.querySelector("#proof-stage canvas") && document.querySelectorAll(".node-label").length>5')
 until('return document.querySelector("#status").textContent==="Valid" && [...document.querySelectorAll(".node-label")].some(e=>e.style.visibility==="visible")')
 assert js('return document.querySelector("#show-3d").getAttribute("aria-pressed")==="true" && document.querySelector("#tableau-tour").hidden')
 coords=js('return [...document.querySelectorAll(".node-label")].map(e=>[e.style.transform,e.style.visibility])')
 time.sleep(1.3)
 assert coords==js('return [...document.querySelectorAll(".node-label")].map(e=>[e.style.transform,e.style.visibility])'), 'scene moves without input'
 snap('desktop.png')
 click('show-tableau');until('return !document.getElementById("tableau-scroll").hidden && document.querySelectorAll(".tableau-line").length>5')
 js('document.querySelector(".tableau-line").click()');until('return document.querySelector("#line-dialog").open')
 js('document.querySelector("#line-dialog").close()')
 click('show-3d');until('return !document.getElementById("proof-stage").hidden')
 js('const f=document.getElementById("formula");f.value="□p → p";f.dispatchEvent(new Event("input"));')
 click('play');until('return document.querySelector("#status").textContent==="Invalid"')
 click('model-details');until('return document.getElementById("model-dialog").open && document.querySelector(".countermodel-table")')
 js('document.querySelector("#model-dialog").close()')
 click('start-tour');until('return !document.getElementById("tableau-tour").hidden')
 assert js('return document.getElementById("tour-auto").getAttribute("aria-pressed")==="false"')
 a=js('return document.getElementById("tour-title").textContent');click('tour-next');assert a!=js('return document.getElementById("tour-title").textContent')
 click('tour-exit');until('return document.getElementById("tableau-tour").hidden && document.querySelector("#status").textContent==="Invalid"')
 # Check that explicit autoplay advances only the examples, not the camera.
 click('start-tour');until('return !document.getElementById("tableau-tour").hidden')
 click('tour-auto');until('return document.getElementById("tour-auto").getAttribute("aria-pressed")==="true"')
 coords=js('return [...document.querySelectorAll(".node-label")].map(e=>[e.style.transform,e.style.visibility])')
 time.sleep(1.3)
 assert coords==js('return [...document.querySelectorAll(".node-label")].map(e=>[e.style.transform,e.style.visibility])'), "tour automatically rotates camera"
 click('tour-exit')
 # True mobile viewport with responsive browser emulation via window resizing or CSS test frame.
 wd('/url',{'url':origin})
 wd('/window/rect',{'width':500,'height':844})
 until('return document.querySelector("#proof-stage canvas") && document.querySelector("#status").textContent==="Valid"')
 # Browser has minimum outer size 500: use iframe for exact 360px viewport.
 js('const f=document.createElement("iframe");f.src=location.href;f.style="position:fixed;inset:0;width:360px;height:780px;z-index:9999;border:0";f.id="qa-mobile";document.body.append(f);')
 until('const d=document.querySelector("#qa-mobile").contentDocument;return d?.querySelector("#proof-stage canvas") && d.querySelector("#status").textContent==="Valid" && d.querySelectorAll(".node-label").length>5')
 assert js('const f=document.querySelector("#qa-mobile"),d=f.contentDocument;return f.contentWindow.innerWidth===360 && d.documentElement.scrollWidth<=360 && d.querySelector("#proof-stage").clientHeight>100 && !d.querySelector("#proof-stage").hidden')
 snap('mobile.png')
 print('PASS desktop: default static 3D, no motion, 2D/3D switch, inspect line, real invalid formula and countermodel, tour manual and restoration. 360px mobile static 3D and no horizontal overflow.')
finally:
 if session:
  try:req(driver+'/session/'+session,method='DELETE')
  except Exception:pass
 for proc in (gecko,app):
  if proc.poll() is None:proc.terminate()
  try:proc.wait(timeout=5)
  except subprocess.TimeoutExpired:proc.kill()
