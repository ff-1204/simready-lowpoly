# 사용: python meshx.py  : names/items.csv의 물건(GLB)을 레조나이트 모양 파일(.meshx)로 바꾸고 resonite/list.txt를 만든다
# 바뀐 물건만 다시 바꾸고, 지워진 물건의 파일은 지운다. 표준 라이브러리만 쓴다.
import csv, hashlib, json, lzma, os, re, struct, sys
from concurrent.futures import ProcessPoolExecutor
OUT, VER = 'resonite/mesh', '3'
FMT = {5121: ('B', 255), 5122: ('h', 32767), 5123: ('H', 65535), 5125: ('I', 1), 5126: ('f', 1)}
N = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}

def varint(n):
    b = bytearray()
    while n > 127: b.append(n & 127 | 128); n >>= 7
    b.append(n); return bytes(b)

def trim(vals, bits):
    # 눈에 안 보이는 아래 자리를 지워서 압축이 잘 되게 한다
    raw = struct.unpack('<%dI' % len(vals), struct.pack('<%df' % len(vals), *vals)); half, mask = 1 << (22 - bits), (0xFFFFFFFF << (23 - bits)) & 0xFFFFFFFF
    return struct.pack('<%dI' % len(raw), *[(r + half) & mask if r & 0x7FFFFFFF else 0 for r in raw])

