"""Compare two period totals per service. Only reads the supplied CSV."""
import csv
import json
import re
import sys
from decimal import Decimal
from pathlib import Path

def money(value):
    return format(value.quantize(Decimal('0.01')),'f') if value == round(value,2) else format(value.normalize(),'f')

def compare(stream):
    table=csv.reader(stream, strict=True)
    if [s.strip().lower() for s in next(table,[])]!=['service','previous','current','currency']:
        raise ValueError("Use four columns in order: service, previous, current, currency.")
    seen=set()
    costs=[]
    currency=None
    for cells in table:
        if not cells: continue
        line=table.line_num
        if len(cells)!=4: raise ValueError(f'Line {line} needs four columns.')
        service,before,after,code=[s.strip() for s in cells]
        if not service or len(service)>120 or not service.isprintable():
            raise ValueError(f'Check the service name on line {line}.')
        if service.casefold() in seen or service.casefold() in ('grand total','total','subtotal','all services'):
            raise ValueError(f'Check line {line} for a duplicate service or a total row.')
        if not re.fullmatch('[A-Z]{3}',code) or (currency and code!=currency):
            raise ValueError(f'Use one three-letter currency in capital letters. Check line {line}.')
        if any(not re.fullmatch(r'-?[0-9]{1,12}(?:\.[0-9]{1,6})?',s) for s in (before,after)):
            raise ValueError(f'Use plain amounts with up to six decimals on line {line}. Fill a confirmed zero with 0.')
        seen.add(service.casefold())
        currency=code
        a,b=Decimal(before),Decimal(after)
        costs.append((b-a,service,a,b))
        if len(costs)>5000: raise ValueError('Use up to 5,000 service rows per file.')
    if not costs: raise ValueError('Include at least one service.')
    old=sum(c[2] for c in costs)
    new=sum(c[3] for c in costs)
    rows=[]
    for delta,name,a,b in sorted(costs,key=lambda c:-abs(c[0])):
        status='unchanged' if a==b else 'from zero' if a==0 else 'to zero' if b==0 else 'increase' if delta>0 else 'decrease'
        rows.append(dict(service=name,previous=money(a),current=money(b),change=money(delta),status=status))
    return dict(currency=currency,previous=money(old),current=money(new),change=money(new-old),services=rows)

if __name__=='__main__':
    if len(sys.argv)!=2: sys.exit('Give the path to one CSV. See assets/costs.csv for the layout.')
    try:
        path=Path(sys.argv[1])
        if not path.is_file() or path.stat().st_size>2_000_000: sys.exit('Use one CSV file under 2 MB.')
        with path.open(encoding='utf-8-sig',newline='') as stream:
            print(json.dumps(compare(stream),ensure_ascii=False,indent=2))
    except OSError: sys.exit('Could not open the CSV. Check the file name.')
    except (UnicodeError,csv.Error): sys.exit('Save the table as a UTF-8 CSV and check the quotes.')
    except ValueError as error: sys.exit(str(error))
