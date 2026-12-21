package br.com.lealinfo.pdv.homologacao;

import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/** Native isolated QA login. A server-issued fictional bearer is verified
 * before attaching to FCM. No WebView, legacy authentication or tenant input.
 * Bearer is held only in memory; relogin is required after process death. */
final class NativeSession474 implements FeatureHttp474.VerifiedLogin {
    private final String token;
    private final FeatureClient474.Session verified;
    private final long expires;
    private volatile boolean closed;
    private NativeSession474(String token,JSONObject r)throws Exception{
        this.token=token;
        if(!"474".equals(r.getString("generation"))||!"apk".equals(r.getString("device"))||
           !"owner".equals(r.getString("role"))||!r.getBoolean("active"))throw new SecurityException();
        String company=r.getString("company"),activation=r.getString("activation");
        if(!company.startsWith("QA474_")||!activation.startsWith("QA474_"))throw new SecurityException();
        verified=new FeatureClient474.Session("474",company,activation,r.getString("user"),r.getString("plan"),"owner",true);
        expires=r.getLong("expires");
        if(!FeatureClient474.canRead(verified)||expires<=System.currentTimeMillis())throw new SecurityException();
    }
    static NativeSession474 login(String token)throws Exception{
        if(token==null||!token.matches("[A-Za-z0-9_-]{43,128}"))throw new SecurityException("Sessão fictícia 474 inválida");
        HttpsURLConnection c=(HttpsURLConnection)new URL("https://leal-pdv-474.lealinfopdvnovo.workers.dev/474/v1/features/apk/session").openConnection();
        c.setInstanceFollowRedirects(false);c.setConnectTimeout(10000);c.setReadTimeout(15000);c.setRequestMethod("POST");
        c.setRequestProperty("Authorization","Bearer "+token);c.setRequestProperty("Content-Type","application/json");c.setDoOutput(true);
        try{
            try(OutputStream out=c.getOutputStream()){out.write("{}".getBytes(StandardCharsets.UTF_8));}
            if(c.getResponseCode()!=200||c.getContentType()==null||!c.getContentType().startsWith("application/json"))throw new SecurityException("Sessão 474 recusada");
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            try(InputStream in=c.getInputStream()){byte[] buffer=new byte[1024];for(int n;(n=in.read(buffer))!=-1;){if(bytes.size()+n>8192)throw new IOException();bytes.write(buffer,0,n);}}
            return new NativeSession474(token,new JSONObject(new String(bytes.toByteArray(),StandardCharsets.UTF_8)));
        }finally{c.disconnect();}
    }
    public FeatureClient474.Session session(){return !closed&&expires>System.currentTimeMillis()?verified:null;}
    public String bearer(){return session()!=null?token:null;}
    void close(){closed=true;}
}
