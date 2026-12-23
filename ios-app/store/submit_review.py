"""Submit the version being prepared to App Review (reviewSubmissions API)."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, 'upload_store.py')).read().split("L = json.load")[0])

app = call('GET', f'/v1/apps?filter[bundleId]={BUNDLE}')['data'][0]
aid = app['id']
vers = call('GET', f"/v1/apps/{aid}/appStoreVersions?filter[platform]=IOS&limit=10")['data']
ver = next(v for v in vers if v['attributes']['appStoreState'] in EDITABLE)
print('version', ver['attributes']['versionString'], ver['attributes']['appStoreState'])

subs = call('GET', f"/v1/reviewSubmissions?filter[app]={aid}&filter[platform]=IOS&limit=10")['data']
for s in subs:
    print(' existing submission', s['id'], s['attributes'].get('state'))
sub = next((s for s in subs if s['attributes'].get('state') == 'READY_FOR_REVIEW'), None)
if not sub:
    sub = call('POST', '/v1/reviewSubmissions', {'data': {'type': 'reviewSubmissions',
          'attributes': {'platform': 'IOS'},
          'relationships': {'app': {'data': {'type': 'apps', 'id': aid}}}}})['data']
    print('created submission', sub['id'])
items = call('GET', f"/v1/reviewSubmissions/{sub['id']}/items")['data']
if not items:
    call('POST', '/v1/reviewSubmissionItems', {'data': {'type': 'reviewSubmissionItems',
         'relationships': {'reviewSubmission': {'data': {'type': 'reviewSubmissions', 'id': sub['id']}},
                           'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': ver['id']}}}}})
    print('added version to submission')
r = call('PATCH', f"/v1/reviewSubmissions/{sub['id']}", {'data': {'type': 'reviewSubmissions', 'id': sub['id'],
         'attributes': {'submitted': True}}})
print('SUBMITTED state =', r['data']['attributes'].get('state'))
