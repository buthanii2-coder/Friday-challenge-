"""Check what blocks 'Add for Review' and fix the parts the API can set:
content rights declaration and the build attached to the version being prepared."""
import os, sys
sys.argv = [sys.argv[0]]
import importlib.util
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'upload_store.py')).read()
head = src.split("L = json.load")[0]  # helpers only (token, call, patch)
exec(head)

app = call('GET', f'/v1/apps?filter[bundleId]={BUNDLE}')['data'][0]
aid = app['id']
full = call('GET', f'/v1/apps/{aid}?fields[apps]=contentRightsDeclaration,name,primaryLocale')['data']
print('full attrs:', full['attributes'])
app = full
print('app', aid, 'contentRightsDeclaration =', app['attributes'].get('contentRightsDeclaration'))
if app['attributes'].get('contentRightsDeclaration') != 'USES_THIRD_PARTY_CONTENT':
    call('PATCH', f'/v1/apps/{aid}', {'data': {'type': 'apps', 'id': aid,
         'attributes': {'contentRightsDeclaration': 'USES_THIRD_PARTY_CONTENT'}}})
    a2 = call('GET', f'/v1/apps/{aid}?fields[apps]=contentRightsDeclaration')['data']
    print('set ->', a2['attributes'].get('contentRightsDeclaration'))

vers = call('GET', f"/v1/apps/{aid}/appStoreVersions?filter[platform]=IOS&limit=10")['data']
for v in vers:
    print('STATE', v['attributes']['versionString'], v['attributes']['appStoreState'])
ver = next((v for v in vers if v['attributes']['appStoreState'] in EDITABLE), None)
if not ver:
    sys.exit(0)
print('version', ver['attributes']['versionString'], ver['attributes']['appStoreState'])
b = call('GET', f"/v1/appStoreVersions/{ver['id']}/build").get('data')
print('attached build:', b and b['attributes']['version'])
builds = call('GET', f"/v1/builds?filter[app]={aid}&sort=-uploadedDate&limit=5")['data']
for x in builds:
    print(' build', x['attributes']['version'], x['attributes']['processingState'],
          'expired' if x['attributes'].get('expired') else '', 'enc=', x['attributes'].get('usesNonExemptEncryption'))
good0 = next((x for x in builds if x['attributes']['processingState'] == 'VALID' and not x['attributes'].get('expired')), None)
if good0 and b and good0['id'] != b['id'] and int(good0['attributes']['version']) > int(b['attributes']['version']):
    b = None
if not b:
    good = next((x for x in builds if x['attributes']['processingState'] == 'VALID' and not x['attributes'].get('expired')), None)
    if good:
        call('PATCH', f"/v1/appStoreVersions/{ver['id']}/relationships/build", {'data': {'type': 'builds', 'id': good['id']}})
        print('attached build', good['attributes']['version'])
