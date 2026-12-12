(function(){
  const APP_ID="104b740c-3a7b-4e39-87b2-847d00f300fb";
  const button=document.getElementById("enablePushBtn");
  const status=document.getElementById("pushSettingsStatus");
  if(!button||!status)return;

  let busy=false;
  let registration=null;

  function setState(label,message,type=""){
    button.textContent=label;
    status.textContent=message;
    status.className="status"+(type?" "+type:"");
    button.classList.toggle("is-on",type==="success");
    button.classList.toggle("is-error",type==="error");
  }

  window.OneSignalDeferred=window.OneSignalDeferred||[];
  window.OneSignalDeferred.push(async OneSignal=>{
    const permission=()=>OneSignal.Notifications.permissionNative||globalThis.Notification?.permission||"default";
    async function syncSubscription(){
      const subscription=OneSignal.User.PushSubscription;
      if(permission()==="denied"){
        setState("Notifications bloquées","Autorisez Backstage dans les réglages de notifications de cet appareil.","error");
        return;
      }
      if(permission()!=="granted"||subscription.optedIn!==true||!subscription.id){
        setState("Activer les notifications","Les notifications Backstage sont inactives sur cet appareil.");
        return;
      }
      if(registration)return registration;
      const base=(localStorage.getItem("notifications_prod_api_url")||"https://ecurie-notifications-prod.damiensiri-pro.workers.dev").replace(/\/$/,"");
      const token=localStorage.getItem("notifications_prod_admin_token");
      if(!token){
        setState("Vérifier les notifications","Enregistrez d’abord le jeton dans Paramètres.","error");
        return;
      }
      const subscriptionId=subscription.id;
      registration=(async()=>{
        const response=await fetch(base+"/api/admin/push/subscription",{
          method:"PUT",
          headers:{authorization:"Bearer "+token,"content-type":"application/json"},
          body:JSON.stringify({subscriptionId})
        });
        if(!response.ok)throw new Error("Enregistrement push impossible.");
        if(subscription.id===subscriptionId&&subscription.optedIn===true&&permission()==="granted"){
          setState("Notifications actives","Abonnement Backstage synchronisé sur cet appareil.","success");
        }
      })().catch(()=>{
        setState("Vérifier les notifications","Impossible de synchroniser l’abonnement Backstage.","error");
      }).finally(()=>{
        registration=null;
        if(subscription.id!==subscriptionId)void syncSubscription();
      });
      return registration;
    }

    try{
      await OneSignal.init({appId:APP_ID,notifyButton:{enable:false},welcomeNotification:{disable:true},
        serviceWorkerPath:"OneSignalSDKWorker.js",serviceWorkerParam:{scope:"/"},
        promptOptions:{slidedown:{prompts:[{type:"push",autoPrompt:false}]}}});
      if(!OneSignal.Notifications.isPushSupported()){
        setState("Notifications indisponibles","Sur iPhone, ouvrez Backstage depuis son icône sur l’écran d’accueil.");
        button.disabled=true;
        return;
      }
      const verify=()=>{if(!busy)void syncSubscription();};
      OneSignal.User.PushSubscription.addEventListener("change",verify);
      OneSignal.Notifications.addEventListener("permissionChange",verify);
      window.addEventListener("online",verify);
      document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")verify();});
      button.addEventListener("click",async()=>{
        if(busy)return;
        busy=true;
        button.disabled=true;
        try{
          if(permission()==="default")await OneSignal.Notifications.requestPermission();
          if(permission()==="granted"&&OneSignal.User.PushSubscription.optedIn!==true){
            await OneSignal.User.PushSubscription.optIn();
          }
          await syncSubscription();
        }catch{
          setState("Réessayer","Impossible d’activer les notifications Backstage.","error");
        }finally{
          busy=false;
          button.disabled=false;
        }
      });
      await syncSubscription();
    }catch{
      setState("Notifications indisponibles","OneSignal est indisponible sur cet appareil.","error");
    }
  });
})();
