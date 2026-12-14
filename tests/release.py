"""Validate release.yaml and publish only the verified main commit."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import unittest

import yaml

REPO = 'codewithzac/gtm-consent-for-cookieconsent'
VERSION = r'(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}'


def validate(config, tags=()):
    version = config.get('version')
    if not isinstance(version, str) or not re.fullmatch(VERSION, version):
        raise ValueError('Use a quoted major.minor.patch version without v')
    if not version.startswith('0.'):
        raise ValueError('v1.0.0 and later are on hold pending manual documentation review')
    if type(config.get('prerelease')) is not bool:
        raise ValueError('prerelease must be true or false')
    for key in ('title', 'notes'):
        if not isinstance(config.get(key), str) or not config[key].strip():
            raise ValueError('Missing release ' + key)
    number = tuple(map(int, version.split('.')))
    for tag in tags:
        if re.fullmatch('v' + VERSION, tag) and tuple(map(int, tag[1:].split('.'))) >= number:
            raise ValueError('Release must be newer than ' + tag)
    return 'v' + version


def verify_template():
    validate(yaml.safe_load(Path('release.yaml').read_text()))
    parts = re.split(r'^___([A-Z_]+)___\s*$', Path('template.tpl').read_text(encoding='utf-8-sig'), flags=re.M)
    sections = dict(zip(parts[1::2], parts[2::2]))
    info = json.loads(sections['INFO'])
    if info['type'] != 'TAG' or 'WEB' not in info['containerContexts'] or not info['categories']:
        raise ValueError('Expected a categorised GTM web tag')
    for key in ('TEMPLATE_PARAMETERS', 'WEB_PERMISSIONS'):
        if not json.loads(sections[key]):
            raise ValueError('Missing ' + key)
    tests = yaml.safe_load(sections['TESTS'])
    names = [case['name'] for case in tests['scenarios']]
    if len(names) < 20 or len(set(names)) != len(names):
        raise ValueError('Missing or duplicate GTM tests')
    subprocess.run(['node', 'tests/embedded.cjs'], check=True, text=True,
                   input=json.dumps(dict(tests=tests, code=sections['SANDBOXED_JS_FOR_WEB_TEMPLATE'])))


def gh(*args):
    return subprocess.check_output(['gh', *args], text=True).strip()


def publish():
    if os.environ.get('GITHUB_REPOSITORY') != REPO or os.environ.get('GITHUB_REF') != 'refs/heads/main':
        raise ValueError('Publishing is restricted to the main branch')
    sha = os.environ['GITHUB_SHA']
    config = yaml.safe_load(Path('release.yaml').read_text())
    tags = gh('api', '--paginate', 'repos/' + REPO + '/tags?per_page=100', '--jq', '.[].name')
    tag = validate(config, tags.splitlines())
    if gh('api', 'repos/' + REPO + '/commits/main', '--jq', '.sha') != sha:
        raise ValueError('main has advanced. Run the workflow against current main.')
    flags = ['--prerelease', '--latest=false'] if config['prerelease'] else ['--latest']
    print(gh('release', 'create', tag, 'template.tpl', '--repo', REPO, '--target', sha,
             '--title', config['title'], '--notes', config['notes'], *flags))
    result = json.loads(gh('release', 'view', tag, '--repo', REPO, '--json', 'isDraft,isPrerelease,assets'))
    if result['isDraft'] or result['isPrerelease'] != config['prerelease'] or not any(
            a['name'] == 'template.tpl' and a['size'] == Path('template.tpl').stat().st_size
            for a in result['assets']):
        raise ValueError('Check the release and template asset on GitHub')


class ReleaseTests(unittest.TestCase):
    def test_guards(self):
        config = dict(version='0.10.0', title='Example', notes='Example', prerelease=False)
        self.assertEqual(validate(config, ['v0.9.0']), 'v0.10.0')
        for tag in ['v0.10.0', 'v0.11.0']:
            self.assertRaises(ValueError, validate, config, [tag])
        for version in ['1.0.0', '2.0.0', '0.01.0', 'v0.4.0', '0.4', '0.4.0-rc', None]:
            self.assertRaises(ValueError, validate, dict(config, version=version))
        for change in [dict(title=''), dict(notes=' '), dict(prerelease='false')]:
            self.assertRaises(ValueError, validate, dict(config, **change))


if __name__ == '__main__':
    if sys.argv[1:] == ['--publish']:
        publish()
    elif sys.argv[1:] == ['--check-template']:
        verify_template()
    else:
        unittest.main()
