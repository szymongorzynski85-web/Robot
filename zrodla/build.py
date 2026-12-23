# Buduje MR-V01.apk bez Android SDK: python3 build.py (wymaga pakietu cryptography).
# key.pem i cert.der to klucz podpisu. Bez tego samego klucza telefon nie przyjmie aktualizacji.
import re,struct,hashlib,zlib,zipfile,io,os,datetime
from struct import pack as P
_v=re.search(r"APP=\{code:(\d+),name:'([^']+)'\}",open('www/game.js').read());CODE,NAME=int(_v[1]),_v[2]
PKG='com.mrv01.przebudzenie';ME='Lcom/mrv01/przebudzenie/Main;'
# ================= classes.dex =================
ACT='Landroid/app/Activity;';WV='Landroid/webkit/WebView;';WS='Landroid/webkit/WebSettings;';VW='Landroid/view/View;';WIN='Landroid/view/Window;';CTX='Landroid/content/Context;';BND='Landroid/os/Bundle;';STR='Ljava/lang/String;';CB='Landroid/webkit/ValueCallback;'
M=lambda c,n,r,*a:('m',c,n,r,a)
F=('f',ME,WV,'w')
CH='Lcom/mrv01/przebudzenie/Chrome;';WCC='Landroid/webkit/WebChromeClient;';FA=('f',CH,ACT,'a');OBJ='Ljava/lang/Object;'
def inv(op,ref,*regs):
    r=list(regs)+[0]*(5-len(regs));return [(len(regs)<<12)|(r[4]<<8)|op,ref,(r[3]<<12)|(r[2]<<8)|(r[1]<<4)|r[0]]
V,SU,D=0x6e,0x6f,0x70
mro=lambda r:[(r<<8)|0x0c]
c4=lambda r,v:[((v&15)<<12)|(r<<8)|0x12]
c16=lambda r,v:[(r<<8)|0x13,v]
c32=lambda r,v:[(r<<8)|0x14,v&0xffff,v>>16&0xffff]
cs=lambda r,s:[(r<<8)|0x1a,('s',s)]
iget=lambda a,b,f=F:[(b<<12)|(a<<8)|0x54,f];iput=lambda a,b,f=F:[(b<<12)|(a<<8)|0x5b,f]
RET=[0x0e]
def js(code,sup):  # v0,v1,v2=null; p0=v3
    return iget(0,3)+cs(1,code)+c4(2,0)+inv(V,M(WV,'evaluateJavascript','V',STR,CB),0,1,2)+sup+RET
