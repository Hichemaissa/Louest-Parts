import base64, json, re, time, sys, pathlib, hashlib, tkinter as tk
from tkinter import ttk, filedialog, messagebox
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.asymmetric import ec, utils
from cryptography.hazmat.primitives import hashes, serialization

PRODUCT = "louest-parts-windows-local"
PUBLIC = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEID4lgx028OqVkTdRlJhJF1WsCUTyb+5Ksr6NY9jA8nOXosqxqnRxNHgn/X++6DlS5ZNF9+NZsCsz6IOaObxgPw=="
DAY = 86400000
def b64(s): return base64.b64decode(s, validate=True)
def b64url(s): return base64.urlsafe_b64encode(s).rstrip(b"=").decode()
def unlock(path, password, expected=PUBLIC):
    try:
        rawfile = pathlib.Path(path)
        if rawfile.stat().st_size > 65536: raise ValueError()
        data = json.loads(rawfile.read_text(encoding="utf-8-sig"))
        salt, iv, ciphertext = (b64(data[k]) for k in ("salt","iv","ciphertext"))
        if len(salt)<16 or len(iv)!=12: raise ValueError()
        aes = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 600000, 32)
        key = serialization.load_der_private_key(AESGCM(aes).decrypt(iv,ciphertext,None), password=None)
    except Exception:
        raise ValueError("Fichier de clé ou mot de passe incorrect.")
    if not isinstance(key, ec.EllipticCurvePrivateKey) or key.curve.name!="secp256r1":
        raise ValueError("Clé incompatible.")
    pub=key.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    if pub!=b64(expected): raise ValueError("Cette clé ne correspond pas à Louest Parts.")
    return key
def issue(key, device, kind, duration=None, now=None):
    device=device.strip().upper()
    if not re.fullmatch(r"LPD-(?:[0-9A-F]{4}-){5}[0-9A-F]{4}",device): raise ValueError("Code appareil LPD invalide.")
    issued=int(time.time()*1000) if now is None else now
    p=dict(v=1,product=PRODUCT,device=device,type=kind,issuedAt=issued)
    if kind=="timed":
        if not isinstance(duration,int) or not 60000<=duration<=10*365*DAY or duration%60000: raise ValueError("Durée : 1 minute à 10 ans.")
        p.update(durationMs=duration,redeemBefore=issued+(600000 if duration<=7200000 else DAY))
    elif kind in ("permanent","evaluation","annual"):
        p["expiresAt"]=None if kind=="permanent" else issued+(30 if kind=="evaluation" else 365)*DAY
    else: raise ValueError("Type de licence invalide.")
    raw=json.dumps(p,separators=(",",":")).encode()
    r,s=utils.decode_dss_signature(key.sign(raw,ec.ECDSA(hashes.SHA256())))
    return "LP1."+b64url(raw)+"."+b64url(r.to_bytes(32,"big")+s.to_bytes(32,"big"))
def selftest():
    import tempfile, os
    key=ec.generate_private_key(ec.SECP256R1())
    pub=base64.b64encode(key.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)).decode()
    salt,iv=os.urandom(16),os.urandom(12)
    aes=hashlib.pbkdf2_hmac("sha256",b"test",salt,600000,32)
    raw=key.private_bytes(serialization.Encoding.DER,serialization.PrivateFormat.PKCS8,serialization.NoEncryption())
    with tempfile.TemporaryDirectory() as d:
        f=pathlib.Path(d)/"key.json"
        f.write_text(json.dumps({k:base64.b64encode(v).decode() for k,v in dict(salt=salt,iv=iv,ciphertext=AESGCM(aes).encrypt(iv,raw,None)).items()}))
        loaded=unlock(f,"test",pub)
        for kind,dur in (("permanent",None),("timed",600000),("annual",None),("evaluation",None)):
            token=issue(loaded,"LPD-1234-5678-90AB-CDEF-1234-5678",kind,dur,1800000000000)
            _,data,sig=token.split(".")
            decode=lambda s:base64.urlsafe_b64decode(s+"="*((-len(s))%4))
            data,sig=decode(data),decode(sig)
            assert len(sig)==64
            key.public_key().verify(utils.encode_dss_signature(int.from_bytes(sig[:32],"big"),int.from_bytes(sig[32:],"big")),data,ec.ECDSA(hashes.SHA256()))
            p=json.loads(data);assert p["type"]==kind and p["product"]==PRODUCT
            if kind=="permanent":assert p["expiresAt"] is None
            if kind=="timed":assert p["redeemBefore"]==1800000600000
        for password,expected in (("bad",pub),("test",PUBLIC)):
            try:unlock(f,password,expected)
            except ValueError:pass
            else:raise AssertionError("Unexpected key accepted")
    print("Activation tests passed")
