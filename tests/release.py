"""Run python3 package.py first. Validate links, archives and examples offline."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import subprocess
import tempfile
from urllib.parse import urlsplit, unquote
from zipfile import ZipFile

os.chdir(Path(__file__).resolve().parents[1])
site = 'https://dineshb007.github.io/workroom-tools/'
public = Path('ship/pages').resolve()
downloads = public/'downloads'


class Audit(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.links = []
        self.ids = set()
        self.canonical = None
        self.meta = {}
        self.feed(path.read_text())
        self.close()

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if 'id' in attrs:
            assert attrs['id'] not in self.ids, (self.path,attrs['id'])
            self.ids.add(attrs['id'])
        if attrs.get('rel') == 'canonical':
            self.canonical = attrs['href']
        if tag == 'meta' and 'content' in attrs:
            self.meta[attrs.get('property',attrs.get('name'))] = attrs['content']
        for k in ['src','href']:
            if k in attrs and attrs[k]:
                self.links.append(attrs[k])


def check_links(root):
    pages = {p:Audit(p) for p in root.rglob('index.html')}
    cards = root/'cards'
    if cards.is_dir():
        assert root==public
        seen=set()
        for page, doc in pages.items():
            slug=page.parent.name if page.parent!=root else 'home'
            png=cards/(slug+'.png')
            raw=png.read_bytes()
            assert raw[:8]==b'\x89PNG\r\n\x1a\n' and raw[16:24]==(1200).to_bytes(4,'big')+(630).to_bytes(4,'big')
            seen.add(sha256(raw).digest())
            assert doc.meta['og:image']==doc.meta['twitter:image']==site+'cards/'+png.name
            assert doc.meta['og:image:alt']==doc.meta['twitter:image:alt'] and doc.meta['og:image:alt'].strip()
            assert (doc.meta['og:image:width'],doc.meta['og:image:height'])==('1200','630')
        assert len(seen)==len(pages)==len(list(cards.iterdir()))
        print(len(seen),'unique social previews and matching descriptions')
    urls = set()
    n = 0
    for page,doc in pages.items():
        expected = site+str(page.relative_to(root))[:-10]
        assert doc.canonical == expected, (page,doc.canonical,expected)
        urls.add(expected)
        for link in doc.links:
            n += 1
            u = urlsplit(link)
            if u.scheme in {'https','mailto','data'}:
                continue
            assert not u.scheme and not u.netloc, (page,link)
            dest = (page.parent/unquote(u.path)).resolve() if u.path else page
            if dest.is_dir():
                assert root==public, (page,link)
                dest=dest/'index.html'
            assert dest.is_relative_to(root) and dest.is_file(), (page,link)
            if u.fragment and dest in pages:
                assert unquote(u.fragment) in pages[dest].ids, (page,link)
    from xml.etree import ElementTree
    xml = ElementTree.parse(root/'sitemap.xml')
    assert set(item.text for item in xml.findall('.//{*}loc'))==urls
    print(len(pages),'pages and',n,'links under',root.name,flush=True)


def run(args, inp=None):
    p = subprocess.run(args, input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE,timeout=20)
    if p.returncode:
        raise RuntimeError(str(args[1:])+' '+p.stderr.decode()[:300])
    return p.stdout


def check_tool(slot):
    folder = Path('ship/skills')/slot
    with ZipFile(downloads/(slot+'.zip')) as bundle:
        assert set(bundle.namelist()) == {p.relative_to(folder.parent).as_posix() for p in folder.rglob('*') if p.is_file()}
        for item in bundle.namelist():
            assert bundle.read(item)==(folder.parent/item).read_bytes()
    script = folder/'scripts/run.mjs'
    if not script.exists():
        return 0
    example=(folder/'assets/example.json').read_bytes()
    cli=['node','cli.mjs',slot]
    assert json.loads(run([*cli,'--input-example']))==json.loads(example)
    data=json.loads(run(['node',script,'--sample']))
    assert data==json.loads(run(['node',script,'--stdin'],example))
    second=folder/'assets/check.json'
    if 'headline' in data:
        fixture=second.read_bytes()
        assert json.loads(fixture)!=json.loads(example), slot
        check=json.loads(run(['node',script,'--stdin'],fixture))
        assert check['headline'] in (folder/'SKILL.md').read_text(), slot
        assert check['headline'] in (public/slot/'index.html').read_text(), slot
        assert 'assets/check.json' in (folder/'SKILL.md').read_text(), slot
        assert run([*cli,'--stdin'],fixture), slot
    if slot=='subtitle-sync':
        section=(folder/'assets/section.json').read_bytes()
        result=json.loads(run(['node',script,'--stdin'],section))
        assert result['text'].encode()==run([*cli,'--stdin'],section)
        assert [(r[0],r[2]) for r in result['rows']]==[(3,'00:00:24,000'),(4,'00:00:30,000')]
        assert result['selection']==dict(first=3,last=4,total=5,offsetMs=2000)
        assert 'assets/section.json' in (folder/'SKILL.md').read_text()
    if slot=='booking-overlap':
        cancel=(folder/'assets/cancellation.json').read_bytes()
        report=run(['node',script,'--stdin'],cancel)
        assert json.loads(report)['headline']=='1 cancellation to check · 0 overlapping pairs · 0 turnovers'
        csv=run([*cli,'--stdin'],cancel)
        assert b'B1 marked cancelled (revision 2)' in csv
        assert b'stay-204' not in csv+report and b'example.org' not in csv+report
    if 'headline' in data:
        assert data['headline'] in (folder/'SKILL.md').read_text()
    else:
        assert data==json.loads(run([*cli,'--stdin'],example))
    assert data
    return 1


if __name__=='__main__':
    check_links(public)
    check_links(Path('ship/offline/Workroom').resolve())
    sums=(downloads/'SHA256SUMS.txt').read_text().splitlines()
    assert len(sums)==len(list(downloads.glob('*.zip')))
    for line in sums:
        digest,name=line.split('  ')
        assert sha256((downloads/name).read_bytes()).hexdigest()==digest
        with ZipFile(downloads/name) as z:
            assert z.testzip() is None
            assert len(set(z.namelist()))==len(z.namelist())
            assert all('..' not in Path(n).parts and not n.startswith('/') for n in z.namelist())
    with ZipFile(downloads/'last-ferry.zip') as z:
        exercise=public/'last-ferry'
        local=Path('ship/offline/Workroom/last-ferry')
        sample=(public/'downloads/subtitle-sync.zip')
        with ZipFile(sample) as kit:
            fixture=kit.read('subtitle-sync/assets/section.json')
        for item in ['01-before.srt','02-after.srt','crossing.png','last-ferry.mp4','ferry.js','ferry.css']:
            assert z.read('Last-Ferry/'+item)==(exercise/item).read_bytes()==(local/item).read_bytes()
        assert 'Last-Ferry/START-HERE.txt' in z.namelist()
        assert b'https://dineshb007.github.io/workroom-tools/subtitle-sync/?example=section' in z.read('Last-Ferry/index.html')
        assert b'../subtitle-sync/index.html?example=section' in (local/'index.html').read_bytes()
        assert z.read('Last-Ferry/01-before.srt')==json.loads(fixture)['srt'].encode()
        assert z.read('Last-Ferry/02-after.srt')==run(['node','cli.mjs','subtitle-sync','--stdin'],fixture)
    with ZipFile(downloads/'csv-rows.zip') as z:
        for item in Path('docs/csv-rows').iterdir():
            if item.is_file() and item.name!='.DS_Store':
                assert z.read('csv-rows/'+item.name)==item.read_bytes()
        assert z.read('csv-rows/LICENSE')==Path('LICENSE').read_bytes()
        assert (Path('ship/offline/Workroom/downloads/csv-rows.zip').read_bytes()==
                (downloads/'csv-rows.zip').read_bytes())
    with ZipFile(downloads/'caption-order.zip') as z:
        base='caption-order/'
        for item in Path('docs/caption-order').rglob('*'):
            if item.is_file() and item.name!='.DS_Store':
                assert z.read(base+item.relative_to('docs/caption-order').as_posix())==item.read_bytes()
        for name in ['room-label.srt','room-label.vtt','room-label.ass','line-breaks.ass']:
            text=z.read(base+'samples/'+name).decode('utf-8')
            if name.startswith('room-label'):
                assert text.count('B-204')==3 and text.count(chr(0x200f))==1
                assert text.count(chr(0x2067))==text.count(chr(0x2069))==1
            else:
                assert text.count('\\N')==2
        assert (Path('ship/offline/Workroom/downloads/caption-order.zip').read_bytes()==
                (downloads/'caption-order.zip').read_bytes())
    with ZipFile(downloads/'workroom-skills.zip') as z:
        slots={n.split('/')[0] for n in z.namelist() if n.endswith('/SKILL.md')}
        assert slots=={d.name for d in Path('ship/skills').iterdir()}
    with tempfile.TemporaryDirectory() as temp:
        with ZipFile(downloads/'local-lab.zip') as bundle:
            bundle.extractall(temp)
        trial=Path(temp)/'local-lab'
        for name in ['team-smollm2.json','team-qwen.json','hotel-test.json']:
            assert (trial/name).read_bytes()==(public/name).read_bytes()
        for name in ['check.py','study.py','second_set.py']:
            assert (trial/name).read_bytes()==(Path('ship/skills/check-local-ai/scripts')/name).read_bytes()
        run(['python3','-B','tests/hotel_study.py',str(trial)])
        with ZipFile(downloads/'templates.zip') as templates:
            templates.extractall(temp)
        work=Path(temp)/'templates'
        assert json.loads(run(['python3',work/'compare.py',work/'costs.csv']))['change']=='22.00'
        assert json.loads(run(['python3',work/'check-site.py',work/'site','--base','/demo/']))['problems']==[]
    print(len(sums),'archives verified. Running each tool skill…',flush=True)
    with ThreadPoolExecutor(max_workers=4) as pool:
        tested=sum(pool.map(check_tool,sorted(slots)))
    assert tested+4==len(slots)
    print(len(slots),'skill ZIPs match source.',tested,'Node tools passed sample and stdin tests.')
