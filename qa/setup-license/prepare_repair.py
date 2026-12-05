from pathlib import Path
import subprocess

# Recover exactly the historical recipe, reading immutable historical feeds.
frozen='7fe58b99b9d04abc91b01173a89e72fe320ddfa1'
for file in ['removal/qa/lia-removal/all/prepare.py','controller/qa/global-453/prepare.py']:
 p=Path(file);s=p.read_text()
 s=s.replace('leal-info-pdv-updates/main/','leal-info-pdv-updates/'+frozen+'/')
 p.write_text(s)
subprocess.run(['python','removal/qa/lia-removal/all/prepare.py','baseline'],check=True)
