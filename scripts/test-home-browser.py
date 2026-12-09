import base64,json,time,subprocess,urllib.request,socket,tempfile,os
from pathlib import Path
base=Path(__file__).resolve().parent.parent
artifacts=tempfile.TemporaryDirectory(prefix='cats-home-browser-')
out=Path(os.environ.get('CATS_BROWSER_ARTIFACTS',artifacts.name))
out.mkdir(parents=True,exist_ok=True)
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
 session=req(driver+'/session',{'capabilities':{'alwaysMatch':{'browserName':'firefox','moz:firefoxOptions':{'args':['-headless'],'prefs':{'webgl.force-enabled':True,'gfx.webrender.software':True,'webgl.disabled':False,'layout.css.prefers-color-scheme.content-override':1,'ui.primaryPointerCapabilities':6,'ui.allPointerCapabilities':6,'ui.prefersReducedMotion':0}}}}})['value']['sessionId']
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
 assert js('return document.querySelector("#show-3d").getAttribute("aria-pressed")==="true"')
 assert js('return !document.querySelector("#tableau-tour").hidden && document.querySelector("#tour-auto").getAttribute("aria-pressed")==="true" && matchMedia("(pointer:fine)").matches'), 'desktop tour did not start'
 until('return ["Valid","Invalid"].includes(document.querySelector("#status").textContent) && [...document.querySelectorAll(".node-label")].some(e=>e.style.visibility==="visible")')
 coords=js('return [...document.querySelectorAll(".node-label")].map(e=>[e.style.transform,e.style.visibility])')
 time.sleep(1.3)
 assert coords!=js('return [...document.querySelectorAll(".node-label")].map(e=>[e.style.transform,e.style.visibility])'), 'camera does not orbit finished tableau'
 assert js('const s=getComputedStyle(document.querySelector("#proof-stage"));return s.getPropertyValue("--proof-open").trim()==="#db9409" && s.getPropertyValue("--proof-close").trim()==="#079775" && s.backgroundImage.includes("gradient")'), 'original light graph palette or backdrop missing'
 click('tour-auto')
 time.sleep(.5)
 coords=js('return [...document.querySelectorAll(".node-label")].map(e=>[e.style.transform,e.style.visibility])')
 time.sleep(.7)
 assert coords==js('return [...document.querySelectorAll(".node-label")].map(e=>[e.style.transform,e.style.visibility])'), 'camera moves when paused'
 snap('desktop.png')
 js('document.documentElement.dataset.theme="dark"');time.sleep(.4)
 assert js('const s=getComputedStyle(document.querySelector("#proof-stage"));return s.getPropertyValue("--proof-open").trim()==="#f2c77e" && s.getPropertyValue("--proof-close").trim()==="#93eed3" && s.backgroundImage.includes("gradient")')
 snap('desktop-dark.png')
 wd('/url',{'url':origin+'/?challenge=modal-cases'})
 until('return document.querySelector("#status").textContent==="Valid" && document.querySelector("#proof-stage canvas")')
 assert js('return document.querySelector("#tableau-tour").hidden')
 click('show-tableau');until('return !document.getElementById("tableau-scroll").hidden && document.querySelectorAll(".tableau-line").length>5')
 js('document.querySelector(".tableau-line").click()');until('return document.querySelector("#line-dialog").open')
 js('document.querySelector("#line-dialog").close()')
 click('show-3d');until('return !document.getElementById("proof-stage").hidden')
 js('const f=document.getElementById("formula");f.value="□p → p";f.dispatchEvent(new Event("input"));')
 click('play');until('return document.querySelector("#status").textContent==="Invalid"')
 click('model-details');until('return document.getElementById("model-dialog").open && document.querySelector(".countermodel-table")')
 js('document.querySelector("#model-dialog").close()')
 click('start-tour');until('return !document.getElementById("tableau-tour").hidden')
 assert js('return document.getElementById("tour-auto").getAttribute("aria-pressed")==="true"')
 a=js('return document.getElementById("tour-title").textContent');click('tour-next');assert a!=js('return document.getElementById("tour-title").textContent')
 click('tour-exit');until('return document.getElementById("tableau-tour").hidden && document.querySelector("#status").textContent==="Invalid"')
 # True mobile viewport with responsive browser emulation via window resizing or CSS test frame.
 wd('/window/rect',{'width':500,'height':844})
 wd('/url',{'url':origin})
 until('return document.querySelector("#proof-stage canvas") && document.querySelector("#status").textContent==="Valid"')
 # Browser has minimum outer size 500: use iframe for exact 360px viewport.
 js('const f=document.createElement("iframe");f.src=location.href;f.style="position:fixed;inset:0;width:360px;height:780px;z-index:9999;border:0";f.id="qa-mobile";document.body.append(f);')
 until('const d=document.querySelector("#qa-mobile").contentDocument;return d?.querySelector("#proof-stage canvas") && d.querySelector("#status").textContent==="Valid" && d.querySelectorAll(".node-label").length>5')
 assert js('const f=document.querySelector("#qa-mobile"),d=f.contentDocument;return f.contentWindow.innerWidth===360 && d.documentElement.scrollWidth<=360 && d.querySelector("#proof-stage").clientHeight>100 && !d.querySelector("#proof-stage").hidden && d.querySelector("#tableau-tour").hidden')
 snap('mobile.png')
 print('PASS: animated desktop 3D tour, original color, camera pause, 2D/3D, inspect line, countermodel, tour and restoration; 360px mobile default 3D without overflow.')
finally:
 if session:
  try:req(driver+'/session/'+session,method='DELETE')
  except Exception:pass
 for proc in (gecko,app):
  if proc.poll() is None:proc.terminate()
  try:proc.wait(timeout=5)
  except subprocess.TimeoutExpired:proc.kill()
