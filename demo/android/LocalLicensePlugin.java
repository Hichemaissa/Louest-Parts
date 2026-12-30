package com.louest.parts.demo;
import android.content.Context;
import android.provider.Settings;
import android.os.SystemClock;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import android.util.Base64;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.JSObject;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.X509EncodedKeySpec;
import java.math.BigInteger;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name="LocalLicense")
public class LocalLicensePlugin extends Plugin {
 static final long MIN=60000L, YEAR=365L*86400000L, MONTH=30L*86400000L, MAX=10L*YEAR, DEMO=15L*86400000L;
 static final String PRODUCT="louest-parts-windows-local", PUB="MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEID4lgx028OqVkTdRlJhJF1WsCUTyb+5Ksr6NY9jA8nOXosqxqnRxNHgn/X++6DlS5ZNF9+NZsCsz6IOaObxgPw==", ALIAS="louest-parts-demo-aes-v1";
 private JSONObject record;private boolean loaded=false,fault=false;private String device="—";private long bootWall,bootMono,lastPersist;
 private File marker1,marker2,stock;
 private static String hex(byte[] bytes){StringBuilder b=new StringBuilder();for(byte x:bytes)b.append(String.format(Locale.ROOT,"%02X",x&255));return b.toString();}
 private static String hash(String text)throws Exception{return hex(MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8))).toLowerCase(Locale.ROOT);}
 private String deviceCode()throws Exception{String androidId=Settings.Secure.getString(getContext().getContentResolver(),Settings.Secure.ANDROID_ID);if(androidId==null||androidId.isEmpty())throw new Exception("Identifiant appareil indisponible.");String h=hash("louest-parts-android-local:"+androidId).substring(0,24).toUpperCase(Locale.ROOT);return "LPD-"+h.substring(0,4)+"-"+h.substring(4,8)+"-"+h.substring(8,12)+"-"+h.substring(12,16)+"-"+h.substring(16,20)+"-"+h.substring(20,24);}
 private SecretKey key()throws Exception{
  KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
  if(!ks.containsAlias(ALIAS)){KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");gen.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());gen.generateKey();}
  return (SecretKey)ks.getKey(ALIAS,null);
 }
 private JSONObject readEnc(File file)throws Exception{
  if(!file.exists())return null;byte[] data=new AtomicFile(file).readFully();if(data.length<29||data.length>50*1024*1024)throw new Exception("Stockage illisible.");
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Arrays.copyOfRange(data,0,12)));
  return new JSONObject(new String(c.doFinal(Arrays.copyOfRange(data,12,data.length)),StandardCharsets.UTF_8));
 }
 private void writeEnc(File file,JSONObject value)throws Exception{
  byte[] raw=value.toString().getBytes(StandardCharsets.UTF_8);if(raw.length>48*1024*1024)throw new Exception("Stockage plein.");
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());byte[] iv=c.getIV(),encrypted=c.doFinal(raw);if(iv.length!=12)throw new Exception("Chiffrement indisponible.");
  AtomicFile a=new AtomicFile(file);FileOutputStream out=null;try{out=a.startWrite();out.write(iv);out.write(encrypted);a.finishWrite(out);}catch(Exception e){if(out!=null)a.failWrite(out);throw e;}
 }
 private JSONObject fresh(long wall)throws Exception{return new JSONObject().put("v",1).put("device",device).put("id",UUID.randomUUID().toString()).put("started",wall).put("deadline",wall+DEMO).put("last",wall).put("wall",wall).put("locked",false).put("paid",JSONObject.NULL).put("history",new JSONObject());}
 private boolean valid(JSONObject r){return r!=null&&r.optInt("v")==1&&device.equals(r.optString("device"))&&!r.optString("id").isEmpty()&&r.optLong("last")>0&&r.optLong("wall")>0&&r.optJSONObject("history")!=null&&r.optLong("started")>0&&r.optLong("deadline")==r.optLong("started")+DEMO;}
 private void persist(){try{writeEnc(marker1,record);writeEnc(marker2,record);lastPersist=SystemClock.elapsedRealtime();fault=false;}catch(Exception e){fault=true;}}
 private synchronized void ensureLoaded(){
  if(loaded)return;loaded=true;bootWall=System.currentTimeMillis();bootMono=SystemClock.elapsedRealtime();
  try{
   device=deviceCode();Context ctx=getContext();marker1=new File(ctx.getNoBackupFilesDir(),"licence-a.enc");marker2=new File(ctx.getFilesDir(),"licence-b.enc");stock=new File(ctx.getNoBackupFilesDir(),"stock-local.enc");
   JSONObject a=readEnc(marker1),b=readEnc(marker2);
   if(a==null&&b==null)record=fresh(bootWall);
   else{if((a!=null&&!valid(a))||(b!=null&&!valid(b))||(a!=null&&b!=null&&!a.getString("id").equals(b.getString("id"))))throw new Exception("Licence locale en conflit.");
    record=a==null?b:b==null?a:(a.getLong("last")>=b.getLong("last")?a:b);
    JSONObject history=new JSONObject();for(JSONObject r:new JSONObject[]{a,b})if(r!=null){JSONObject h=r.getJSONObject("history");Iterator<String> it=h.keys();while(it.hasNext()){String id=it.next();long end=h.getLong(id);history.put(id,history.has(id)?Math.min(history.getLong(id),end):end);}}
    record.put("history",history);if((a!=null&&a.optBoolean("locked"))||(b!=null&&b.optBoolean("locked"))||bootWall+3000<record.getLong("wall"))record.put("locked",true);
   }
   persist();
  }catch(Exception e){fault=true;}
 }
 private static byte[] der(byte[] signature)throws Exception{
  if(signature.length!=64)throw new Exception("Signature invalide.");
  byte[] r=new BigInteger(1,Arrays.copyOfRange(signature,0,32)).toByteArray(),s=new BigInteger(1,Arrays.copyOfRange(signature,32,64)).toByteArray();ByteArrayOutputStream o=new ByteArrayOutputStream();o.write(0x30);o.write(4+r.length+s.length);o.write(2);o.write(r.length);o.write(r);o.write(2);o.write(s.length);o.write(s);return o.toByteArray();
 }
 private JSONObject verify(String token,long now)throws Exception{
  if(token==null||token.length()>4096)throw new Exception("Code invalide.");String[] x=token.trim().split("\\.");
  if(x.length!=3||!"LP1".equals(x[0])||!x[1].matches("[A-Za-z0-9_-]+")||!x[2].matches("[A-Za-z0-9_-]+"))throw new Exception("Format invalide.");
  byte[] data=Base64.decode(x[1],Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING),signature=Base64.decode(x[2],Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING);
  PublicKey key=KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(Base64.decode(PUB,Base64.DEFAULT)));Signature sig=Signature.getInstance("SHA256withECDSA");sig.initVerify(key);sig.update(data);if(!sig.verify(der(signature)))throw new Exception("Signature de licence invalide.");
  JSONObject p=new JSONObject(new String(data,StandardCharsets.UTF_8));String type=p.getString("type");long issued=p.getLong("issuedAt");
  if(p.getInt("v")!=1||!PRODUCT.equals(p.getString("product"))||!device.equals(p.getString("device"))||issued<=0||issued>now+120000)throw new Exception("Licence non valable pour ce téléphone ou horloge incorrecte.");
  if("timed".equals(type)){long duration=p.getLong("durationMs"),redeem=p.getLong("redeemBefore");if(duration<MIN||duration>MAX||duration%MIN!=0||redeem!=issued+(duration<=7200000L?600000L:86400000L)||now>=redeem+duration)throw new Exception("Licence temporaire expirée.");}
  else if("evaluation".equals(type)||"annual".equals(type)){long exp=p.getLong("expiresAt");if(exp!=issued+("annual".equals(type)?YEAR:MONTH)||now>=exp)throw new Exception("Licence expirée.");}
  else if(!"permanent".equals(type)||!p.isNull("expiresAt"))throw new Exception("Type de licence invalide.");
  return p;
 }
 private long effective(){return Math.max(System.currentTimeMillis(),Math.max(bootWall+Math.max(0,SystemClock.elapsedRealtime()-bootMono),record==null?0:record.optLong("last")));}
 private JSONObject grant(long now){
  try{if(record==null||record.isNull("paid"))return null;String token=record.getString("paid");JSONObject p=verify(token,now);if("timed".equals(p.getString("type"))){JSONObject h=record.getJSONObject("history");String id=hash(token);long end=h.getLong(id);if(end<=now||end>p.getLong("redeemBefore")+p.getLong("durationMs"))return null;p.put("expiresAt",end);}return p;}catch(Exception e){return null;}
 }
 private synchronized JSObject state(boolean force)throws Exception{
  ensureLoaded();JSObject out=new JSObject();out.put("device",device);
  if(record==null||fault){out.put("active",false);out.put("kind","locked");out.put("remaining",0);out.put("reason","Licence locale indisponible. Activez une licence.");return out;}
  long wall=System.currentTimeMillis(),t=effective();boolean before=record.optBoolean("locked");
  if(wall+3000<record.getLong("wall"))record.put("locked",true);record.put("last",t);record.put("wall",Math.max(wall,record.getLong("wall")));
  JSONObject g=grant(t);boolean demo=g==null&&record.isNull("paid")&&!record.optBoolean("locked")&&t<record.getLong("deadline");String kind=g==null?(demo?"demo":"locked"):g.getString("type");long remaining=g==null?Math.max(0,record.getLong("deadline")-t):g.isNull("expiresAt")?-1:Math.max(0,g.getLong("expiresAt")-t);
  boolean active=(g!=null||demo)&&("permanent".equals(kind)||!record.optBoolean("locked"))&&(remaining==-1||remaining>0);
  if(force||(!before&&record.optBoolean("locked"))||SystemClock.elapsedRealtime()-lastPersist>=5000)persist();
  out.put("active",active&&!fault);out.put("kind",fault?"locked":kind);out.put("remaining",remaining==-1?JSONObject.NULL:remaining);out.put("reason",active&&!fault?"":"Activation requise ou licence expirée. Vos données sont conservées.");return out;
 }
 private synchronized JSObject activateToken(String token)throws Exception{
  ensureLoaded();long wall=System.currentTimeMillis(),t=effective();JSONObject g=verify(token,t);String kind=g.getString("type");
  if(!"permanent".equals(kind)&&record!=null&&wall+3000<record.optLong("wall"))throw new Exception("Corrigez l’heure de votre téléphone.");if(record==null)record=fresh(wall);
  if("timed".equals(kind)){JSONObject h=record.getJSONObject("history");String id=hash(token.trim());if(h.has(id)){if(t>=h.getLong(id))throw new Exception("Ce code a déjà expiré.");}else{long redeem=g.getLong("redeemBefore");if(t>redeem)throw new Exception("Délai de première activation dépassé.");if(h.length()>=10000)throw new Exception("Limite de licences.");h.put(id,Math.min(t+g.getLong("durationMs"),redeem+g.getLong("durationMs")));}}
  record.put("paid",token.trim());record.put("locked",false);record.put("last",t);record.put("wall",Math.max(wall,record.optLong("wall")));persist();if(fault)throw new Exception("Enregistrement impossible.");return state(true);
 }
 private void writable()throws Exception{if(!state(true).optBoolean("active"))throw new Exception("Activation requise ou licence expirée.");}
 private JSONObject data()throws Exception{ensureLoaded();if(stock==null)throw new Exception("Stockage indisponible.");JSONObject d=readEnc(stock);if(d==null)d=new JSONObject().put("parts",new JSONArray()).put("sales",new JSONArray()).put("quotes",new JSONArray());if(d.optJSONArray("parts")==null||d.optJSONArray("sales")==null||d.optJSONArray("quotes")==null)throw new Exception("Stockage invalide.");return d;}
 @PluginMethod public synchronized void status(PluginCall call){try{call.resolve(state(false));}catch(Exception e){call.reject(e.getMessage());}}
 @PluginMethod public synchronized void activate(PluginCall call){try{call.resolve(activateToken(call.getString("token")));}catch(Exception e){call.reject(e.getMessage());}}
 @PluginMethod public synchronized void read(PluginCall call){try{call.resolve(new JSObject(data().toString()));}catch(Exception e){call.reject(e.getMessage());}}
 @PluginMethod public synchronized void commit(PluginCall call){try{
  writable();JSONObject d=data(),args=call.getData();JSONArray expected=args.optJSONArray("expected"),parts=args.optJSONArray("parts"),sales=d.getJSONArray("sales");if(expected==null||parts==null||!expected.toString().equals(d.getJSONArray("parts").toString()))throw new Exception("stale");
  Object sale=args.opt("sale");if(sale instanceof JSONArray){LinkedHashMap<String,JSONObject> map=new LinkedHashMap<>();for(int i=0;i<sales.length();i++){JSONObject x=sales.getJSONObject(i);map.put(x.getString("id"),x);}JSONArray incoming=(JSONArray)sale;for(int i=0;i<incoming.length();i++){JSONObject x=incoming.getJSONObject(i),previous=map.get(x.getString("id"));if(previous!=null&&!previous.toString().equals(x.toString()))throw new Exception("Conflit de vente.");map.put(x.getString("id"),x);}ArrayList<JSONObject> list=new ArrayList<>(map.values());list.sort((a,b)->Long.compare(b.optLong("time"),a.optLong("time")));sales=new JSONArray(list);}
  else if(sale instanceof JSONObject){JSONArray next=new JSONArray().put(sale);for(int i=0;i<sales.length();i++)next.put(sales.get(i));sales=next;}
  d.put("parts",parts).put("sales",sales);writeEnc(stock,d);call.resolve(new JSObject(d.toString()));
 }catch(Exception e){call.reject(e.getMessage());}}
 @PluginMethod public synchronized void quotesWrite(PluginCall call){try{writable();JSONArray quotes=call.getData().optJSONArray("quotes");if(quotes==null)throw new Exception("Devis invalides.");JSONObject d=data();d.put("quotes",quotes);writeEnc(stock,d);call.resolve();}catch(Exception e){call.reject(e.getMessage());}}
}
