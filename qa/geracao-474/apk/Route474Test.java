package br.com.lealinfo.pdv.homologacao;
import java.security.*;
import java.security.spec.ECGenParameterSpec;
import java.util.Arrays;

public class Route474Test {
    static int passed;
    static final long now=1700000000000L;
    static final String h=repeat("a",64), other=repeat("b",64), token=repeat("c",64);
    static String repeat(String s,int n){StringBuilder b=new StringBuilder();for(int i=0;i<n;i++)b.append(s);return b.toString();}
    static Route474.Session session(String c,String b,String t){return new Route474.Session(c,b,t);}
    static Route474.Ticket sign(KeyPair k,String c,String b,String t,long issued,long expires)throws Exception{
        Route474.Ticket v=new Route474.Ticket(c,b,Route474.tokenHash(t),"474",issued,expires,null);
        Signature sig=Signature.getInstance("SHA256withECDSA");sig.initSign(k.getPrivate());sig.update(Route474.message(v));
        return new Route474.Ticket(c,b,v.sessionHash,v.generation,issued,expires,sig.sign());
    }
    interface Trial { void run()throws Exception; }
    static void check(String name,Trial test)throws Exception{test.run();passed++;System.out.println("PASS "+name);}
    static void yes(boolean b){if(!b)throw new AssertionError();}
    static void deny(Trial test)throws Exception{try{test.run();}catch(SecurityException|IllegalArgumentException|GeneralSecurityException e){return;}throw new AssertionError("unexpected allow");}
    public static void main(String[] args)throws Exception{
        KeyPairGenerator g=KeyPairGenerator.getInstance("EC");g.initialize(new ECGenParameterSpec("secp256r1"));KeyPair k=g.generateKeyPair(),wrong=g.generateKeyPair();
        Route474.Session s=session("015",h,token);
        Route474.Ticket good=sign(k,"015",h,token,now-1000,now+60000);
        check("015 legacy before migration",()->yes(Route474.select(s,null,k.getPublic(),false,now)==Route474.Environment.LEGACY));
        check("valid signed transition 015",()->yes(Route474.select(s,good,k.getPublic(),false,now)==Route474.Environment.GENERATION_474));
        check("valid committed transition",()->yes(Route474.select(s,good,k.getPublic(),true,now)==Route474.Environment.GENERATION_474));
        check("no fallback after committed migration",()->deny(()->Route474.select(s,null,k.getPublic(),true,now)));
        check("no fallback on invalid signature even before migration",()->deny(()->Route474.select(s,good,wrong.getPublic(),false,now)));
        check("wrong customer 016",()->deny(()->Route474.select(session("016",h,token),good,k.getPublic(),false,now)));
        check("wrong customer 017",()->deny(()->Route474.select(session("017",h,token),good,k.getPublic(),false,now)));
        check("wrong license binding",()->deny(()->Route474.select(session("015",other,token),good,k.getPublic(),false,now)));
        check("replay with another login token",()->deny(()->Route474.select(session("015",h,other),good,k.getPublic(),false,now)));
        check("expired",()->deny(()->Route474.select(s,sign(k,"015",h,token,now-1000,now),k.getPublic(),false,now)));
        check("future issued",()->deny(()->Route474.select(s,sign(k,"015",h,token,now+1,now+60000),k.getPublic(),false,now)));
        check("too long expiry",()->deny(()->Route474.select(s,sign(k,"015",h,token,now,now+300001),k.getPublic(),false,now)));
        check("older client remains legacy",()->yes(Route474.select(session("014",h,token),null,k.getPublic(),false,now)==Route474.Environment.LEGACY));
        check("older client denied 474 even if signed",()->deny(()->Route474.select(session("014",h,token),sign(k,"014",h,token,now,now+1000),k.getPublic(),false,now)));
        check("synthetic 016 and 017 with own ticket",()->{for(String c:Arrays.asList("016","017"))yes(Route474.select(session(c,h,token),sign(k,c,h,token,now,now+1000),k.getPublic(),false,now)==Route474.Environment.GENERATION_474);});
        check("altered signed expiry",()->deny(()->Route474.select(s,new Route474.Ticket(good.client,good.binding,good.sessionHash,"474",good.issued,good.expires+10,good.signature),k.getPublic(),false,now)));
        check("wrong generation",()->deny(()->Route474.select(s,new Route474.Ticket(good.client,good.binding,good.sessionHash,"37",good.issued,good.expires,good.signature),k.getPublic(),false,now)));
        check("no unauthenticated selection",()->deny(()->Route474.select(null,good,k.getPublic(),false,now)));
        check("invalid code path input",()->deny(()->session("015/../016",h,token)));
        if(args.length==1)check("Node issuer -> Java verifier interoperability",()->{
            java.util.Properties f=new java.util.Properties();
            try(java.io.InputStream in=new java.io.FileInputStream(args[0])){f.load(in);}
            java.util.Base64.Decoder decoder=java.util.Base64.getDecoder();
            PublicKey pub=KeyFactory.getInstance("EC").generatePublic(new java.security.spec.X509EncodedKeySpec(decoder.decode(f.getProperty("publicKey"))));
            Route474.Ticket t=new Route474.Ticket(f.getProperty("client"),f.getProperty("binding"),f.getProperty("sessionHash"),f.getProperty("generation"),Long.parseLong(f.getProperty("issued")),Long.parseLong(f.getProperty("expires")),decoder.decode(f.getProperty("signature")));
            yes(Route474.select(s,t,pub,false,now)==Route474.Environment.GENERATION_474);
        });
        System.out.println("ROUTE474_TESTS="+passed+" PASS");
    }
}
