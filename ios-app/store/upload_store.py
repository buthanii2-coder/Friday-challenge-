"""Fill the App Store page of تحدي الجمعة through the App Store Connect API.

Reads listing.json + iphone/*.png + ipad/*.png next to this file.
Env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH. Needs pyjwt + cryptography.
Only touches the version that is still being prepared (not yet submitted).
"""
import glob, hashlib, json, os, sys, time, urllib.error, urllib.request

import jwt

HERE = os.path.dirname(os.path.abspath(__file__))
BUNDLE = 'com.abdelazizalkindi.fridaychallenge'
API = 'https://api.appstoreconnect.apple.com'
SETS = {'iphone': 'APP_IPHONE_67', 'ipad': 'APP_IPAD_PRO_3GEN_129'}
EDITABLE = ('PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED')


def token():
    key = open(os.environ['ASC_KEY_PATH']).read()
    now = int(time.time())
    return jwt.encode({'iss': os.environ['ASC_ISSUER_ID'].strip(), 'iat': now, 'exp': now + 1100,
                       'aud': 'appstoreconnect-v1'}, key, algorithm='ES256',
                      headers={'kid': os.environ['ASC_KEY_ID'].strip(), 'typ': 'JWT'})


TOK = token()


def call(method, path, body=None):
    url = path if path.startswith('http') else API + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method,
                                 headers={'Authorization': 'Bearer ' + TOK, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        print('!!', method, path, e.code, e.read().decode()[:800])
        raise


def patch(kind, id_, attrs):
    attrs = {k: v for k, v in attrs.items() if v}
    if attrs:
        call('PATCH', f'/v1/{kind}/{id_}', {'data': {'type': kind, 'id': id_, 'attributes': attrs}})


L = json.load(open(os.path.join(HERE, 'listing.json')))
app = call('GET', f'/v1/apps?filter[bundleId]={BUNDLE}')['data'][0]
print('app', app['id'], app['attributes']['name'])

vers = call('GET', f"/v1/apps/{app['id']}/appStoreVersions?filter[platform]=IOS&limit=10")['data']
ver = next((v for v in vers if v['attributes']['appStoreState'] in EDITABLE), None)
if not ver:
    sys.exit('No editable version: ' + ', '.join(v['attributes']['versionString'] + ' ' + v['attributes']['appStoreState'] for v in vers))
print('version', ver['attributes']['versionString'], ver['attributes']['appStoreState'])
patch('appStoreVersions', ver['id'], {'copyright': L['copyright']})

# version text (description, keywords, promo, support url), for the Arabic localization
locs = call('GET', f"/v1/appStoreVersions/{ver['id']}/appStoreVersionLocalizations")['data']
print('version locales:', [l['attributes']['locale'] for l in locs])
loc = next((l for l in locs if l['attributes']['locale'].startswith(L['locale_hint'])), locs[0])
patch('appStoreVersionLocalizations', loc['id'], {k: L[k] for k in ('description', 'keywords', 'promotionalText', 'supportUrl')})
print('text set on', loc['attributes']['locale'])

# app info text (subtitle, privacy url)
infos = call('GET', f"/v1/apps/{app['id']}/appInfos")['data']
for info in infos:
    if info['attributes'].get('appStoreState') in EDITABLE or info['attributes'].get('state') in ('PREPARE_FOR_SUBMISSION', None):
        for il in call('GET', f"/v1/appInfos/{info['id']}/appInfoLocalizations")['data']:
            if il['attributes']['locale'].startswith(L['locale_hint']):
                try:
                    patch('appInfoLocalizations', il['id'], {'subtitle': L['subtitle'], 'privacyPolicyUrl': L['privacyPolicyUrl']})
                    print('subtitle + privacy url set')
                except urllib.error.HTTPError:
                    pass

# review notes, no sign-in
try:
    det = call('GET', f"/v1/appStoreVersions/{ver['id']}/appStoreReviewDetail").get('data')
    if det:
        patch('appStoreReviewDetails', det['id'], {'notes': L['reviewNotes']})
        call('PATCH', f"/v1/appStoreReviewDetails/{det['id']}", {'data': {'type': 'appStoreReviewDetails', 'id': det['id'], 'attributes': {'demoAccountRequired': False}}})
    else:
        call('POST', '/v1/appStoreReviewDetails', {'data': {'type': 'appStoreReviewDetails',
             'attributes': {'notes': L['reviewNotes'], 'demoAccountRequired': False},
             'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': ver['id']}}}}})
    print('review notes set, sign-in not required')
except urllib.error.HTTPError:
    print('review notes skipped')

# screenshots
sets = call('GET', f"/v1/appStoreVersionLocalizations/{loc['id']}/appScreenshotSets")['data']
for folder, dtype in SETS.items():
    files = sorted(glob.glob(os.path.join(HERE, folder, '*.png')))
    s = next((x for x in sets if x['attributes']['screenshotDisplayType'] == dtype), None)
    if not s:
        s = call('POST', '/v1/appScreenshotSets', {'data': {'type': 'appScreenshotSets', 'attributes': {'screenshotDisplayType': dtype},
                 'relationships': {'appStoreVersionLocalization': {'data': {'type': 'appStoreVersionLocalizations', 'id': loc['id']}}}}})['data']
    for old in call('GET', f"/v1/appScreenshotSets/{s['id']}/appScreenshots")['data']:
        call('DELETE', f"/v1/appScreenshots/{old['id']}")
    for f in files:
        blob = open(f, 'rb').read()
        shot = call('POST', '/v1/appScreenshots', {'data': {'type': 'appScreenshots',
                    'attributes': {'fileName': os.path.basename(f), 'fileSize': len(blob)},
                    'relationships': {'appScreenshotSet': {'data': {'type': 'appScreenshotSets', 'id': s['id']}}}}})['data']
        for op in shot['attributes']['uploadOperations']:
            part = blob[op['offset']:op['offset'] + op['length']]
            req = urllib.request.Request(op['url'], data=part, method=op['method'],
                                         headers={h['name']: h['value'] for h in op['requestHeaders']})
            urllib.request.urlopen(req).read()
        call('PATCH', f"/v1/appScreenshots/{shot['id']}", {'data': {'type': 'appScreenshots', 'id': shot['id'],
             'attributes': {'uploaded': True, 'sourceFileChecksum': hashlib.md5(blob).hexdigest()}}})
        print('uploaded', folder, os.path.basename(f))
print('done')
