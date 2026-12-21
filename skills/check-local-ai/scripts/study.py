"""Repeat two local, synthetic routing tests. Requires an installed Ollama model."""
import argparse
import json
from pathlib import Path
from check import MODEL, LABELS, CASES, local_model, trial, request
from second_set import explained, CASES as SECOND

# Use the same order as the original lab for the first and reverse columns.
F, R = LABELS, LABELS[::-1]
ORDERS = [('first', F, F), ('prompt', R, F), ('reverse', R, R), ('schema', F, R)]
DESCRIPTIONS = [('first', F, F), ('prompt', R, F), ('explainedReverse', R, F), ('explained', F, F)]


def run(port, model, examples, configs):
    rows = [dict(message=m, expected=t) for m, t in examples]
    order = [(i, *configs[(i+j) % 4]) for i in range(len(rows)) for j in range(4)]
    for target, sequence in [('answers', order), ('repeat', reversed(order))]:
        for i, name, words, allowed in sequence:
            msg = rows[i]['message']
            prompt = explained(msg, words) if name.startswith('explained') else None
            answers = rows[i].setdefault(target, {})
            answers[name] = trial(port, msg, words, model, allowed, prompt)
        print(f'{len(order)} replies requested for {target}.')
    return rows


def collect(port, model):
    version = request(port, '/api/version')['version']
    local = next((m for m in request(port, '/api/tags')['models']
                  if local_model(m) and m['name'].casefold()==model.casefold()), None)
    if not local:
        raise ValueError('Choose an installed local model from ollama list.')
    return dict(model=local['name'], digest=local['digest'], ollama=version,
                order=LABELS, isolate=run(port, model, CASES, ORDERS),
                compare=run(port, model, SECOND, DESCRIPTIONS))


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model',default=MODEL,help='Exact local tag from ollama list')
    parser.add_argument('--port',type=int,default=11434,help='Local Ollama port')
    parser.add_argument('--save',type=Path,required=True,help='New report file')
    parser.add_argument('--run',action='store_true',required=True,help='Run 256 synthetic requests locally')
    args=parser.parse_args()
    if not 1<=args.port<=65535 or args.save.exists():
        parser.error('Choose a valid port and an unused file name.')
    try:
        report=collect(args.port,args.model)
        with args.save.open('x',encoding='utf-8') as f:
            json.dump(report,f,indent=2)
            f.write('\n')
        print('Report saved. Compare the two rounds in the Workroom Local Lab.')
    except (ValueError, OSError, TypeError, KeyError) as exc:
        parser.exit(1, 'Check the local server, model and output file. '+str(exc)+'\n')


if __name__=='__main__':
    main()
