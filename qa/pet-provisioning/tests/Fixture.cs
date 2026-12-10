using LealInfoPDV;
public sealed class FixturePet:IPetExtension,IPetReady
{
 public void Customize(Form form){}
 public void ReportReady()=>Environment.SetEnvironmentVariable("PET_QA_READY","999");
}
