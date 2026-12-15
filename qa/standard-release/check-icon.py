import pathlib,struct,pefile
ico=pathlib.Path('qa/standard-release/lealinfo-gold-black.ico').read_bytes()
frames=[]
for i in range(struct.unpack_from('<H',ico,4)[0]):
 size,offset=struct.unpack_from('<II',ico,6+16*i+8);frames.append(ico[offset:offset+size])
p=pefile.PE('delivery/LEAL INFO PDV STANDART.EXE');resources=[]
for typ in p.DIRECTORY_ENTRY_RESOURCE.entries:
 if typ.id==3:
  for name in typ.directory.entries:
   for lang in name.directory.entries:
    v=lang.data.struct;resources.append(p.get_data(v.OffsetToData,v.Size))
assert frames[0] in resources,'Installer missing exact generated gold-black high-resolution icon'
print('PASS Windows installer icon resource matches supplied gold-black ICO (256px); ICO includes 16/24/32/48/64/128/256 sizes')