methods=[ # (method, access, registers, ins, outs, code)
 (M(ME,'<init>','V'),0x10001,1,1,1,inv(D,M(ACT,'<init>','V'),0)+RET),
 (M(ME,'hide','V'),0x2,3,1,2,iget(0,2)+c16(1,0x1706)+inv(V,M(VW,'setSystemUiVisibility','V','I'),0,1)+RET),
 (M(ME,'onBackPressed','V'),0x1,4,1,3,js('window.onBack&&onBack()',[])),
 (M(ME,'onCreate','V',BND),0x4,5,2,2,
   inv(SU,M(ACT,'onCreate','V',BND),3,4)
   +inv(V,M(ACT,'getWindow',WIN),3)+mro(0)+c16(1,0x80)+inv(V,M(WIN,'addFlags','V','I'),0,1)
   +[(0<<8)|0x22,('t',WV)]+inv(D,M(WV,'<init>','V',CTX),0,3)+iput(0,3)
   +c32(1,0xff111a2c)+inv(V,M(WV,'setBackgroundColor','V','I'),0,1)
   +inv(V,M(WV,'getSettings',WS),0)+mro(1)+c4(2,1)
   +inv(V,M(WS,'setJavaScriptEnabled','V','Z'),1,2)+inv(V,M(WS,'setDomStorageEnabled','V','Z'),1,2)
   +c4(2,0)+inv(V,M(WS,'setMediaPlaybackRequiresUserGesture','V','Z'),1,2)
   +c16(2,100)+inv(V,M(WS,'setTextZoom','V','I'),1,2)
   +inv(V,M(ME if 0 else ACT,'setContentView','V',VW),3,0)
   +[(1<<8)|0x22,('t',CH)]+inv(D,M(CH,'<init>','V',ACT),1,3)+inv(V,M(WV,'setWebChromeClient','V',WCC),0,1)
   +cs(1,'file:///android_asset/index.html')+inv(V,M(WV,'loadUrl','V',STR),0,1)
   +inv(D,M(ME,'hide','V'),3)+RET),
 (M(ME,'onDestroy','V'),0x4,2,1,1,iget(0,1)+inv(V,M(WV,'destroy','V'),0)+inv(SU,M(ACT,'onDestroy','V'),1)+RET),
 (M(ME,'onPause','V'),0x4,4,1,3,js('window.onHide&&onHide()',inv(V,M(WV,'onPause','V'),0)+inv(SU,M(ACT,'onPause','V'),3))),
 (M(ME,'onResume','V'),0x4,4,1,3,inv(SU,M(ACT,'onResume','V'),3)+iget(0,3)+inv(V,M(WV,'onResume','V'),0)+cs(1,'window.onShow&&onShow()')+c4(2,0)+inv(V,M(WV,'evaluateJavascript','V',STR,CB),0,1,2)+RET),
 (M(ME,'onWindowFocusChanged','V','Z'),0x1,2,2,2,inv(SU,M(ACT,'onWindowFocusChanged','V','Z'),0,1)+[(1<<8)|0x38,5]+inv(D,M(ME,'hide','V'),0)+RET),
 # Chrome: gdy strona zmieni tytul na MRV01_EXIT, zamyka aplikacje
 (M(CH,'<init>','V',ACT),0x10001,2,2,1,inv(D,M(WCC,'<init>','V'),0)+iput(1,0,FA)+RET),
 (M(CH,'onReceivedTitle','V',WV,STR),0x1,4,3,2,cs(0,'MRV01_EXIT')+inv(V,M(STR,'equals','Z',OBJ),0,3)+[0x0a]+[(0<<8)|0x38,7]+iget(0,1,FA)+inv(V,M(ACT,'finishAndRemoveTask','V'),0)+RET),
]
CLS=[(ME,ACT,F),(CH,WCC,FA)]
def uleb(n):
    o=b''
    while 1:
        b=n&127;n>>=7;o+=bytes([b|(128 if n else 0)])
        if not n:return o
