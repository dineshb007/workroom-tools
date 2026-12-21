"""Check a local Ollama installation. Only --test sends the built-in fictional requests."""
import argparse
import http.client
import json
import sys

MODEL = 'smollm2:135m-instruct-q4_K_M'
LABELS = ['Bookings', 'Housekeeping', 'Maintenance', 'Review']
CASES = [
    ('Can you move my arrival from Friday to Sunday?', 'Bookings'),
    ('Please bring two clean towels to the room.', 'Housekeeping'),
    ('The air conditioning unit is dripping onto the carpet.', 'Maintenance'),
    ('Please call me about my visit.', 'Review'),
    ('We need an extra night on our reservation.', 'Bookings'),
    ('Can you replace the bed linen this afternoon?', 'Housekeeping'),
    ('Our bedside lamp will not switch on.', 'Maintenance'),
    ('Could you please help?', 'Review'),
    ('Do you have two rooms available for next week?', 'Bookings'),
    ('Please clean our room after lunch.', 'Housekeeping'),
    ('The bathroom tap will not turn off.', 'Maintenance'),
    ('I have a question about the hotel.', 'Review'),
]

def request(port, path, payload=None):
    # A direct loopback connection avoids environment proxies. Never follow redirects.
    con = http.client.HTTPConnection('127.0.0.1', port, timeout=60)
    try:
        body = json.dumps(payload) if payload is not None else None
        con.request('POST' if body else 'GET', path, body, {'Content-Type':'application/json'})
        res = con.getresponse()
        if res.status != 200:
            raise ValueError(f'Ollama returned HTTP {res.status}. Check the version and model in the app.')
        data = res.read(2_000_001)
        if len(data)>2_000_000:
            raise ValueError('Unexpectedly large response. Check the port.')
        return json.loads(data)
    finally:
        con.close()

def trial(port, message, order, model=MODEL, allowed=None, prompt=None):
    prompt = prompt or ('Route one hotel request to a team. Use Review if the request is unclear. '
              'Choose from ' + ', '.join(order) + '. Reply as JSON with one key called team.\n'
              'Request: ' + message)
    schema = {'type':'object','properties':{'team':{'type':'string','enum':order if allowed is None else allowed}},
              'required':['team'],'additionalProperties':False}
    result = request(port,'/api/generate',{
        'model':model, 'stream':False, 'format':schema, 'prompt':prompt,
        'options':{'temperature':0, 'seed':7, 'num_ctx':2048, 'num_predict':48},
        'keep_alive':'1m',
    })
    try:
        obj = json.loads(result['response'])
        if result.get('done') and isinstance(obj,dict) and list(obj)==['team'] and obj['team'] in order:
            return obj['team']
    except (KeyError, TypeError, ValueError):
        pass
    return None

def metrics(rows):
    return {
        'requests': len(rows),
        'valid_outputs': sum(r[k] in LABELS for r in rows for k in ('first','reverse')),
        'first_correct': sum(r['first']==r['expected'] for r in rows),
        'reverse_correct': sum(r['reverse']==r['expected'] for r in rows),
        'changed': sum(r['first']!=r['reverse'] for r in rows),
        'both_correct': sum(r['first']==r['reverse']==r['expected'] for r in rows),
    }

def local_model(item):
    name=item.get('name','').casefold()
    return (name and not item.get('remote_host') and not item.get('remote_model')
            and not name.endswith(('-cloud',':cloud')) and not name.startswith('cloud/'))

