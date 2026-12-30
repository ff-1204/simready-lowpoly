# 사용: python meshx.py  : names/items.csv의 물건(GLB)을 레조나이트 모양 파일(.meshx)로 바꾸고 resonite/list.txt를 만든다
# 바뀐 물건만 다시 바꾸고, 지워진 물건의 파일은 지운다. 표준 라이브러리만 쓴다.
import csv, hashlib, json, lzma, os, struct, sys
from concurrent.futures import ProcessPoolExecutor
OUT, VER = 'resonite/mesh', '2'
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
    P, Q, C, subs = [], [], [], []
    for p in J['meshes'][0]['primitives']:
        pos = [(-(x[0] * S[0] + T[0]), x[1] * S[1] + T[1], x[2] * S[2] + T[2]) for x in read(p['attributes']['POSITION'])]; col = read(p['attributes']['COLOR_0']); ix = read(p['indices']); start = len(P) // 3
        for k in range(0, len(ix), 3):
            t = (ix[k], ix[k + 2], ix[k + 1]); a, b, c = (pos[i] for i in t); u = [b[i] - a[i] for i in range(3)]; w = [c[i] - a[i] for i in range(3)]
            q = (u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]); l = (q[0] ** 2 + q[1] ** 2 + q[2] ** 2) ** .5 or 1
            for i in t: P.extend(pos[i]); Q.extend(x / l for x in q); C.extend(col[i][:3]); C.append(1)
        subs.append(range(start, len(P) // 3))
    body = trim(P, 14) + trim(Q, 9) + struct.pack('<%df' % len(C), *C)
    for s in subs: body += b'\x09Triangles' + varint(len(s) // 3) + struct.pack('<%dI' % len(s), *s)
    z = bytearray(lzma.compress(body, format=lzma.FORMAT_ALONE, filters=[{'id': lzma.FILTER_LZMA1, 'preset': 9, 'dict_size': 1 << 20}])); z[5:13] = struct.pack('<qq', len(body), len(z) - 13)
    return b'\x05MeshX' + struct.pack('<II', 8, 5) + varint(len(P) // 3) + varint(len(subs)) + b'\0\0\0' + b'\x06Linear' + b'\x02' + bytes(z)

def job(r):
    src = f"lowpoly/{r['group']}/{r['asset']}.glb"; h = hashlib.sha1(VER.encode() + open(src, 'rb').read()).hexdigest()[:10]; dst = f"{OUT}/{r['asset']}.meshx"
    if OLD.get(r['asset']) == h and os.path.exists(dst): return r['asset'], h, os.path.getsize(dst), 0
    b = convert(src); open(dst, 'wb').write(b); return r['asset'], h, len(b), 1

def load(p): return json.load(open(p, encoding='utf8')) if os.path.exists(p) else {}
OLD = load('resonite/state.json')
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); rows = list(csv.DictReader(open('names/items.csv', encoding='utf8')))
    if len(sys.argv) > 1: rows = [r for r in rows if r['asset'] in sys.argv[1:]]
    with ProcessPoolExecutor() as ex: res = list(ex.map(job, rows, chunksize=16))
    keep = {a + '.meshx' for a, *_ in res}; gone = [f for f in os.listdir(OUT) if f not in keep]
    for f in gone: os.remove(f'{OUT}/{f}')
    json.dump({a: h for a, h, *_ in res}, open('resonite/state.json', 'w', newline='\n'), indent=0)
    size = {a: s for a, _, s, _ in res}; out = []
    for r in rows:
        kw = ' '.join([r['asset'], r['ko'], r['en'], r['ja'], r['keywords']]).lower().replace('|', ' ')
        kb = size[r['asset']]; out.append('|'.join([r['asset'], r['group'], r['ko'], r['en'], r['ja'], f"{int(r['triangles']):,}", f"{max(1, round(kb / 1024)):,} KB" if kb < 1048576 else f"{kb / 1048576:.1f} MB", r['materials'], kw]))
    # 첫 줄은 모양 파일이 올라간 커밋. 게임에서 꺼낸 물건은 이 커밋의 파일을 써서, 나중에 저장소에서 지워져도 그대로 남는다
    c = open('resonite/commit.txt').read().strip() if os.path.exists('resonite/commit.txt') else ''
    open('resonite/list.txt', 'w', encoding='utf8', newline='\n').write(c + '\n' + '\n'.join(out) + '\n')
    print(f'{len(rows)}개, 바꿈 {sum(x[3] for x in res)}, 지움 {len(gone)}, 모두 {sum(size.values()) / 1e6:.1f} MB')
