import re
from pathlib import Path

# Only add mail handling; do not touch issuance, signing, license fields or other UI logic.
def once(s, old, new):
    if s.count(old)!=1: raise RuntimeError("Unexpected panel source anchor: "+old[:90])
    return s.replace(old,new,1)

HELPER = r"""
async function notifyLicenseEmail(code, revision, key, successText) {
  try {
    if (!key || !/^\\d{3,9}$/.test(code) || !Number.isSafeInteger(revision)) throw new Error("Licença não confirmada.");
    const issuedAt = Date.now();
    const payload = new TextEncoder().encode(["LEAL-LICENSE-EMAIL-V1", code, revision, issuedAt].join("\\n"));
    const signature = bytesToBase64(new Uint8Array(await crypto.subtle.sign({name:"RSA-PSS",saltLength:32},key,payload)));
    const result = await fetch("https://leal-pdv-hotmart37.lealinfopdvnovo.workers.dev/v1/license-mail", {
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,revision,issuedAt,signature}),signal:AbortSignal.timeout(90000)
    });
    const response = await result.json();
    if(!result.ok || response.sent!==true) throw new Error(response.error || "Envio não confirmado");
    message(successText + (response.duplicate ? " E-mail desta revisão já enviado." : " E-mail enviado com sucesso."),true);
  } catch (_) {
    message(successText + " E-mail ainda não confirmado. Use ENVIAR E-MAIL para verificar ou tentar novamente.");
  }
}
const emailLicenseButton = document.createElement("button");
emailLicenseButton.type = "button";
emailLicenseButton.id = "send-license-email";
emailLicenseButton.className = $("issue-license").className;
emailLicenseButton.textContent = "ENVIAR E-MAIL";
$("issue-license").insertAdjacentElement("afterend",emailLicenseButton);
emailLicenseButton.addEventListener("click",async ()=>{
  const code = $("client-code").value.trim();
  const c = clients.find(item=>item.code===code);
  if (!privateKey || !c || !isIssuedEmailSerial(c) || c.active!==true || !Number.isSafeInteger(c.lastRevision)) {
    message("Libere a emissão e selecione uma licença ativa já emitida.");
    return;
  }
  emailLicenseButton.disabled = true;
  try { await notifyLicenseEmail(c.code,c.lastRevision,privateKey,"Licença "+c.code+":"); }
  finally { emailLicenseButton.disabled = false; }
});
"""
# raw string has literal JS backslash; normalize only the two intentionally escaped sequences
HELPER=HELPER.replace(r"\\d",r"\d").replace(r"\\n",r"\n")

def patch_app(s):
    marker='$("issue-license").addEventListener("click", async () => {'
    s=once(s,marker,HELPER+"\n"+marker)
    for old in [
      'message(`Plano ${data.plan === "pro" ? "Pro" : "Plus"} emitido na revisão ${revision}. E-mail e serial foram preservados.`, true);',
      'message(`Plano Plus publicado na revisão ${revision}. E-mail e serial foram preservados.`, true);'
    ]:
      msg=old[len("message("):-len(", true);")]
      s=once(s,old,f"await notifyLicenseEmail(data.code, revision, key, {msg});")
    old='message(`Licença do cliente ${data.code} criada e registrada. Baixe o arquivo ou a chave abaixo.`, true);'
    s=once(s,old,'if (activationId && data.active) await notifyLicenseEmail(data.code, revision, privateKey, `Licença do cliente ${data.code} criada e registrada.`);\n    else '+old)
    return s

def patch_index(s):
    result,n=re.subn(r'app\.js\?v=[^"\s]+','app.js?v=license-email-v1',s)
    if n!=1: raise RuntimeError("Unexpected cache tag")
    return result
