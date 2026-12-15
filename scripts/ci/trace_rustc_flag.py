"""Diagnostic ONLY: record original PC after transformed rustc unreachable flag1.
Sites must come from wasmparser instruction scan of SHA-allowlisted input.
Adds mutable global19, leaves original flag9 and control flow unchanged.
"""
import hashlib
import json
import sys
from pathlib import Path
from extract_wasm_functions import read_uleb, uleb
from patch_rustc_thread_flag import SOURCE_SHA


def sleb(value):
    out=bytearray()
    while True:
        b=value & 127
        value >>= 7
        done=(value==0 and not b & 64) or (value==-1 and b & 64)
        out.append(b if done else b|128)
        if done:
            return bytes(out)


def instrument(data, sites, expected_globals=19, flag_global=9):
    offsets={x['afterOffset']:x for x in sites}
    if len(offsets)!=len(sites):
        raise ValueError('duplicate sites')
    out=bytearray(data[:8]);pos=8;used=set();appended=False
    while pos<len(data):
        kind=data[pos];size,start=read_uleb(data,pos+1);end=start+size
        if kind==6:
            count,cursor=read_uleb(data,start)
            if count!=expected_globals:
                raise ValueError('unexpected global count')
            payload=uleb(count+1)+data[cursor:end]+b'\x7f\x01\x41\x00\x0b'
            out.extend(bytes([kind])+uleb(len(payload))+payload);appended=True
        elif kind==10:
            count,cursor=read_uleb(data,start);payload=bytearray(uleb(count))
            ordered=sorted(offsets);idx=0
            for _ in range(count):
                length,body=read_uleb(data,cursor);cursor=body+length;parts=[];last=body
                while idx<len(ordered) and ordered[idx]<=cursor:
                    offset=ordered[idx];site=offsets[offset]
                    if offset<body or data[site['constantOffset']:offset]!=b'\x41\x01\x24'+uleb(flag_global):
                        raise ValueError('site bytes mismatch')
                    parts.extend([data[last:offset],b'\x41'+sleb(site['constantOffset'])+b'\x24'+uleb(expected_globals)])
                    used.add(offset);last=offset;idx+=1
                parts.append(data[last:cursor]);replacement=b''.join(parts)
                payload.extend(uleb(len(replacement)));payload.extend(replacement)
            if cursor!=end:raise ValueError('code length mismatch')
            out.extend(bytes([kind])+uleb(len(payload))+payload)
        else:
            out.extend(data[pos:end])
        pos=end
    if not appended or used!=set(offsets):raise ValueError('unapplied sites/globals')
    return bytes(out)


if __name__=='__main__':
    source,sites_path,output=map(Path,sys.argv[1:])
    if output.exists() or output.with_suffix('.trace.json').exists():raise ValueError('refusing overwrite')
    data=source.read_bytes()
    if hashlib.sha256(data).hexdigest()!=SOURCE_SHA:raise ValueError('wrong core')
    sites=json.loads(sites_path.read_text());result=instrument(data,sites)
    output.write_bytes(result)
    output.with_suffix('.trace.json').write_text(json.dumps({'sourceSha256':SOURCE_SHA,'traceSha256':hashlib.sha256(result).hexdigest(),'sites':len(sites),'traceGlobal':19,'scope':'diagnostic transformed unreachable PC, last executed per worker, flag semantics unchanged'},indent=2)+'\n')
