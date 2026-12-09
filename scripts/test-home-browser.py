import base64,json,time,subprocess,urllib.request,socket,tempfile,os,re,math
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
 def state(prefix='document'):
  return js('return [...'+prefix+'.querySelectorAll(".node-label")].map(e=>[e.style.transform,e.style.visibility])')
 def drag(x,y,dx,dy,kind='mouse',shift=False):
  actions=[{'type':'pointer','id':'pointer1','parameters':{'pointerType':kind},'actions':[{'type':'pointerMove','duration':0,'x':x,'y':y,'origin':'viewport'},{'type':'pointerDown','button':0},{'type':'pointerMove','duration':350,'x':x+dx,'y':y+dy,'origin':'viewport'},{'type':'pointerUp','button':0}]}]
  if shift:actions.append({'type':'key','id':'keys','actions':[{'type':'keyDown','value':'\ue008'},{'type':'pause','duration':350},{'type':'pause','duration':100},{'type':'keyUp','value':'\ue008'}]})
  wd('/actions',{'actions':actions});wd('/actions',method='DELETE');time.sleep(.5)
 def point(prefix='document'):
  return js('const r='+prefix+'.querySelector("#proof-stage").getBoundingClientRect();return [Math.round(r.left+r.width*.17),Math.round(r.top+r.height*.35)]')
 def label_point(prefix='document'):
  return js('const e=[...'+prefix+'.querySelectorAll(".node-label")].find(e=>e.style.visibility==="visible"),r=e.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]')
 def vectors():
  path=js('return document.querySelector(".tableau-orbit-edge").getAttribute("d")')
  return [(float(x2)-float(x),float(y2)-float(y)) for x,y,x2,y2 in re.findall(r'M(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+) (-?[\d.]+)',path)]
 def tap(x,y,kind='mouse'):
  actions=[{'type':'pointer','id':'pointer1','parameters':{'pointerType':kind},'actions':[{'type':'pointerMove','duration':0,'x':x,'y':y,'origin':'viewport'},{'type':'pointerDown','button':0},{'type':'pointerUp','button':0}]}]
  wd('/actions',{'actions':actions});wd('/actions',method='DELETE')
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
 x,y=point()
 before=state();drag(x,y,120,40)
 assert state()!=before and js('return document.querySelector("#tour-auto").getAttribute("aria-pressed")==="false"'), 'drag must rotate and pause autoplay'
 time.sleep(.5)
 coords=state();time.sleep(.7)
 assert coords==state(), 'camera moves when paused'
 click('tour-auto');time.sleep(.2);before=state();time.sleep(.8)
 assert before!=state(), 'explicit Auto did not resume the orbit'
 click('tour-auto')
 snap('desktop.png')
 js('document.documentElement.dataset.theme="dark"');time.sleep(.4)
 assert js('const s=getComputedStyle(document.querySelector("#proof-stage"));return s.getPropertyValue("--proof-open").trim()==="#f2c77e" && s.getPropertyValue("--proof-close").trim()==="#93eed3" && s.backgroundImage.includes("gradient")')
 snap('desktop-dark.png')
 wd('/url',{'url':origin+'/?challenge=modal-cases'})
 until('return document.querySelector("#status").textContent==="Valid" && document.querySelector("#proof-stage canvas")')
 assert js('return document.querySelector("#tableau-tour").hidden')
 time.sleep(.5)
 click('reset-view');time.sleep(.2)
 x,y=point();before=vectors();drag(x,y,120,45);after=vectors()
 assert len(before)==len(after) and any(math.dist(b,a)>2 for b,a in zip(before,after)), 'ordinary drag should rotate, not pan'
 x,y=label_point();before=state();drag(x,y,70,20)
 assert before!=state() and not js('return document.querySelector("#line-dialog").open'), 'drag over a proof label stalled or opened a dialog'
 # Tap a label without moving it; the original inspection interaction remains.
 tap(*label_point());until('return document.querySelector("#line-dialog").open')
 js('document.querySelector("#line-dialog").close()')
 click('reset-view');time.sleep(.2)
 x,y=point();before=vectors();labels=state();drag(x,y,35,18,shift=True);after=vectors()
 assert labels!=state() and len(before)==len(after) and all(math.dist(b,a)<.8 for b,a in zip(before,after)), 'Shift-drag should pan without rotating'
 click('pan-view');before=vectors();labels=state();drag(x,y,30,12);after=vectors()
 assert labels!=state() and len(before)==len(after) and all(math.dist(b,a)<.8 for b,a in zip(before,after)), 'Pan mode should pan'
 click('reset-view');time.sleep(.2);assert js('return document.querySelector("#pan-view").getAttribute("aria-pressed")==="false"')
 before=vectors();wd('/actions',{'actions':[{'type':'wheel','id':'scroll','actions':[{'type':'scroll','x':x,'y':y,'deltaX':0,'deltaY':-110,'duration':250,'origin':'viewport'}]}]});wd('/actions',method='DELETE');time.sleep(.4)
 after=vectors();assert any(math.hypot(*a)>math.hypot(*b)*1.15 for b,a in zip(before,after)), 'scroll should zoom'
 click('reset-view')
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
 mobile='document.querySelector("#qa-mobile").contentDocument'
 x,y=point(mobile);before=state(mobile);drag(x,y,90,35,'touch')
 assert before!=state(mobile), 'mobile touch drag should rotate'
 x,y=label_point(mobile);before=state(mobile);drag(x,y,65,-25,'touch')
 assert before!=state(mobile) and not js('return '+mobile+'.querySelector("#line-dialog").open'), 'mobile touch drag over label should rotate without opening a dialog'
 tap(*label_point(mobile),kind='touch');until('return '+mobile+'.querySelector("#line-dialog").open')
 js(mobile+'.querySelector("#line-dialog").close()')
 snap('mobile.png')
 print('PASS: animated desktop 3D tour, original color, camera pause, 2D/3D, inspect line, countermodel, tour and restoration; real pointer rotation, label tap, shift-pan, Pan mode, wheel zoom and 360px touch drag without overflow.')
finally:
 if session:
  try:req(driver+'/session/'+session,method='DELETE')
  except Exception:pass
 for proc in (gecko,app):
  if proc.poll() is None:proc.terminate()
  try:proc.wait(timeout=5)
  except subprocess.TimeoutExpired:proc.kill()