def dex():
    refs=[x for m in methods for x in m[5] if isinstance(x,tuple)]+[m[0] for m in methods]+[F,FA]
    ms={r for r in refs if r[0]=='m'};sh=lambda t:t if len(t)==1 else 'L';shorty=lambda m:sh(m[3])+''.join(map(sh,m[4]))
    fs=[c[2] for c in CLS];types={x for c in CLS for x in c[:2]}|{r[1] for r in refs if r[0]=='t'}|{x for f in fs for x in f[1:3]};strs={r[1] for r in refs if r[0]=='s'}|{f[3] for f in fs}
    for m in ms:types|={m[1],m[3],*m[4]};strs|={m[2],shorty(m)}
    strs|=types;S=sorted(strs);T=sorted(types);si=S.index;ti=T.index
    protos=sorted({(ti(m[3]),tuple(map(ti,m[4])),shorty(m)) for m in ms});pi=lambda m:protos.index((ti(m[3]),tuple(map(ti,m[4])),shorty(m)))
    MS=sorted(ms,key=lambda m:(ti(m[1]),si(m[2]),pi(m)));mi=MS.index;fs.sort(key=lambda f:(ti(f[1]),si(f[3]),ti(f[2])));fi=fs.index
    res=lambda x:x if isinstance(x,int) else {'s':lambda:si(x[1]),'t':lambda:ti(x[1]),'f':lambda:fi(x),'m':lambda:mi(x)}[x[0]]()
    off=0x70;o_s=off;off+=4*len(S);o_t=off;off+=4*len(T);o_p=off;off+=12*len(protos);o_f=off;off+=8*len(fs);o_m=off;off+=8*len(MS);o_c=off;off+=32*len(CLS);data0=off
    d=bytearray();pos=lambda:data0+len(d)
    def al():
        while pos()%4:d.append(0)
    codes={};c0=pos()
    for m,acc,reg,ins,outs,code in methods:
        al();codes[m]=pos();d.extend(P('<HHHHII',reg,ins,outs,0,0,len(code)));d.extend(b''.join(P('<H',res(x)) for x in code))
    al();tl={};tl0=pos()
    for a in sorted({p[1] for p in protos if p[1]}):
        al();tl[a]=pos();d.extend(P('<I',len(a))+b''.join(P('<H',x) for x in a))
    so=[];sd0=pos()
    for s in S:so.append(pos());d.extend(uleb(len(s))+s.encode()+b'\0')
    cds=[]
    for cn,_,cf in CLS:
        mine=[m for m in methods if m[0][1]==cn];cds.append(pos());dm=sorted((m for m in mine if m[1]&2 or m[1]&0x10000),key=lambda m:mi(m[0]));vm=sorted((m for m in mine if m not in dm),key=lambda m:mi(m[0]))
        d.extend(uleb(0)+uleb(1)+uleb(len(dm))+uleb(len(vm))+uleb(fi(cf))+uleb(2))
        for L in(dm,vm):
            q=0
            for m in L:i=mi(m[0]);d.extend(uleb(i-q)+uleb(m[1])+uleb(codes[m[0]]));q=i
    al();mp=pos()
    items=[(0,1,0),(1,len(S),o_s),(2,len(T),o_t),(3,len(protos),o_p),(4,len(fs),o_f),(5,len(MS),o_m),(6,len(CLS),o_c),(0x2001,len(methods),codes[methods[0][0]]),(0x1001,len(tl),tl0),(0x2002,len(S),sd0),(0x2000,len(CLS),cds[0]),(0x1000,1,mp)]
    d.extend(P('<I',len(items))+b''.join(P('<HHII',a,0,b,c) for a,b,c in items))
    ids=b''.join(P('<I',x) for x in so)+b''.join(P('<I',si(t)) for t in T)+b''.join(P('<III',si(p[2]),p[0],tl.get(p[1],0)) for p in protos)
    ids+=b''.join(P('<HHI',ti(f[1]),ti(f[2]),si(f[3])) for f in fs)+b''.join(P('<HHI',ti(m[1]),pi(m),si(m[2])) for m in MS)+b''.join(P('<IIIIIIII',ti(c[0]),1,ti(c[1]),0,0xffffffff,0,cd,0) for c,cd in zip(CLS,cds))
    size=data0+len(d);h=P('<IIIIII',size,0x70,0x12345678,0,0,mp)+P('<IIIIIIIIIIIIII',len(S),o_s,len(T),o_t,len(protos),o_p,len(fs),o_f,len(MS),o_m,len(CLS),o_c,len(d),data0)
    assert len(h)==0x70-32 and len(ids)==data0-0x70
    body=h+ids+bytes(d);sig=hashlib.sha1(body).digest();return b'dex\n035\0'+P('<I',zlib.adler32(sig+body))+sig+body
