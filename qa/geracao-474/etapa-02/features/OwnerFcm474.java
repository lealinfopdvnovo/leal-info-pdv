package br.com.lealinfo.pdv.homologacao;

import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import android.content.Context;

/** Native Firebase receiver for the isolated 474 candidate.
 * No total or identity supplied by push is trusted. A verified live native
 * owner session is required to fetch the durable alert; never use legacy login.
 * Process death requires future secure 474 session restoration. */
public final class OwnerFcm474 extends FirebaseMessagingService {
    private static volatile FeatureHttp474 active;
    private static final java.util.concurrent.ExecutorService registration=java.util.concurrent.Executors.newSingleThreadExecutor();
    static void attach(FeatureHttp474 transport){
        detach();
        if(!OwnerAlertJob474.owner(transport))return;
        active=transport;
        FirebaseMessaging.getInstance().getToken().addOnSuccessListener(token->register(transport,token));
    }
    static void detach(){active=null;}
    private static void register(FeatureHttp474 transport,String token){
        if(transport==null||active!=transport)return;
        registration.execute(()->{
            try{if(active==transport&&OwnerAlertJob474.owner(transport))transport.registerPush(token);}
            catch(Exception ignored){/* no secret/token logging; no automatic retry */}
        });
    }
    @Override public void onNewToken(String token){register(active,token);}
    @Override public void onMessageReceived(RemoteMessage message){
        java.util.Map<String,String> d=message.getData();
        if(!"474".equals(d.get("generation"))||!"owner_close".equals(d.get("event"))||!FeatureClient474.id(d.get("closureId")))return;
        FeatureHttp474 t=active;
        if(!OwnerAlertJob474.owner(t))return;
        FeatureClient474.Session scope=t.session();
        try{
            new FeatureClient474(t).deliverOwnerAlerts(alert->active==t&&FeatureUi474.display(getApplicationContext(),t,scope,alert,()->active==t));
        }catch(Exception ignored){/* no ACK if display/fetch failed; durable alert remains */}
    }
}
