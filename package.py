"""Make the browser edition, offline copy and downloadable skills with no network access."""
from hashlib import sha256
from pathlib import Path
import os
import shutil
import subprocess
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

BASE = Path(__file__).resolve().parent
os.chdir(BASE)
ALLOWED = {'.json', '.md', '.html', '.css', '.mjs', '.js', '.cjs', '.py', '.csv',
           '.ics', '.srt', '.txt', '.png', '.webp', '.pdf', '.svg', '.xml', '.zip', '.yml', '.yaml', '.scad', '.c', '.mp4'}
SOURCES = ['.gitignore', '.gitattributes', 'LICENSE', 'CONTRIBUTING.md', 'README.md',
           'build.mjs', 'cli.mjs', 'package.py', 'package.json',
           'docs', 'examples', 'lib', 'library', 'site', 'tests', 'skills', 'templates']


def files(root):
    if root.is_symlink():
        raise ValueError('Remove symbolic link '+str(root))
    if root.is_file():
        yield root
    else:
        for entry in sorted(root.iterdir()):
            if entry.name in {'.DS_Store', '__pycache__', 'node_modules'}:
                continue
            if entry.is_symlink() or entry.name.startswith('.') and entry.name != '.nojekyll':
                raise ValueError('Unexpected file '+str(entry))
            if entry.is_file() and entry.suffix not in ALLOWED and entry.name not in {'.nojekyll','LICENSE','_redirects'}:
                raise ValueError('Unexpected format '+str(entry))
            yield from files(entry)


def pack(target, members):
    target.parent.mkdir(exist_ok=True, parents=True)
    with ZipFile(target, 'w') as archive:
        for key, item in sorted(members.items(),key=lambda row:str(row[0])):
            info = ZipInfo(Path(key).as_posix(), (2026, 12, 1, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            archive.writestr(info, item.read_bytes(), ZIP_DEFLATED, compresslevel=9)


def group(root, prefix=''):
    return {Path(prefix)/p.relative_to(root):p for p in files(root)}


def build(stage):
    env = dict(os.environ, WORKROOM_STAGE=stage.name)
    for args in [['build.mjs', '--full', '--pages'], ['build.mjs','--full','--exercise'], ['library/skills.mjs']]:
        subprocess.run(['node', *args], env=env, check=True)
    kits = stage/'skills'
    online, offline = stage/'pages', stage/'offline'/'Workroom'
    if os.getenv('WORKROOM_CARDS') == '1':
        subprocess.run(['node','site/previews.cjs',online.relative_to(BASE)],check=True)
    downloads = online/'downloads'
    for source in sorted(Path('skills').iterdir()):
        if source.is_dir() and (source/'SKILL.md').is_file():
            for rel, item in group(source).items():
                out = kits/source.name/rel
                out.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(item, out)
    for kit in sorted(kits.iterdir()):
        if not (kit/'SKILL.md').read_text().startswith('---\nname: '+kit.name+'\n'):
            raise ValueError('Skill and folder name disagree for '+kit.name)
        shutil.copyfile('LICENSE', kit/'LICENSE')
        pack(downloads/(kit.name+'.zip'), group(kit,kit.name))
    pack(downloads/'workroom-skills.zip', group(kits))
    pack(downloads/'workroom-source.zip',{Path('workroom-tools')/p:p for name in SOURCES for p in files(Path(name))})
    pack(downloads/'templates.zip', {
        'templates/README.md':Path('templates/README.md'),
        'templates/redirects.txt':Path('templates/redirects.txt'),
        **group(kits/'check-site-folder/assets/site','templates/site'),
        'templates/compare.py':kits/'compare-cloud-bills/scripts/compare.py',
        'templates/check-site.py':kits/'check-site-folder/scripts/check.py',
        'templates/costs.csv':kits/'compare-cloud-bills/assets/costs.csv',
        'templates/handoff.md':kits/'project-handoff/assets/handoff.md',
        'templates/LICENSE':Path('LICENSE')})
    pack(downloads/'local-lab.zip',{
        **{Path('local-lab')/f.name:f for f in (kits/'check-local-ai/scripts').glob('*.py')},
        'local-lab/team-smollm2.json':Path('docs/team-smollm2.json'),
        'local-lab/team-qwen.json':Path('docs/team-qwen.json'),
        'local-lab/hotel-test.json':Path('docs/hotel-test.json'),
        'local-lab/README.md':Path('templates/local-lab.md'),
        'local-lab/LICENSE':Path('LICENSE')})
    pack(downloads/'matrix-study.zip',{**group(Path('docs/triangle'),'matrix-study'),
                                    'matrix-study/LICENSE':Path('LICENSE')})
    pack(downloads/'svg-path-study.zip',{**group(Path('docs/svg-path'),'svg-path-study'),
                                        'svg-path-study/svg-path.mjs':Path('lib/svg-path.mjs'),
                                        'svg-path-study/LICENSE':Path('LICENSE')})
    caption = Path('docs/caption-order')
    samples = stage/'caption-examples'
    subprocess.run(['node', caption/'samples.mjs', samples], check=True)
    pack(downloads/'caption-order.zip', {
        **group(caption, 'caption-order'),
        **{'caption-order/samples/'+name: samples/name for name in
           ('room-label.vtt', 'room-label.srt', 'room-label.ass', 'line-breaks.ass')},
        'caption-order/LICENSE': Path('LICENSE')
    })
    pack(downloads/'csv-rows.zip', {
        **group(Path('docs/csv-rows'), 'csv-rows'),
        'csv-rows/LICENSE': Path('LICENSE')
    })
    pack(downloads/'last-ferry.zip', {
        **group(stage/'ferry', 'Last-Ferry'),
        'Last-Ferry/START-HERE.txt': Path('docs/last-ferry/START-HERE.txt'),
        'Last-Ferry/LICENSE': Path('LICENSE')
    })
    # Tool pages in the offline copy also provide individual skill and study downloads.
    for f in downloads.glob('*.zip'):
        if f.name in {'workroom-source.zip','last-ferry.zip'}:
            continue
        (offline/'downloads').mkdir(exist_ok=True)
        shutil.copyfile(f,offline/'downloads'/f.name)
    pack(downloads/'workroom-offline.zip',group(offline,'Workroom'))
    (downloads/'SHA256SUMS.txt').write_text(''.join(
        sha256(p.read_bytes()).hexdigest()+'  '+p.name+'\n' for p in sorted(downloads.glob('*.zip'))))
    print('Checked',len(list(kits.iterdir())),'skill names. Built',len(list(downloads.glob('*.zip'))),'ZIP files.')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory(prefix='ship-',dir=BASE) as temp:
        stage = Path(temp)
        build(stage)
        dest = BASE/'ship'
        previous = stage/'previous'
        if dest.is_symlink() or dest.exists() and (not dest.is_dir() or
                any(p.name not in {'pages','offline','skills'} for p in dest.iterdir())):
            raise SystemExit('Reserve ship/ for generated Workroom files only.')
        if dest.exists():
            dest.rename(previous)
        try:
            out = stage/'generated'
            out.mkdir()
            for name in ['pages','offline','skills']:
                (stage/name).rename(out/name)
            out.rename(dest)
        except Exception:
            if previous.exists() and not dest.exists():
                previous.rename(dest)
            raise