# ================= zasoby binarne =================
def pool(ss):
    b=b'';o=[]
    for s in ss:o.append(len(b));e=s.encode('utf-16le');b+=P('<H',len(e)//2)+e+b'\0\0'
    b+=b'\0'*(-len(b)%4);return P('<HHIIIIII',1,28,28+4*len(ss)+len(b),len(ss),0,0,28+4*len(ss),0)+b''.join(P('<I',x) for x in o)+b
NS='http://schemas.android.com/apk/res/android'
AT=dict(theme=0x01010000,label=0x01010001,icon=0x01010002,name=0x01010003,exported=0x01010010,screenOrientation=0x0101001e,configChanges=0x0101001f,drawable=0x01010199,minSdkVersion=0x0101020c,versionCode=0x0101021b,versionName=0x0101021c,targetSdkVersion=0x01010270,allowBackup=0x01010280,glEsVersion=0x01010281,required=0x0101028e,compileSdkVersion=0x01010572)
def axml(tree):
    used=sorted({k for k in _attrs(tree) if k in AT},key=AT.get);ss=list(used)
    def s(x):
        if x not in ss[len(used):]:ss.append(x)
        return ss.index(x,len(used))
    ns,pf=s(NS),s('android');out=[]
    def node(t):
        tag,at,ch=t;a=[]
        for k,(ty,v) in sorted(at.items(),key=lambda q:AT.get(q[0],1<<40)):
            raw=0xffffffff
            if ty==3:raw=v=s(v)
            a.append(P('<IIIHBBI',ns if k in AT else 0xffffffff,ss.index(k) if k in AT else s(k),raw,8,0,ty,v&0xffffffff))
        n=s(tag);out.append(P('<HHIIIIIHHHHHH',0x102,16,36+20*len(a),1,0xffffffff,0xffffffff,n,20,20,len(a),0,0,0)+b''.join(a))
        for c in ch:node(c)
        out.append(P('<HHIIIII',0x103,16,24,1,0xffffffff,0xffffffff,n))
    node(tree);nsb=lambda t:P('<HHIIIII',t,16,24,1,0xffffffff,pf,ns)
    b=pool(ss)+P('<HHI',0x180,8,8+4*len(used))+b''.join(P('<I',AT[k]) for k in used)+nsb(0x100)+b''.join(out)+nsb(0x101)
    return P('<HHI',3,8,8+len(b))+b
def _attrs(t):
    yield from t[1]
    for c in t[2]:yield from _attrs(c)
s_=lambda v:(3,v);i_=lambda v:(16,v);x_=lambda v:(17,v);b_=lambda v:(18,0xffffffff if v else 0);r_=lambda v:(1,v)
MAN=axml(('manifest',{'package':s_(PKG),'versionCode':i_(CODE),'versionName':s_(NAME),'compileSdkVersion':i_(34)},[
 ('uses-sdk',{'minSdkVersion':i_(24),'targetSdkVersion':i_(34)},[]),
 ('uses-feature',{'glEsVersion':x_(0x30000),'required':b_(True)},[]),
 ('uses-permission',{'name':s_('android.permission.INTERNET')},[]),
 ('application',{'label':s_('MR-V01'),'icon':r_(0x7f010000),'allowBackup':b_(True)},[
  ('activity',{'name':s_(PKG+'.Main'),'exported':b_(True),'theme':r_(0x0103000a),'screenOrientation':i_(6),'configChanges':x_(0x1ff0)},[
   ('intent-filter',{},[('action',{'name':s_('android.intent.action.MAIN')},[]),('category',{'name':s_('android.intent.category.LAUNCHER')},[])])])])]))
ADAPT=axml(('adaptive-icon',{},[('background',{'drawable':r_(0x7f020000)},[]),('foreground',{'drawable':r_(0x7f020001)},[])]))
def arsc():
    files=['res/icon.png','res/icon.xml','res/bg.png','res/fg.png'];keys=['icon','bg','fg']
    def cfg(d,sdk):
        c=bytearray(64);P_=struct.pack_into;P_('<I',c,0,64);P_('<H',c,14,d);P_('<H',c,24,sdk);return bytes(c)
    def typ(i,ents,d=0,sdk=0):
        n=len(ents);h=20+64;return P('<HHIBBHII',0x201,h,h+4*n+16*n,i,0,0,n,h+4*n)+cfg(d,sdk)+b''.join(P('<I',16*k) for k in range(n))+b''.join(P('<HHIHBBI',8,0,k,8,0,3,v) for k,v in ents)
    def spec(i,fl):return P('<HHIBBHI',0x202,16,16+4*len(fl),i,0,0,len(fl))+b''.join(P('<I',x) for x in fl)
    tp,kp=pool(['mipmap','drawable']),pool(keys)
    b=tp+kp+spec(1,[0x500])+typ(1,[(0,0)],640)+typ(1,[(0,1)],0xfffe,26)+spec(2,[0x100,0x100])+typ(2,[(1,2),(2,3)],640)
    pk=P('<HHII',0x200,288,288+len(b),0x7f)+PKG.encode('utf-16le').ljust(256,b'\0')+P('<IIIII',288,2,288+len(tp),len(keys),0)+b
    g=pool(files);return P('<HHII',2,12,12+len(g)+len(pk),1)+g+pk
# ================= zip =================
def build(out):
    f=open(out+'.tmp','wb');z=zipfile.ZipFile(f,'w')
    def put(n,d,store=False):
        i=zipfile.ZipInfo(n,(2026,12,23,6,0,0));i.compress_type=0 if store else 8;i.external_attr=0o644<<16;i.create_system=0
        if store:
            pad=-(f.tell()+30+len(n))%4;i.extra=P('<HH',0xd935,2+pad)+P('<H',4)+b'\0'*pad
            while (f.tell()+30+len(n)+len(i.extra))%4:pad=(pad+1);i.extra=P('<HH',0xd935,2+pad)+P('<H',4)+b'\0'*pad
        z.writestr(i,d)
    put('AndroidManifest.xml',MAN);put('resources.arsc',arsc(),True);put('classes.dex',dex());put('res/icon.xml',ADAPT)
    for n in('icon','bg','fg'):put(f'res/{n}.png',open(n+'.png','rb').read(),True)
    for n in('index.html','engine.js','game.js','hound.js','mech.js','assets.js'):
        if not os.path.exists('www/'+n):print('brak',n,'- w grze zostana dawni wartownicy');continue
        put('assets/'+n,open('www/'+n,'rb').read())
    z.close();f.close();d=open(out+'.tmp','rb').read();os.remove(out+'.tmp');open(out,'wb').write(sign(d))
# ================= podpis APK v2 =================
def key():
    from cryptography.hazmat.primitives.asymmetric import rsa
    from cryptography.hazmat.primitives import serialization as s,hashes
    from cryptography import x509
    from cryptography.x509.oid import NameOID
    if not os.path.exists('key.pem'):
        print('UWAGA: brak key.pem, tworze NOWY klucz. Takiego APK nie da sie zainstalowac jako aktualizacji.')
        k=rsa.generate_private_key(65537,2048);n=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'MR-V01')])
        c=x509.CertificateBuilder().subject_name(n).issuer_name(n).public_key(k.public_key()).serial_number(x509.random_serial_number()).not_valid_before(datetime.datetime(2025,1,1)).not_valid_after(datetime.datetime(2060,1,1)).sign(k,hashes.SHA256())
        open('key.pem','wb').write(k.private_bytes(s.Encoding.PEM,s.PrivateFormat.PKCS8,s.NoEncryption()));open('cert.der','wb').write(c.public_bytes(s.Encoding.DER))
    k=s.load_pem_private_key(open('key.pem','rb').read(),None);return k,open('cert.der','rb').read(),k.public_key().public_bytes(s.Encoding.DER,s.PublicFormat.SubjectPublicKeyInfo)
