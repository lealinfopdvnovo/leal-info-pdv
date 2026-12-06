$ErrorActionPreference='Stop'
New-Item -ItemType Directory qa-channels/001/pet,qa-channels/005/pet -Force|Out-Null
$module=(Get-ChildItem candidate/extensions/profiles/001/bin/Release -Recurse -Filter LealInfoPDV.Pet.Profile.dll|Select-Object -First 1).FullName
if(!$module){throw 'Original Loja PET absent'}
$hash=(Get-FileHash $module).Hash.ToLowerInvariant()
New-Item -ItemType Directory channel-temp/Extensions/PET -Force|Out-Null
Copy-Item $module channel-temp/Extensions/PET/Pet.dll
@{Identity='001';Version='1.3';ApiVersion=1;Assembly='Pet.dll';Sha256=$hash;MinGlobalVersion='10.469';MaxGlobalVersionExclusive='10.470'}|ConvertTo-Json|Set-Content channel-temp/Extensions/PET/manifest.json -Encoding utf8
Compress-Archive channel-temp/Extensions qa-channels/001/pet/Loja_001_1_3_QA.zip
@{SchemaVersion=2;Component='PET';TargetClientCode='001';Version='1.3';Sha256=(Get-FileHash qa-channels/001/pet/Loja_001_1_3_QA.zip).Hash.ToLowerInvariant();PackageFile='Loja_001_1_3_QA.zip';MinGlobalVersion='10.469';MaxGlobalVersionExclusive='10.470';PetApiVersion=1;Published=$false;Mode='OFFLINE-CANDIDATE-NOT-PRODUCTION-FEED'}|ConvertTo-Json|Set-Content qa-channels/001/pet/candidate.json
$zip='angra/qa/etapa4-setup/channel/ANGRA_005_PET_1_22_QA37.zip'
if((Get-FileHash $zip).Hash.ToLowerInvariant() -ne 'e14ef5b1cbf887d074b6205a51cc7e5cf11d65d4820255ff8124e56042055176'){throw 'Angra approved archive changed'}
Copy-Item $zip qa-channels/005/pet/
Copy-Item angra/qa/etapa4-setup/channel/version.json qa-channels/005/pet/source-version.json
$matrix=@(
 @{Client='001';State='Offline candidate only';Pet='1.3';Source='418f661d072658c82fde1876a5e90c9b4b04435b';BinarySha256=$hash;Published=$false},
 @{Client='003';State='Blocked: latest 10.468 distribution is monolithic; no approved independent PET available';Source='db6e62da16f29de313ac23c41a15738f811ae227';Published=$false},
 @{Client='005';State='Blocked: approved QA PET 1.22 requires GLOBAL >=10.468 and <10.469; compatibility not extended without validation';Source='2d575a5a023744b2ff7c2554f68c8b8ddf32c840';Pet='1.22';Published=$false}
)
$matrix|ConvertTo-Json|Set-Content evidence/channel-matrix.json
Write-Output 'PASS source-pinned offline candidates prepared without feeds or compatibility overrides'
