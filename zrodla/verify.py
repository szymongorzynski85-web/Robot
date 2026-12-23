# niezalezny odczyt: podpis, wyrownanie, DEX (rozbior instrukcji), manifest i zasoby
import struct,hashlib,zlib,zipfile
from cryptography.hazmat.primitives.serialization import load_der_public_key
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives import hashes
from cryptography import x509
U=struct.unpack_from;d=open('MR-V01.apk','rb').read();e=d.rfind(b'PK\5\6');cd=U('<I',d,e+16)[0];assert d[cd-16:cd]==b'APK Sig Block 42'
n=U('<Q',d,cd-24)[0];b0=cd-n-8;assert U('<Q',d,b0)[0]==n
ln,i=U('<QI',d,b0+8);assert i==0x7109871a;v=d[b0+20:b0+16+ln]
def take(b):l=U('<I',b)[0];assert len(b)>=4+l;return b[4:4+l],b[4+l:]
v,r=take(v);assert not r;sg,r=take(v);assert not r;sd,sg=take(sg);ss,sg=take(sg);pk,r=take(sg);assert not r
one,_=take(ss);assert U('<I',one)[0]==0x103;sig,_=take(one[4:]);load_der_public_key(pk).verify(sig,sd,padding.PKCS1v15(),hashes.SHA256())
dg,r=take(sd);ce,r=take(r);c1,_=take(ce);x=x509.load_der_x509_certificate(c1);from cryptography.hazmat.primitives import serialization as S
assert x.public_key().public_bytes(S.Encoding.DER,S.PublicFormat.SubjectPublicKeyInfo)==pk
D,_=take(dg);D,_=take(D[4:]);eo=bytearray(d[e:]);struct.pack_into('<I',eo,16,b0);h=[]
for p in(d[:b0],d[cd:e],bytes(eo)):
    for k in range(0,len(p),1<<20):q=p[k:k+(1<<20)];h.append(hashlib.sha256(b'\xa5'+struct.pack('<I',len(q))+q).digest())
assert hashlib.sha256(b'\x5a'+struct.pack('<I',len(h))+b''.join(h)).digest()==D;print('podpis v2 OK')
z=zipfile.ZipFile('MR-V01.apk');assert z.testzip() is None
for i in z.infolist():
    o=i.header_offset;nl,xl=U('<HH',d,o+26);st=o+30+nl+xl;print(i.filename,i.file_size,'stored@%d'%(st%4) if not i.compress_type else 'deflate','flags',i.flag_bits);assert i.compress_type or st%4==0
x=z.read('classes.dex');assert U('<I',x,8)[0]==zlib.adler32(x[12:]) and x[12:32]==hashlib.sha1(x[32:]).digest() and U('<I',x,32)[0]==len(x)
H=U('<20I',x,32);ns,os_,nt,ot,np_,op,nf,of,nm,om,nc,oc=H[6:18]
def ul(p):
    r=s=0
    while 1:
        b=x[p];p+=1;r|=(b&127)<<s;s+=7
        if b<128:return r,p