def app():
    root=tk.Tk();root.title("Louest Activation • Louest Tech");root.geometry("880x720");root.minsize(740,650)
    root.configure(bg="#101c30")
    style=ttk.Style(root);style.theme_use("clam")
    style.configure("TFrame",background="#101c30")
    style.configure("TLabel",background="#101c30",foreground="#e6edf8",font=("Segoe UI",11))
    style.configure("TButton",font=("Segoe UI",11),padding=8)
    style.configure("Primary.TButton",background="#2563eb",foreground="white",padding=11,font=("Segoe UI",12,"bold"))
    style.map("Primary.TButton",background=[("active","#3780fa")])
    frame=ttk.Frame(root,padding=26);frame.pack(fill="both",expand=True);frame.columnconfigure(0,weight=1)
    tk.Label(frame,text="LOUEST ACTIVATION",bg="#101c30",fg="white",font=("Segoe UI",25,"bold")).grid(row=0,column=0,sticky="w")
    ttk.Label(frame,text="Louest Parts  |  Windows & Android  |  Gestion privée des licences").grid(row=1,column=0,sticky="w",pady=(0,18))
    path=tk.StringVar();pwd=tk.StringVar();dev=tk.StringVar();kind=tk.StringVar(value="Permanente — sans expiration");n=tk.StringVar(value="15");unit=tk.StringVar(value="Jours")
    types={"Permanente — sans expiration":"permanent","Personnalisée":"timed","Annuelle — 365 jours":"annual","Évaluation — 30 jours":"evaluation"}
    units={"Minutes":60000,"Heures":3600000,"Jours":DAY,"Années":365*DAY}
    ttk.Label(frame,text="1. Fichier de clé chiffrée (Louest-Activation-Key.json)").grid(row=2,column=0,sticky="w")
    keyrow=ttk.Frame(frame);keyrow.grid(row=3,column=0,sticky="ew",pady=(3,12));keyrow.columnconfigure(0,weight=1)
    ttk.Entry(keyrow,textvariable=path).grid(row=0,column=0,sticky="ew")
    def choose():
        x=filedialog.askopenfilename(filetypes=[("Clé JSON","*.json"),("Tous les fichiers","*.*")])
        if x:path.set(x)
    ttk.Button(keyrow,text="Parcourir",command=choose).grid(row=0,column=1,padx=(8,0))
    ttk.Label(frame,text="2. Mot de passe du générateur").grid(row=4,column=0,sticky="w")
    ttk.Entry(frame,textvariable=pwd,show="•").grid(row=5,column=0,sticky="ew",pady=(3,12))
    ttk.Label(frame,text="3. Code de l'appareil client (LPD-...)").grid(row=6,column=0,sticky="w")
    ttk.Entry(frame,textvariable=dev,font=("Consolas",12)).grid(row=7,column=0,sticky="ew",pady=(3,12))
    ttk.Label(frame,text="4. Type de licence").grid(row=8,column=0,sticky="w")
    combo=ttk.Combobox(frame,textvariable=kind,values=list(types),state="readonly");combo.grid(row=9,column=0,sticky="ew",pady=(3,8))
    dur=ttk.Frame(frame);dur.grid(row=10,column=0,sticky="w",pady=(0,8))
    ttk.Label(dur,text="Durée :").pack(side="left");ttk.Entry(dur,textvariable=n,width=10).pack(side="left",padx=8)
    ttk.Combobox(dur,textvariable=unit,values=list(units),state="readonly",width=12).pack(side="left")
    def switch(_=None):
        if types[kind.get()]=="timed":dur.grid()
        else:dur.grid_remove()
    combo.bind("<<ComboboxSelected>>",switch);switch()
    output=tk.Text(frame,height=5,wrap="char",font=("Consolas",10),bg="#f0f5ff",fg="#10233a",relief="flat",padx=10,pady=10)
    status=tk.StringVar(value="La clé reste sur cet ordinateur. Ne transmettez que le code LP1.")
    def generate():
        output.delete("1.0","end")
        try:
            if not path.get() or not pwd.get():raise ValueError("Sélectionnez la clé et entrez le mot de passe.")
            t=types[kind.get()]
            duration=int(n.get())*units[unit.get()] if t=="timed" else None
            k=unlock(path.get(),pwd.get())
            token=issue(k,dev.get(),t,duration)
            output.insert("1.0",token);pwd.set("");status.set("Licence créée. Copiez uniquement le code LP1.")
        except Exception as e:status.set(str(e));messagebox.showerror("Activation",str(e),parent=root)
    ttk.Button(frame,text="Générer le code d’activation",style="Primary.TButton",command=generate).grid(row=11,column=0,sticky="ew",pady=(3,10))
    output.grid(row=12,column=0,sticky="nsew");frame.rowconfigure(12,weight=1)
    def copy():
        token=output.get("1.0","end").strip()
        if not token.startswith("LP1."):status.set("Générez une licence d'abord.");return
        root.clipboard_clear();root.clipboard_append(token);status.set("Code copié.")
    ttk.Button(frame,text="Copier le code",command=copy).grid(row=13,column=0,sticky="e",pady=8)
    ttk.Label(frame,textvariable=status,wraplength=680).grid(row=14,column=0,sticky="w")
    root.mainloop()
if __name__=="__main__":
    if "--self-test" in sys.argv:selftest()
    else:app()
