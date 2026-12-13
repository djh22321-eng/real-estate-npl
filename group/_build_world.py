#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""🌍 /group/ 세계전도 — Natural Earth 110m(ceo/geo/world-110m.json)를 메르카토르로 투영해
   인라인 SVG 육지 path 문자열을 만듭니다. 결과: group/_world_path.txt (한 줄 path d)"""
import json
import math

SRC = '/workspace/work/llano-repo/ceo/geo/world-110m.json'
OUT = '/workspace/work/llano-repo/group/_world_path.txt'

W, H = 1000.0, 560.0
LAT_MAX = 80.0
LAT_MIN = -56.0


def merc(lat):
    lat = max(LAT_MIN, min(LAT_MAX, lat))
    r = math.radians(lat)
    return math.log(math.tan(math.pi / 4 + r / 2))


Y0, Y1 = merc(LAT_MAX), merc(LAT_MIN)


def proj(lon, lat):
    x = (lon + 180.0) / 360.0 * W
    y = (merc(lat) - Y0) / (Y1 - Y0) * H
    return x, y


def ring_area(pts):
    s = 0.0
    for i in range(len(pts) - 1):
        x1, y1 = pts[i]
        x2, y2 = pts[i + 1]
        s += x1 * y2 - x2 * y1
    return abs(s) / 2.0


def simplify(pts, tol):
    """Ramer–Douglas–Peucker (닫힌 고리 유지)"""
    if len(pts) < 4:
        return pts
    closed = pts[0] == pts[-1]
    if closed:
        pts = pts[:-1]          # 첫 점=끝 점이면 직선거리 기준이 0이 되어 단순화가 깨집니다
    if len(pts) < 3:
        return pts

    def rdp(p, a, b):
        dmax, idx = 0.0, 0
        ax, ay = a
        bx, by = b
        dx, dy = bx - ax, by - ay
        den = math.hypot(dx, dy) or 1e-9
        for i in range(1, len(p) - 1):
            px, py = p[i]
            d = abs(dy * px - dx * py + bx * ay - by * ax) / den
            if d > dmax:
                dmax, idx = d, i
        if dmax > tol:
            left = rdp(p[:idx + 1], a, p[idx])
            right = rdp(p[idx:], p[idx], b)
            return left[:-1] + right
        return [a, b]

    res = rdp(pts, pts[0], pts[-1])
    if closed and res and res[0] != res[-1]:
        res = res + [res[0]]
    return res


def main():
    d = json.load(open(SRC, encoding='utf-8'))
    out = []
    small = 0
    for f in d['features']:
        g = f['geometry']
        if not g:
            continue
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        for poly in polys:
            for ri, ring in enumerate(poly):
                pts = [proj(c[0], c[1]) for c in ring]
                if len(pts) < 3:
                    continue
                if ring_area(pts) < 12.0:          # 아주 작은 섬은 생략
                    small += 1
                    continue
                pts = simplify(pts, 0.55)
                if len(pts) < 3:
                    continue
                seg = 'M' + ' '.join('%.1f,%.1f' % (x, y) for x, y in pts) + 'Z'
                out.append(seg)
    path = ''.join(out)
    open(OUT, 'w', encoding='utf-8').write(path)
    print('rings', len(out), 'small skipped', small, 'chars', len(path))


if __name__ == '__main__':
    main()
