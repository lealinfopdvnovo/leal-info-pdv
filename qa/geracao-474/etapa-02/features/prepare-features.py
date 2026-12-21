"""Source preparation only, never run against an installed PDV.
Apply AFTER the pinned 474 desktop composition. No build/deploy/publish.
The 474 login must separately attach its verified session to the toolbar.
"""
from pathlib import Path
import shutil
import sys
ROOT=Path(sys.argv[1]).resolve()
if ROOT.name != 'candidate' or not (ROOT/'LealInfoPDV.csproj').is_file():
    raise SystemExit('Use only disposable 474 candidate source directory')
main=ROOT/'MainForm.cs'
source=main.read_text(encoding='utf-8-sig')
anchor='        AddTool(bar, "CLIENTES", "customers.png", () => RunAllowed("customers", OpenCustomers));'
if source.count(anchor)!=1 or 'MissingDemandToolbar474.Open' in source:
    raise SystemExit('Unexpected source toolbar; no changes made')
source=source.replace(anchor,anchor+'\n        AddTool(bar, "LISTA DE\\nFALTA", "products.png", () => global::LealInfoPDV.Generation474.MissingDemandToolbar474.Open(this));')
close_anchor='        p.Controls.Add(ActionButton("FECHAR",f.Close));f.Controls.Add(p);ApplyFloatingTheme(f);f.ShowDialog(this);'
finance_start=source.index('    private void OpenFinance()')
finance_end=source.index('    private void RegisterCashMovement()',finance_start)
finance=source[finance_start:finance_end]
if finance.count(close_anchor)!=1:
    raise SystemExit('Unexpected finance source; no changes made')
finance=finance.replace(close_anchor,'        p.Controls.Add(ActionButton("ENCERRAR CAIXA DO DIA",()=>global::LealInfoPDV.Generation474.DailyCloseUi474.Confirm(this,f)));\n'+close_anchor)
source=source[:finance_start]+finance+source[finance_end:]
for file in ('WindowsFeatures474.cs','HttpMissingDemand474.cs','MissingDemandToolbar474.cs','DailyClose474.cs','DailyCloseUi474.cs'):
    target=ROOT/file
    if target.exists():raise SystemExit('Candidate component exists: '+file)
for file in ('WindowsFeatures474.cs','HttpMissingDemand474.cs','MissingDemandToolbar474.cs','DailyClose474.cs','DailyCloseUi474.cs'):
    shutil.copyfile(Path(__file__).with_name(file),ROOT/file)
main.write_text(source,encoding='utf-8')
print('QA474_DESKTOP_TOOLBAR_SOURCE_PREPARED_NO_BUILD')
