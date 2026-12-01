#!/usr/bin/env python3
"""Wait for the uploaded Pages artifact to appear in the deployment API index."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

name = os.environ['PAGES_ARTIFACT_NAME']
expected_id = int(os.environ['PAGES_ARTIFACT_ID'])
api = os.environ.get('GITHUB_API_URL', 'https://api.github.com')
repo = os.environ['GITHUB_REPOSITORY']
run = os.environ['GITHUB_RUN_ID']
query = urllib.parse.urlencode({'name': name, 'per_page': 100})
url = f'{api}/repos/{repo}/actions/runs/{run}/artifacts?{query}'
request = urllib.request.Request(url, headers={
    'Authorization': 'Bearer ' + os.environ['GH_TOKEN'],
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
})
for attempt in range(12):
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            artifacts = json.load(response)['artifacts']
        matches = [a for a in artifacts if a['name'] == name and not a['expired']]
        if len(matches) == 1 and matches[0]['id'] == expected_id:
            print(f'Pages artifact ready: {name} (id {expected_id})')
            break
        if len(matches) > 1:
            raise RuntimeError('Ambiguous artifact name; refusing deployment')
    except urllib.error.HTTPError as error:
        if error.code not in (429, 500, 502, 503, 504):
            raise RuntimeError(f'Artifact lookup failed: HTTP {error.code}') from None
    print(f'Waiting for artifact index ({attempt + 1}/12)')
    time.sleep(10)
else:
    raise RuntimeError('Uploaded artifact did not become visible; refusing deployment')
