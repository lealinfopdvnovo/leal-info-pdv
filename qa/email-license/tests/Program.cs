using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using LealInfoPDV.Network;
using LealInfoPDV.Licensing;
using System.Diagnostics;
using System.Net;
using System.Net.Http;

internal static class Program
{
    const string Email = "qa@example.com";
    const string Serial = "LEAL-00112233-44556677-8899AABB-CCDDEEFF";
    static void Check(bool ok, string message) { if(!ok)throw new Exception(message); Console.WriteLine("PASS " + message); }
    static void Reject(Action action, string label) { try { action(); } catch (Exception ex) when(ex is InvalidDataException or InvalidOperationException or FormatException or CryptographicException) { Console.WriteLine("PASS rejected " + label); return; } throw new Exception("Accepted: " + label); }
    [STAThread]
    static void Main(string[] args)
    {
        if (args.Length == 3 && args[0] == "--reload")
        {
            var reloadKey = File.ReadAllText(args[2]);
            var reloadStore = new NetworkLicense(args[1], EmailSerialActivation.ResolveLocalIdentity(args[1], reloadKey), reloadKey);
            reloadStore.CheckAccess();
            Check(reloadStore.Terms.ClientCode == "001" && reloadStore.Terms.ActivationBinding == EmailSerialActivation.BindingMode, "Licence accepted by a separate restarted process");
            return;
        }
        using var key = RSA.Create(3072); var publicKey = key.ExportSubjectPublicKeyInfoPem();
        var fingerprint = EmailSerialActivation.Fingerprint(Email, Serial);
        Check(EmailSerialActivation.Fingerprint("  QA@EXAMPLE.COM ", Serial.ToLowerInvariant()) == fingerprint,"Email and serial normalization");
        Check(fingerprint == "ed2389380d22743deb6ad25a1e4d331851f5b7e719a50220c2946c089718ba73", "Cross-language SHA256 vector");
        string Sign(LicenseTerms terms) { var payload=JsonSerializer.SerializeToUtf8Bytes(terms); return JsonSerializer.Serialize(new SignedLicense(Convert.ToBase64String(payload),Convert.ToBase64String(key.SignData(payload,HashAlgorithmName.SHA256,RSASignaturePadding.Pss)))); }
        Check(typeof(LicenseTerms).GetConstructors().Any(c=>c.GetParameters().Length==11),"Original binary licence constructor preserved for existing PETs");
        var terms=new LicenseTerms(EmailSerialActivation.Identity(fingerprint),2,"unico",null,"",100,"QA-LIFETIME","pro","001",true,0){ActivationBinding=EmailSerialActivation.BindingMode,LicensedEmail=Email};
        var signed=Sign(terms);
        Check(EmailSerialActivation.Validate(signed,Email,fingerprint,publicKey)==terms,"Signed lifetime entitlement with client 001 and Pro");
        Reject(()=>EmailSerialActivation.Validate(signed,"other@example.com",fingerprint,publicKey),"wrong email");
        Reject(()=>EmailSerialActivation.Validate(signed,Email,EmailSerialActivation.Fingerprint(Email,"LEAL-10112233-44556677-8899AABB-CCDDEEFF"),publicKey),"wrong serial");
        Reject(()=>EmailSerialActivation.Validate(Sign(terms with {Active=false}),Email,fingerprint,publicKey),"inactive licence");
        Reject(()=>EmailSerialActivation.Validate(Sign(terms with {BillingMode="mensal",ExpiresUtc=DateTimeOffset.UtcNow.AddDays(-1)}),Email,fingerprint,publicKey),"expired monthly licence");
        Reject(()=>EmailSerialActivation.Validate(Sign(terms with {Plan="admin"}),Email,fingerprint,publicKey),"forged plan");
        Reject(()=>EmailSerialActivation.Validate(Sign(terms with {ActivationBinding="anything"}),Email,fingerprint,publicKey),"unknown binding scheme");
        using(var other=RSA.Create(3072))Reject(()=>EmailSerialActivation.Validate(signed,Email,fingerprint,other.ExportSubjectPublicKeyInfoPem()),"invalid signature");
        var tmp=Directory.CreateTempSubdirectory("email-activation-");
        try {
            var path=Path.Combine(tmp.FullName,"network.license");
            Check(EmailSerialActivation.ResolveLocalIdentity(path)=="UNACTIVATED","Clean install does not request a hardware or Windows serial");
            var store=new NetworkLicense(path,"DEVICE-BEFORE-FORMAT",publicKey);
            store.ActivateEmail(signed,Email,Serial); store.CheckAccess();
            var saved=File.ReadAllBytes(path);
            Reject(()=>store.ActivateEmail(Sign(terms with {ClientCode="002",Revision=101}),Email,Serial),"another customer's PET identity");
            Reject(()=>store.ActivateEmail(Sign(terms with {Revision=99}),Email,Serial),"older licence revision");
            Check(saved.SequenceEqual(File.ReadAllBytes(path)),"Rejected activation preserves existing licence bytes");
            var resolved=EmailSerialActivation.ResolveLocalIdentity(path,publicKey);
            Check(resolved==terms.ServerSerial,"Local activation identity independent of Windows and hardware");
            var restarted=new NetworkLicense(path,resolved,publicKey); restarted.CheckAccess();
            Check(restarted.Terms==terms,"Activation survives process reload/update");
            var publicKeyPath=Path.Combine(tmp.FullName,"qa-public.pem"); File.WriteAllText(publicKeyPath,publicKey);
            var start=new ProcessStartInfo(Environment.ProcessPath!) { UseShellExecute=false };
            start.ArgumentList.Add("--reload"); start.ArgumentList.Add(path); start.ArgumentList.Add(publicKeyPath);
            using(var process=Process.Start(start)!) { if(!process.WaitForExit(30000)){process.Kill();throw new Exception("Reload process timeout");} Check(process.ExitCode==0,"Real second process reads the saved activation"); }
            var freshPath=Path.Combine(tmp.FullName,"fresh","network.license");
            var formatted=new NetworkLicense(freshPath,"DIFFERENT-PC-AFTER-FORMAT",publicKey);
            formatted.ActivateEmail(signed,Email,Serial);
            Check(formatted.Terms==terms,"Same email/serial reactivates a clean formatted PC");
            formatted.ActivateEmail(signed,Email,Serial);
            Check(formatted.Terms==terms,"Repeated activation is idempotent");
            var legacyPath=Path.Combine(tmp.FullName,"legacy.license");
            var legacy=new NetworkLicense(legacyPath,"LEGACY-DEVICE",publicKey);
            legacy.Activate(Sign(terms with {ServerSerial="LEGACY-DEVICE",ActivationBinding=null,LicensedEmail=null,Revision=90}));
            legacy.ActivateEmail(signed,Email,Serial);
            Check(legacy.Terms==terms,"Authorized same-client legacy migration");
            using var json=JsonDocument.Parse(JsonSerializer.Serialize(new {fields=new {enabled=new {booleanValue=true},signedLicense=new {stringValue=signed}}}));
            Check(EmailSerialActivation.ParseResponse(json.RootElement,Email,fingerprint,publicKey)==signed,"Firestore response checked against email, serial and signature");
            using(var client=new HttpClient(new ResponseHandler(HttpStatusCode.OK,json.RootElement.GetRawText(),fingerprint)))
                Check(EmailSerialActivation.LookupWithClientAsync(Email,fingerprint,client,verificationKey:publicKey).GetAwaiter().GetResult()==signed,"HTTP lookup uses exact capability and verifies the returned licence");
            using(var client=new HttpClient(new ResponseHandler(HttpStatusCode.NotFound,"{}",fingerprint)))
                Reject(()=>EmailSerialActivation.LookupWithClientAsync(Email,fingerprint,client,verificationKey:publicKey).GetAwaiter().GetResult(),"missing activation record");
            using(var client=new HttpClient(new ResponseHandler(HttpStatusCode.ServiceUnavailable,"{}",fingerprint)))
                Reject(()=>EmailSerialActivation.LookupWithClientAsync(Email,fingerprint,client,verificationKey:publicKey).GetAwaiter().GetResult(),"unavailable activation server");
            using var form = new ActivationForm();
            var inputs=form.Controls[0].Controls.OfType<TextBox>().ToArray();
            Check(inputs.Length==2 && inputs.All(t=>!t.ReadOnly),"Activation screen has email and licence serial; no generated device number");
            form.Show(); Application.DoEvents();
            Check(inputs.All(t=>t.Visible && t.Width>200 && t.Height>15),"Both activation fields are visible and laid out in the rendered window");
            if(args.Length>0){using var bitmap=new System.Drawing.Bitmap(form.Width,form.Height);form.DrawToBitmap(bitmap,new System.Drawing.Rectangle(0,0,bitmap.Width,bitmap.Height));bitmap.Save(Path.Combine(Path.GetDirectoryName(args[0])!,"ativacao-email-serial.png"));}
            form.Close();
            if(args.Length>0)File.WriteAllText(args[0],"Windows: signed activation, wrong email/serial, signature, active/expiry, isolated clients, revision, reactivation after format, update/reload, legacy migration, two-field screen: PASS\n");
        } finally { tmp.Delete(true); }
    }
    private sealed class ResponseHandler(HttpStatusCode status,string body,string fingerprint):HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken cancellationToken)
        {
            Check(request.RequestUri!.Scheme=="https" && request.RequestUri.AbsolutePath.EndsWith("/activationKeys/"+fingerprint),"Fixed HTTPS endpoint; no email or serial in URL");
            return Task.FromResult(new HttpResponseMessage(status){Content=new StringContent(body)});
        }
    }
}
