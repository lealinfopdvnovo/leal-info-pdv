package br.com.lealinfo.pdv.homologacao;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.util.regex.Pattern;

/**
 * Candidate for APK 0.2.26 bridge: no network, no UI, no production key.
 * The caller must supply the identity from a server-authenticated session,
 * not from QR, local input, or an unverified Firebase account.
 */
final class Route474 {
    enum Environment { LEGACY, GENERATION_474 }
    private static final long MAX_TTL_MS = 300000L;
    private static final Pattern CLIENT = Pattern.compile("(?:[0-9]{3}|[1-9][0-9]{3,8})");
    private static final Pattern HEX = Pattern.compile("[a-f0-9]{64}");
    private static final Pattern TOKEN = Pattern.compile("[A-Za-z0-9_-]{43,128}");

    static final class Session {
        final String client, binding, token;
        Session(String client,String binding,String token) {
            if(client==null||!CLIENT.matcher(client).matches()||binding==null||!HEX.matcher(binding).matches()
                ||token==null||!TOKEN.matcher(token).matches())throw new IllegalArgumentException("invalid session");
            this.client=client;this.binding=binding;this.token=token;
        }
    }
    static final class Ticket {
        final String client,binding,sessionHash,generation;
        final long issued,expires;
        final byte[] signature;
        Ticket(String client,String binding,String sessionHash,String generation,long issued,long expires,byte[] signature) {
            this.client=client;this.binding=binding;this.sessionHash=sessionHash;this.generation=generation;
            this.issued=issued;this.expires=expires;this.signature=signature==null?null:signature.clone();
        }
    }
    private static boolean matches(Pattern p,String s){return s!=null&&p.matcher(s).matches();}
    static String tokenHash(String token)throws Exception{
        byte[] b=MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.US_ASCII));
        StringBuilder h=new StringBuilder(64);
        for(byte x:b){int n=x&255;h.append(Character.forDigit(n>>>4,16)).append(Character.forDigit(n&15,16));}
        return h.toString();
    }
    // ASCII encoding is unambiguous after strict validation; no free-form URL.
    static byte[] message(Ticket t) {
        if(t==null||!matches(CLIENT,t.client)||!matches(HEX,t.binding)||!matches(HEX,t.sessionHash)
           ||!"474".equals(t.generation)||t.issued<0||t.expires<=t.issued)
            throw new IllegalArgumentException("invalid ticket");
        return ("leal-apk-route-v1\0"+t.generation+"\n"+t.client+"\n"+t.binding+"\n"+
                t.sessionHash+"\n"+t.issued+"\n"+t.expires).getBytes(StandardCharsets.US_ASCII);
    }
    /**
     * Missing ticket can leave a non-migrated identity on existing legacy
     * endpoints. Once committed to 474, missing/invalid tickets never downgrade.
     * Any supplied invalid ticket fails closed; a QR cannot select the route.
     * The persisted migration marker is per authenticated client+binding,
     * set only after a proven 474 transition; it is not proof of authorization.
     */
    static Environment select(Session s,Ticket t,PublicKey trustedKey,boolean committed474,long now)
        throws Exception {
        if(s==null||now<0)throw new SecurityException("unauthenticated");
        if(t==null){
            if(committed474)throw new SecurityException("474 proof required");
            return Environment.LEGACY;
        }
        if(trustedKey==null||t.signature==null||t.signature.length<8||t.signature.length>128
           ||!s.client.equals(t.client)||Integer.parseInt(s.client)<15||!s.binding.equals(t.binding)
           ||!tokenHash(s.token).equals(t.sessionHash)||t.issued>now||t.expires<=now
           ||t.expires<=t.issued||t.expires-t.issued>MAX_TTL_MS)throw new SecurityException("invalid route");
        Signature verifier=Signature.getInstance("SHA256withECDSA");
        verifier.initVerify(trustedKey);verifier.update(message(t));
        if(!verifier.verify(t.signature))throw new SecurityException("invalid signature");
        return Environment.GENERATION_474;
    }
    private Route474(){}
}
