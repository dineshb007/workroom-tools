"""Replay the two recorded studies against the downloaded scripts without a model."""
import json
import sys
from contextlib import redirect_stdout, redirect_stderr
from io import StringIO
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

def context_case(models, expected, phrase):
    stream=StringIO()
    args=['check.py','--context','3072','--port','11435','--model','demo:Q4']
    with patch('check.request',return_value={'models':models}) as get, patch('sys.argv',args), redirect_stdout(stream), redirect_stderr(stream):
        try:
            code=check.main()
        except ValueError as error:
            print(error)
            code=1
        get.assert_called_once_with(11435,'/api/ps')
    assert code==expected and phrase in stream.getvalue(),stream.getvalue()
    assert 'private-tag' not in stream.getvalue()

def loaded(n):
    return {'name':'demo:q4','context_length':n}

context_case([],3,'No matching')
context_case([{'name':'private-tag','context_length':10000}],3,'No matching')
context_case([dict(loaded(4096),remote_host='example.invalid')],3,'No matching')
context_case([loaded(2048)],4,'Short by 1024')
context_case([loaded(3072)],0,'0 tokens spare')
context_case([loaded(4096)],0,'1024 tokens spare')
context_case([loaded(1024),loaded(2048)],1,'More than one')
context_case([{'name':'demo:q4'}],1,'No usable context')
context_case([{'name':None}],1,'Unexpected running')
for bad in (None,'8192',0,-5,True,1.5):
    context_case([loaded(bad)],1,'No usable context')
for bad in (['0'],['-1'],['3072','--test'],['3072','--lm-studio'],['3072','--save','test.txt']):
    with patch('check.request') as get, patch('sys.argv',['check.py','--context',*bad]), redirect_stderr(StringIO()):
        try:
            check.main()
            raise AssertionError('The invalid combination should stop before a connection.')
        except SystemExit as error:
            assert error.code==2
        get.assert_not_called()
print('20 read-only context checks passed.')
print('Both reports verified against all 512 structured requests. No model or network needed.')