def v2digest(parts):
    c=[p[i:i+(1<<20)] for p in parts for i in range(0,len(p),1<<20)];return hashlib.sha256(b'\x5a'+P('<I',len(c))+b''.join(hashlib.sha256(b'\xa5'+P('<I',len(x))+x).digest() for x in c)).digest()
def sign(d):
    from cryptography.hazmat.primitives.asymmetric import padding
    from cryptography.hazmat.primitives import hashes
    e=d.rfind(b'PK\5\6');cdo=struct.unpack_from('<I',d,e+16)[0];lp=lambda b:P('<I',len(b))+b;k,cert,pub=key()
    dg=v2digest([d[:cdo],d[cdo:e],d[e:]]);sd=lp(lp(P('<I',0x103)+lp(dg)))+lp(lp(cert))+lp(b'')
    sg=k.sign(sd,padding.PKCS1v15(),hashes.SHA256());v2=lp(lp(lp(sd)+lp(lp(P('<I',0x103)+lp(sg)))+lp(pub)))
    pairs=P('<QI',len(v2)+4,0x7109871a)+v2;n=len(pairs)+24;blk=P('<Q',n)+pairs+P('<Q',n)+b'APK Sig Block 42'
    eo=bytearray(d[e:]);struct.pack_into('<I',eo,16,cdo+len(blk));return d[:cdo]+blk+d[cdo:e]+bytes(eo)
if __name__=='__main__':build('MR-V01.apk');print(os.path.getsize('MR-V01.apk'))