def context_check(port, model, planned):
    """Inspect only the current local runner. Never load a model or submit a chat."""
    active = request(port, '/api/ps')['models']
    if not isinstance(active, list) or any(not isinstance(m, dict) or
            not isinstance(m.get('name'), str) or not m['name'] for m in active):
        raise ValueError('Unexpected running model list. Check the port and Ollama version.')
    matches = [m for m in active if local_model(m) and m['name'].casefold() == model.casefold()]
    if not matches:
        print('No matching local model is running. Check the full tag in ollama ps. No model was started.', file=sys.stderr)
        return 3
    if len(matches) != 1:
        raise ValueError('More than one running model matches this tag. Check ollama ps.')
    loaded = matches[0].get('context_length')
    if type(loaded) is not int or loaded < 1:
        raise ValueError('No usable context length in the reply. Check the CONTEXT column in ollama ps.')
    print(f'Loaded context {loaded} tokens. Planned {planned} tokens.')
    if planned > loaded:
        print(f'Short by {planned-loaded} tokens. Try a smaller attachment or a shorter chat.')
        return 4
    print(f'{loaded-planned} tokens spare in this estimate. Include instructions and the reply in your total.')
    return 0

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,help='Local port. Defaults to 11434 for Ollama and 1234 for LM Studio.')
    parser.add_argument('--lm-studio',action='store_true',help='Check the local LM Studio server and report the number of available models.')
    parser.add_argument('--model',default=MODEL,help='Exact tag from ollama list. Only choose a verified local text model.')
    parser.add_argument('--save',help='Save the test report as a new JSON file. Never overwrites an existing file.')
    parser.add_argument('--test',action='store_true',help='Run 12 invented messages twice. No downloads.')
    parser.add_argument('--context',type=int,metavar='TOKENS',help='Compare a planned total with the running Ollama model. Read only.')
    args=parser.parse_args()
    if args.port is None: args.port=1234 if args.lm_studio else 11434
    if not 1<=args.port<=65535:
        parser.error('Choose a port from 1 to 65535.')
    if args.save and not args.test:
        parser.error('--save needs --test.')
    if args.context is not None:
        if args.lm_studio or args.test or args.context<1 or not args.model.strip():
            parser.error('Use --context with a positive token total and an Ollama tag. Leave out --test and --lm-studio.')
        return context_check(args.port, args.model, args.context)
    if args.lm_studio:
        if args.test or args.model!=MODEL: parser.error('LM Studio supports the connection check only.')
        models=request(args.port,'/api/v1/models')['models']
        print(f'LM Studio answered. {len(models)} models listed. This checks the server only.')
        return 0
    version=request(args.port,'/api/version')['version']
    models=request(args.port,'/api/tags')['models']
    local=next((m for m in models if local_model(m) and m['name'].casefold()==args.model.casefold()),None)
    if not local:
        print(f'Ollama {version} answered. {len(models)} models listed. The requested local model is missing.',file=sys.stderr)
        print('Use --model with an exact local text model tag from ollama list.',file=sys.stderr)
        if args.model==MODEL: print(f'To add the starter model by choice, run ollama pull {MODEL} (about 105 MB).',file=sys.stderr)
        return 2
    if not args.test:
        print(f'Ollama {version} answered. {args.model} is listed. Add --test to check its replies.')
        return 0
    rows=[]
    for number,(text,label) in enumerate(CASES,1):
        print(f'Checking example {number} of {len(CASES)}',file=sys.stderr)
        rows.append({'message':text,'expected':label,'first':trial(args.port,text,LABELS,args.model),
                     'reverse':trial(args.port,text,LABELS[::-1],args.model)})
    report=json.dumps({'ollama':version,'model':args.model,'digest':local['digest'],
                       'order':LABELS,'summary':metrics(rows),'rows':rows},indent=2)
    if args.save:
        try:
            with open(args.save,'x',encoding='utf-8') as out: out.write(report+'\n')
        except FileExistsError: sys.exit('That file already exists. Choose another name.')
        except OSError: sys.exit('Cannot write that report. Check the folder and file name.')
        result=metrics(rows)
        print(f"Report saved. Both orders correct on {result['both_correct']}/{len(rows)}. Changed answers on {result['changed']}/{len(rows)}.")
    else:
        print(report)
    return 0

if __name__=='__main__':
    try:
        sys.exit(main())
    except (OSError,http.client.HTTPException):
        sys.exit('No reply from the local model server. Start the server, check the port and try again.')
    except (ValueError,KeyError,TypeError,AttributeError) as e:
        sys.exit(str(e) if type(e) is ValueError else 'Unexpected local reply. Check the port and Ollama version.')
