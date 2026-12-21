"""Replay the two recorded studies against the downloaded scripts without a model."""
import json
import sys
from pathlib import Path
from unittest.mock import patch

root=Path(sys.argv[1]).resolve()
sys.path.insert(0,str(root))
import check
import study

labels=['Bookings','Housekeeping','Maintenance','Review']
configs={
 'isolate':['first','prompt','reverse','schema'],
 'compare':['first','prompt','explainedReverse','explained'],
}

def replay(report):
    model=report['model']
    queue=[]
    for stage, names in configs.items():
        rows=report[stage]
        assert len(rows)==(12 if stage=='isolate' else 20)
        for batch in ('answers','repeat'):
            indices=range(4*len(rows))
            for n in indices if batch=='answers' else reversed(indices):
                i,j=divmod(n,4)
                name=names[(i+j)%4]
                row=rows[i]
                queue.append((row,name,row[batch][name]))
    assert len(queue)==256

    def local(port,path,body=None):
        assert port==11434
        if path=='/api/version':
            return {'version':report['ollama']}
        if path=='/api/tags':
            return {'models':[{'name':model,'digest':report['digest']}]}
        assert path=='/api/generate' and body['model']==model
        row,name,answer=queue.pop(0)
        assert body['prompt'].endswith('Request: '+row['message'])
        assert body['options']==dict(temperature=0,seed=7,num_ctx=2048,num_predict=48)
        words=labels[::-1] if name in ('prompt','reverse','explainedReverse') else labels
        allowed=labels[::-1] if name in ('reverse','schema') else labels
        assert body['format']['properties']['team']['enum']==allowed
        prompt=body['prompt']
        if name.startswith('explained'):
            assert [ln.split(' = ')[0] for ln in prompt.splitlines() if ' = ' in ln]==words
        else:
            assert 'Choose from '+', '.join(words)+'.' in prompt
        assert answer in labels
        return {'done':True,'response':json.dumps({'team':answer})}

    with patch('check.request',local),patch('study.request',local):
        assert study.collect(11434,model)==report and not queue

    def compare(key):
        return sum(r['answers']['first']!=r['answers'][key] for r in report['isolate'])

    def votes(a,b):
        rows=[r for r in report['compare'] if r['answers'][a]==r['answers'][b] and r['answers'][a] in labels[:3]]
        return len(rows),sum(r['answers'][a]!=r['expected'] for r in rows)

    assert all(r['answers']==r['repeat'] for stage in configs for r in report[stage])
    return ([compare(k) for k in ['prompt','schema','reverse']],votes('first','prompt'),votes('explained','explainedReverse'))

for name,expected in [('smollm2',([9,0,9],(1,0),(1,1))),('qwen',([12,0,12],(0,0),(0,0)))]:
    report=json.loads((root/f'team-{name}.json').read_text())
    assert replay(report)==expected
    if name=='smollm2':
        old=json.loads((root/'hotel-test.json').read_text())
        assert old['digest']==report['digest']
        for before,after in zip(old['rows'],report['isolate'],strict=True):
            assert before['first']==after['answers']['first']
            assert before['reverse']==after['answers']['reverse']
            assert before['message']==after['message'] and before['expected']==after['expected']
assert not check.local_model({'name':'test-cloud'})
assert not check.local_model({'name':'test','remote_host':'remote'})
print('Both reports verified against all 512 structured requests. No model or network needed.')
