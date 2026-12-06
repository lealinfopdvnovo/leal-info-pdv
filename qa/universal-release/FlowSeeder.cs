using System.Text.Json;
using LealInfoPDV;
using LealInfoPDV.Licensing;
using LealInfoPDV.Network;
if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")!="true")throw new Exception("Disposable runner only");
using var fixture=JsonDocument.Parse(File.ReadAllText(args[1]));
string Field(string n)=>(fixture.RootElement.TryGetProperty(n,out var value)?value:fixture.RootElement.GetProperty(char.ToUpperInvariant(n[0])+n[1..])).GetString()!;
var path=Path.Combine(Database.AppFolder,"network.license");
if(args[0]=="seed"){
 var store=new NetworkLicense(path,"UNACTIVATED");
 store.ActivateEmail(Field("signedLicense"),Field("email"),Field("serial"));store.CheckAccess();
}else{
 var store=new NetworkLicense(path,EmailSerialActivation.ResolveLocalIdentity(path));store.CheckAccess();
 InstallationLicense.AcceptServer(store.SignedText,store.Terms.ServerSerial);
 if(store.SignedText!=Field("signedLicense")||!UniversalDistribution.UsesCommonOnly(AppContext.BaseDirectory))throw new Exception("Activation not preserved");
 using var db=Database.Open();using var query=db.CreateCommand();query.CommandText="SELECT name FROM products WHERE id=987654";
 if(Convert.ToString(query.ExecuteScalar())!="PRODUTO QA RESTAURADO")throw new Exception("Restored data was lost");
}
Console.WriteLine("PASS authorized existing licence and restored data verified without exposing credentials");
