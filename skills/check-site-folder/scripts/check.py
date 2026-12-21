"""Check links inside a static output folder. No browser or network needed."""
from argparse import ArgumentParser
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote, quote
import json
import os
import re
import sys

class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links=[]
        self.anchors=set()
        self.base=None
    def handle_starttag(self,tag,pairs):
        attrs=dict(pairs)
        if attrs.get('id'): self.anchors.add(attrs['id'])
        if tag=='a' and attrs.get('name'): self.anchors.add(attrs['name'])
        if tag=='base':
            if self.base is None:self.base=attrs.get('href')
            return
        for attr in ('src','href','poster'):
            if attrs.get(attr):self.links.append((self.getpos()[0],attrs[attr]))

def scan(root,base='/'):
    root=Path(root)
    if not root.is_dir() or root.is_symlink(): raise ValueError('Choose a static output folder.')
    if not re.fullmatch(r'/(?:[A-Za-z0-9_.~-]+/)*',base) or set(base.split('/')) & {'.','..'}:
        raise ValueError('Use / or a project path like /demo/ with both slashes.')
    files=set()
    docs={}
    problems=[]
    skipped=0
    size=0
    def fail(error): raise ValueError('Cannot read part of this folder. Check local permissions.')
    for location,dirs,names in os.walk(root,onerror=fail):
        here=Path(location)
        dirs[:]=sorted(d for d in dirs if not d.startswith('.') and d!='node_modules' and not (here/d).is_symlink())
        for name in sorted(names):
            file=here/name
            if name.startswith('.') or file.is_symlink() or not file.is_file(): continue
            key=file.relative_to(root).as_posix()
            files.add(key)
            if len(files)>20000: raise ValueError('Choose only the static output folder, up to 20,000 files.')
            if name.lower().endswith(('.html','.htm')):
                size+=file.stat().st_size
                if size>32_000_000: raise ValueError('Choose a smaller folder with up to 32 MB of HTML.')
                doc=Document()
                doc.feed(file.read_text(encoding='utf-8-sig'))
                doc.close()
                docs[key]=doc
    if 'index.html' not in files: problems.append(['.',0,'Missing index.html at the top level','index.html'])
    folded={f.casefold():f for f in sorted(files)}
    for source,doc in docs.items():
        here='https://site.invalid'+base+quote(source,safe='/')
        try: start=urljoin(here,doc.base) if doc.base else here
        except ValueError:
            problems.append([source,0,'Invalid base URL',''])
            continue
        for line,raw in doc.links:
            try:
                link=urlsplit(urljoin(start,raw.strip()))
                if link.scheme!='https' or link.netloc!='site.invalid':
                    skipped+=1
                    continue
                path=unquote(link.path,errors='strict')
                fragment=unquote(link.fragment,errors='strict')
            except (ValueError,UnicodeError):
                problems.append([source,line,'Invalid URL',''])
                continue
            if not path.startswith(base) or '..' in path.split('/') or '\\' in path:
                problems.append([source,line,'Outside the project path',path])
                continue
            target=path[len(base):]
            if not target or target.endswith('/'): target+='index.html'
            if target not in files and target+'/index.html' in files: target+='/index.html'
            if target not in files:
                similar=folded.get(target.casefold())
                problems.append([source,line,'Check capital letters' if similar else 'Missing local target',target])
            elif fragment and target in docs and fragment not in docs[target].anchors and not fragment.startswith(':~:text='):
                problems.append([source,line,'Missing section link',target])
    return {'base':base,'pages':len(docs),'excluded_links':skipped,'problems':problems}

if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('folder')
    parser.add_argument('--base',default='/')
    args=parser.parse_args()
    try:
        result=scan(args.folder,args.base)
        print(json.dumps(result,indent=2))
        sys.exit(1 if result['problems'] else 0)
    except (ValueError,OSError) as error:
        sys.exit(str(error) if type(error) is ValueError else 'Check the folder permissions and UTF-8 encoding.')