def st(i):p=U('<I',x,os_+4*i)[0];l,p=ul(p);return x[p:p+l].decode()
S_=[st(i) for i in range(ns)];assert S_==sorted(set(S_));T=[U('<I',x,ot+4*i)[0] for i in range(nt)];assert T==sorted(set(T));T=[S_[i] for i in T]
def tl(o):return[] if not o else [T[t] for t in U('<%dH'%U('<I',x,o)[0],x,o+4)]
PR=[U('<III',x,op+12*i) for i in range(np_)];MT=[U('<HHI',x,om+8*i) for i in range(nm)]
assert [(m[0],m[2],m[1]) for m in MT]==sorted({(m[0],m[2],m[1]) for m in MT})
ky=[(p[1],[T.index(t) for t in tl(p[2])]) for p in PR];assert ky==sorted(ky)
sg=lambda i:f"{T[MT[i][0]]}->{S_[MT[i][2]]}({''.join(tl(PR[MT[i][1]][2]))}){T[PR[MT[i][1]][1]]}"
SZ={0x0e:1,0x0c:1,0x0a:1,0x12:1,0x13:2,0x14:3,0x1a:2,0x22:2,0x38:2,0x54:2,0x5b:2,0x6e:3,0x6f:3,0x70:3}
FL=[U('<HHI',x,of+8*i) for i in range(nf)];FL=[f'{T[a]}.{S_[c]}:{T[b]}' for a,b,c in FL]
for ci in range(nc):
  c=U('<8I',x,oc+32*ci);print('class',T[c[0]],'ext',T[c[2]]);p=c[6];q=[]
  for _ in range(4):a,p=ul(p);q.append(a)
  for _ in range(q[0]+q[1]):a,p=ul(p);b,p=ul(p)
  for cnt in q[2:]:
      i=0
      for _ in range(cnt):
          a,p=ul(p);i+=a;acc,p=ul(p);co,p=ul(p);reg,ins,outs,tr,db,sz=U('<HHHHII',x,co);assert co%4==0;print(sg(i),hex(acc),'regs',reg,'ins',ins);k=0;starts=[];pcs=set();pm=PR[MT[i][1]]
          assert ins==1+len(tl(pm[2]));C=U('<%dH'%sz,x,co+16)
          while k<sz:
              w=C[k];o=w&255;pcs.add(k)
              if o in(0x6e,0x6f,0x70):
                  g=w>>12;rs=[C[k+2]>>4*j&15 for j in range(g)];m=sg(C[k+1]);need=1+len(tl(PR[MT[C[k+1]][1]][2]));assert g==need<=outs and max(rs)<reg,m;print('   ',{0x6e:'virtual',0x6f:'super',0x70:'direct'}[o],rs,m)
              elif o==0x1a:print('    const-string',w>>8,S_[C[k+1]])
              elif o==0x38:print('    if-eqz ->',k+C[k+1]);starts.append(('j',k+C[k+1]))
              elif o in(0x54,0x5b):print('    ',{0x54:'iget',0x5b:'iput'}[o],'v%d,v%d'%(w>>8&15,w>>12),FL[C[k+1]])
              elif o==0x22:print('    new v%d'%(w>>8),T[C[k+1]])
              else:print('    op',hex(o),w>>8)
              k+=SZ[o]
          assert all(j[1] in pcs for j in starts);assert k==sz and C[-1]==0x0e
# manifest
a=z.read('AndroidManifest.xml');assert U('<I',a,4)[0]==len(a);p=8;xs=[];ids=[]
while p<len(a):
    t,hs,l=U('<HHI',a,p)
    if t==1:
        k=U('<I',a,p+8)[0];s0=p+U('<I',a,p+20)[0]
        for j in range(k):o=s0+U('<I',a,p+28+4*j)[0];m=U('<H',a,o)[0];xs.append(a[o+2:o+2+2*m].decode('utf-16le'))
    elif t==0x180:ids=U('<%dI'%((l-8)//4),a,p+8)
    elif t==0x102:
        print('<'+xs[U('<I',a,p+20)[0]],end=' ');k=U('<H',a,p+28)[0]
        for j in range(k):N,nm_,raw,_,_,ty,val=U('<IIIHBBI',a,p+36+20*j);print(xs[nm_]+'='+(xs[val] if ty==3 else hex(val)),end=' ')
        print('>')
    p+=l
assert p==len(a)
r=z.read('resources.arsc');assert U('<I',r,4)[0]==len(r);p=12
while p<len(r):
    t,hs,l=U('<HHI',r,p);print('arsc',hex(t),l);e2=p+l
    if t==0x200:
        q=p+hs
        while q<e2:t2,h2,l2=U('<HHI',r,q);print('   ',hex(t2),l2);assert l2%4==0;q+=l2
        assert q==e2
    p+=l
assert p==len(r);print('WSZYSTKO OK')
