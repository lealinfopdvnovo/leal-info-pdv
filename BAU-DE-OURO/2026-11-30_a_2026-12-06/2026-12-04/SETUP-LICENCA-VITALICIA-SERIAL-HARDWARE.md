# Setup — licença vitalícia manual e serial do hardware

Data: 04/12/2026. Escopo autorizado: setup isolado; nenhuma publicação GLOBAL/PET ou alteração em instalações de clientes.

## Pedido
Licença vitalícia inserida manualmente; formatação do mesmo PC não deve gerar identidade diferente.

## Ação executada
Branch qa/setup-licenca-vitalicia-20261204. Commit de código 4362bf20e5b724809ce5ee99b743be33ff397e7e.
O controlador do setup aplica exclusivamente à cópia compilada do candidato 98915ae5a9eb02825d77f74bb179e0ce27d65bd9 a identificação pelo UUID SMBIOS em vez do MachineGuid do Windows. Não usa nome de computador nem identificador da instalação do Windows. Hardware sem UUID válido é recusado explicitamente, sem gerar um serial volátil. Importação manual, assinatura RSA-PSS, planos, cliente e limites permanecem validados. Licença unico mantém ExpiresUtc nulo; licenças mensais não são convertidas.

## Testes comprovados
Windows GitHub Actions: https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47417495847
Job 145337002878 concluído success. Leitura real de firmware; estabilidade do algoritmo para mesmo UUID; UUID diferente e ausente; reimportação do mesmo arquivo vitalício assinado com chave de teste em dois estados limpos; rejeição em hardware diferente; rejeição de assinatura adulterada; suíte de licenciamento/rede; primeiro cadastro/backup; seleção de canais com fixtures; compilação; instalação limpa e recusa de sobrescrita de instalação existente. A formatação física de um PC não foi executada. A licença real do proprietário não foi ativada no runner.

## Artefato
Artifact 15883943018, setup-serial-hardware-em-validacao. ZIP interno contém Setup_Universal_LEAL_INFO.exe. SHA256 do ZIP interno: 557acf534938ac327eae48795b7536b2ba6a237de02766c66820e94f78481fb1.

## Publicação
Somente artefato QA. Nenhum feed, GLOBAL oficial, PET, Loja 10.468, banco ou licença de cliente modificado.

## Pendências e limites
Licenças antigas assinadas para MachineGuid não possuem o UUID de hardware histórico. É necessária reemissão autorizada uma vez para o novo serial, preservando cliente/plano/modalidade. O arquivo antigo não foi adulterado e a verificação de vínculo não foi removida. Não foi obtido acesso autenticado ao emissor para reemitir a licença real; portanto o bloqueio atual do proprietário não está resolvido. A migração de instalações existentes não está autorizada por este teste de setup novo. Atualização real GLOBAL/PET do universal continua pendente conforme execução 47022435672; este teste não libera distribuição comercial nem comprova o ciclo real de atualização.