def convert(path):
    d = open(path, 'rb').read(); n = struct.unpack_from('<I', d, 12)[0]; J = json.loads(d[20:20 + n]); base = 28 + n
    nd = J['nodes'][J['scenes'][J.get('scene', 0)]['nodes'][0]]; T, S = nd.get('translation', [0, 0, 0]), nd.get('scale', [1, 1, 1])
    if len(J['nodes']) != 1 or 'rotation' in nd or 'matrix' in nd: raise ValueError('지원하지 않는 배치: ' + path)
    def read(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; f, m = FMT[a['componentType']]; c = N[a['type']]; z = struct.calcsize(f) * c
        o, st, m = base + v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride') or z, m if a.get('normalized') else 1
        r = [struct.unpack_from('<%d%s' % (c, f), d, o + k * st) for k in range(a['count'])]
        return [x[0] for x in r] if c == 1 else [tuple(y / m for y in x) for x in r]
    P, Q, C, subs = [], [], [], [[], [], []]  # 조각 순서는 늘 무광, 금속, 유리
    for p in J['meshes'][0]['primitives']:
        pos = [(-(x[0] * S[0] + T[0]), x[1] * S[1] + T[1], x[2] * S[2] + T[2]) for x in read(p['attributes']['POSITION'])]; col = read(p['attributes']['COLOR_0']); ix = read(p['indices']); start = len(P) // 3; m = J['materials'][p['material']]; kind = 2 if m.get('alphaMode') == 'BLEND' else 1 if m['pbrMetallicRoughness'].get('metallicFactor', 1) > .5 else 0
        for k in range(0, len(ix), 3):
            t = (ix[k], ix[k + 2], ix[k + 1]); a, b, c = (pos[i] for i in t); u = [b[i] - a[i] for i in range(3)]; w = [c[i] - a[i] for i in range(3)]
            q = (u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]); l = (q[0] ** 2 + q[1] ** 2 + q[2] ** 2) ** .5 or 1
            for i in t: P.extend(pos[i]); Q.extend(x / l for x in q); C.extend(col[i][:3]); C.append(col[i][3] if kind == 2 and len(col[i]) > 3 else 1)
        subs[kind].extend(range(start, len(P) // 3))
    lo, hi = [min(P[i::3]) for i in range(3)], [max(P[i::3]) for i in range(3)]
    for s in subs: s.extend([] if s else [0, 0, 0])  # 없는 재질은 보이지 않는 점 하나로 채운다
    body = trim(P, 14) + trim(Q, 9) + struct.pack('<%df' % len(C), *C)
    for s in subs: body += b'\x09Triangles' + varint(len(s) // 3) + struct.pack('<%dI' % len(s), *s)
    z = bytearray(lzma.compress(body, format=lzma.FORMAT_ALONE, filters=[{'id': lzma.FILTER_LZMA1, 'preset': 9, 'dict_size': 1 << 20}])); z[5:13] = struct.pack('<qq', len(body), len(z) - 13)
    return b'\x05MeshX' + struct.pack('<II', 8, 5) + varint(len(P) // 3) + varint(len(subs)) + b'\0\0\0' + b'\x06Linear' + b'\x02' + bytes(z), ['[' + '; '.join(f'{x:.4f}' for x in y) + ']' for y in ([(a + b) / 2 for a, b in zip(lo, hi)], [b - a for a, b in zip(lo, hi)])]

def job(r):
    src = f"lowpoly/{r['group']}/{r['asset']}.glb"; h = hashlib.sha1(VER.encode() + open(src, 'rb').read()).hexdigest()[:10]; dst = f"{OUT}/{r['asset']}.meshx"
    o = OLD.get(r['asset'])
    if o and o[0] == h and os.path.exists(dst): return r['asset'], o, os.path.getsize(dst), 0
    b, box = convert(src); open(dst, 'wb').write(b); return r['asset'], [h, *box], len(b), 1

def load(p): return json.load(open(p, encoding='utf8')) if os.path.exists(p) else {}
OLD = load('resonite/state.json')
# 띄어 쓴 한국어 이름을 붙여 써도 찾게 한다: 사무용 검정 의자 → 사무용검정 사무용의자 검정의자 사무용검정의자
def joined(ko):
    w = ko.split(' '); return dict.fromkeys([a + b for i, a in enumerate(w) for b in w[i + 1:]] + ([''.join(w)] if len(w) > 2 else []))
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); rows = list(csv.DictReader(open('names/items.csv', encoding='utf8')))
    if len(sys.argv) > 1: rows = [r for r in rows if r['asset'] in sys.argv[1:]]
    with ProcessPoolExecutor() as ex: res = list(ex.map(job, rows, chunksize=16))
    keep = {a + '.meshx' for a, *_ in res}; gone = [f for f in os.listdir(OUT) if f not in keep]
    for f in gone: os.remove(f'{OUT}/{f}')
    json.dump({a: h for a, h, *_ in res}, open('resonite/state.json', 'w', newline='\n'), indent=0, separators=(',', ':'))
    size = {a: s for a, _, s, _ in res}; box = {a: h[1:] for a, h, *_ in res}; out = []
    for r in rows:
        kw = ' '.join([r['heads'], ';', r['asset'], r['ko'], r['en'], r['ja'], r['keywords'], *joined(r['ko'])]).lower().replace('|', ' ') + ' '  # 세미콜론 앞은 무슨 물건인지 말하는 낱말, 낱말마다 뒤에 빈칸
        kb = size[r['asset']]; v = re.search(r'_([a-z]?\d+)$', r['asset']); out.append('|'.join([kw, r['asset'], r['group'], r['ko'], r['en'], r['ja'], f"{int(r['triangles']):,}", f"{max(1, round(kb / 1024)):,} KB" if kb < 1048576 else f"{kb / 1048576:.1f} MB", *box[r['asset']], v[1] if v else '']))
    # 첫 줄은 모양 파일이 올라간 커밋. 게임에서 꺼낸 물건은 이 커밋의 파일을 써서, 나중에 저장소에서 지워져도 그대로 남는다
    c = open('resonite/commit.txt').read().strip() if os.path.exists('resonite/commit.txt') else ''
    open('resonite/list.txt', 'w', encoding='utf8', newline='\n').write(c + '\n' + '\n'.join(out) + '\n')
    print(f'{len(rows)}개, 바꿈 {sum(x[3] for x in res)}, 지움 {len(gone)}, 모두 {sum(size.values()) / 1e6:.1f} MB')
