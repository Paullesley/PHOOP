"""Create the handoff on Windows using only audited project files."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from plistlib import loads
import json
import struct

root = Path(__file__).resolve().parent
files = [
    'README.md', 'Tempo.xcodeproj/project.pbxproj', 'check-mac.sh',
    'Tempo/App.swift', 'Tempo/Band.swift', 'Tempo/Heart.swift', 'Tempo/Native.js',
    'Tempo/Info.plist', 'Tempo/Assets.xcassets/Contents.json',
    'Tempo/Assets.xcassets/AppIcon.appiconset/Contents.json',
    'Tempo/Assets.xcassets/AppIcon.appiconset/Icon.png', 'Tests/main.swift',
]
info = loads((root / 'Tempo/Info.plist').read_bytes())
assert info['UIBackgroundModes'] == ['bluetooth-central']
assert info['NSBluetoothAlwaysUsageDescription']
project = (root / files[1]).read_text()
for name in ('App.swift', 'Band.swift', 'Heart.swift', 'Native.js', 'Assets.xcassets', 'Info.plist'):
    assert 'path = ' + name + ';' in project
archive = root.parent / 'Tempo-iPhone-pilot.zip'
with ZipFile(archive, 'w', ZIP_DEFLATED) as out:
    for name in files:
        payload = (root / name).read_bytes()
        assert payload
        if name.endswith('.png'):
            assert struct.unpack('>IIBB', payload[16:26]) == (1024,1024,8,2)
        else:
            payload = payload.replace(b'\r\n', b'\n')
            if name.endswith('.json'):
                json.loads(payload)
        out.writestr('Tempo-iPhone/' + name, payload)
with ZipFile(archive) as z:
    assert z.testzip() is None and len(z.namelist()) == len(files)
print(archive, archive.stat().st_size)
