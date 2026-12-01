"""Build the Cora miniature city GLB (biophilic, Cora-themed) used by the browser deck."""

from array import array
import json
import math
from pathlib import Path
import random
import struct

root = Path(__file__).resolve().parents[1]
out = root / "city3d" / "assets" / "miniature-city.glb"
rng = random.Random(8314)
rng2 = random.Random(2026)   # all Cora additions use this, so the original layout is unchanged

palette = {
    "grass": "94B45D", "lawn": "78A54D", "road": "424D57", "white": "F1EEDF",
    "walk": "C0C6C2", "lot": "AEB6B4", "roof": "627280", "glass": "658FA9",
    "reflection": "91B6C7", "lit-glass": "658FA9", "lamp-glow": "F3E7CB",
    "trim": "E5E4D6", "blue": "96B6CB", "sand": "CFCAAF",
    "brick": "BB553C", "red": "D26A50", "amber": "EAA653", "yellow": "EBC76A",
    "mint": "8FAC89", "lavender": "A49FC2", "ink": "233B48", "wood": "71523A",
    "pine": "2D715B", "pineLight": "41896B", "leaf": "78A94B", "lime": "A4C668",
    "leafDark": "5D9345", "pool": "65B1CC", "court": "D59166", "steel": "83919A",
    "black": "273039", "bus": "4D96BF", "navy": "477296",
    "coraGreen": "17362A", "corn": "E8B931", "sedum": "7FA95A", "ivy": "3F8248",
    "bloomPink": "EE9FB0", "bloomViolet": "B9A2DC", "cornGreen": "6E9B3A",
    "soil": "6B4A32", "bike": "4E9F6E", "solar": "2F4F6B", "blossom": "F0A7B8",
}
palette["grass"] = "8FBA60"; palette["lawn"] = "7DAD50"

# Accumulate world-space geometry by material to keep the imported model light.
batches = {}


def mesh(name, vertices, faces):
    points, polygons = batches.setdefault(name, ([], []))
    offset = len(points)
    points.extend(vertices)
    polygons.extend(tuple(offset + i for i in face) for face in faces)


def box(name, x, y, z, w, d, h):
    a, b, c = w / 2, d / 2, h / 2
    mesh(name, [(x + i*a, y + j*b, z + k*c) for k in (-1, 1)
                for i, j in [(-1,-1),(1,-1),(1,1),(-1,1)]],
         [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])


def rings(name, x, y, z, rx, ry, profile, n=12):
    points = [(x + rx*r*math.cos(i*math.tau/n), y + ry*r*math.sin(i*math.tau/n), z+h)
              for h, r in profile for i in range(n)]
    faces = [tuple(reversed(range(n)))]
    for j in range(len(profile)-1):
        for i in range(n):
            a, b = j*n+i, j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    a = len(points)-n
    mesh(name, points, faces + [tuple(range(a,a+n))])


def tree(x, y, size, conifer=False):
    rings("wood", x, y, 0, .12*size, .12*size, [(0,1),(size*.92,.78)], 7)
    if conifer:
        for i in range(3):
            rings("pineLight" if i == 1 else "pine", x, y, size*(.48+.45*i),
                  size*(.58-.10*i), size*(.58-.10*i),
                  [(0,.72),(.13*size,1),(.44*size,.65),(.95*size,.025)], 10)
    else:
        for dx,dy,dz,s,col in [(0,0,0,1,"leaf"),(.35,.15,.18,.62,"lime"),
                               (-.32,.12,.12,.68,"leafDark"),(.06,-.27,.4,.65,"lime")]:
            rings(col, x+dx*size, y+dy*size, size*(.65+dz), .66*s*size, .64*s*size,
                  [(size*s*h,r) for h,r in [(0,.22),(.19,.77),(.48,1),(.77,.8),(.98,.23)]], 10)


def bush(x, y, z, s, col="leaf"):
    rings(col, x, y, z, .6*s, .6*s, [(0,.3),(.3*s,.9),(.62*s,.8),(.85*s,.25)], 8)


def green_roof(x, y, w, d, h):
    """Sedum roof, back-strip garden or solar panels, chosen with the Cora rng."""
    kind = rng2.random()
    if kind < .22:
        return
    top = h + .47
    box("sedum", x, y, h+.455, w-.46, d-.46, .07)
    if kind < .78:
        gy = y + d/2 - .62
        for i in range(max(2, int(w/.7))):
            gx = x - w/2 + .55 + i*.62
            if gx > x + w/2 - .5:
                break
            if i % 3 == 1:
                bush(gx, gy, top, .5 + rng2.random()*.25)
            else:
                box(rng2.choice(["bloomPink", "bloomViolet", "corn", "bloomPink"]), gx, gy, top+.1, .34, .34, .2)
    else:
        for r in range(2):
            yy = y + d/2 - .75 - r*.62
            if yy < y + .85:
                continue
            for sx in (-w/2 + .75, w/2 - .75):
                a, b = sx - .55, sx + .55
                mesh("solar", [(a,yy-.25,top+.05),(b,yy-.25,top+.05),(b,yy+.25,top+.38),(a,yy+.25,top+.38),
                               (a,yy-.25,top+.10),(b,yy-.25,top+.10),(b,yy+.25,top+.43),(a,yy+.25,top+.43)],
                     [(4,5,6,7),(0,1,5,4),(3,2,1,0),(1,2,6,5),(2,3,7,6),(3,0,4,7)])


def ivy_front(x, y, w, d, h, cols):
    if h < 3 or rng2.random() > .55:
        return
    for i in range(1, cols):
        bx = x + (i - cols/2) * w/cols
        sh = h * rng2.uniform(.4, .9)
        box("ivy", bx, y - d/2 - .06, 1.1 + sh/2, .30, .13, sh)
        for k in range(int(sh/.9)):
            box("sedum", bx + rng2.uniform(-.06,.06), y - d/2 - .1, 1.4 + k*.9, .38, .12, .3)


def gable(x, y, z, w, d, h, color):
    a,b = w/2,d/2
    mesh(color, [(x-a,y-b,z),(x+a,y-b,z),(x,y-b,z+h),
                 (x-a,y+b,z),(x+a,y+b,z),(x,y+b,z+h)],
         [(0,1,2),(3,5,4),(1,4,5,2),(0,2,5,3),(0,3,4,1)])


def windows(x,y,w,d,z,cols,rows,floor,omit_front_ground=False):
    for j in range(rows):
        height = z+j*floor
        for i in range(cols):
            for side in (-1,1):
                faces = [
                    (x+(i+.5-cols/2)*w/cols, y+side*(d/2+.045), w/cols*.63,.11),
                    (x+side*(w/2+.045), y+(i+.5-cols/2)*d/cols,.11,d/cols*.63),
                ]
                if omit_front_ground and side == -1 and j == 0:
                    faces = faces[1:]
                for a,b,ww,dd in faces:
                    box("trim", a,b,height,ww,dd,floor*.66)
                    glazing = "lit-glass" if (i*3+j*5+int(abs(a)*3+abs(b)))%7 < 3 else "glass"
                    box(glazing, a + (side*.065 if ww == .11 else 0),
                        b + (side*.065 if dd == .11 else 0), height,
                        ww*.81 if ww != .11 else .07, dd*.81 if dd != .11 else .07, floor*.51)


def tower(x,y,w,d,h,color,garage=False):
    box(color,x,y,.13+h/2,w,d,h)
    box("trim",x,y,h+.20,w+.25,d+.25,.27)
    box("roof",x,y,h+.36,w-.28,d-.28,.12)
    box(color,x+.18,y-.26,h+.86,w*.56,d*.52,.94)
    box("trim",x+.18,y-.26,h+1.37,w*.59,d*.55,.12)
    windows(x,y,w,d,1.50,max(2,round(w/1.25)),max(1,int((h-.95)/1.4)),1.4,garage)
    if not garage:
        box("ink",x,y-d/2-.07,.65,.85,.12,1.06)
    green_roof(x, y, w, d, h)
    ivy_front(x, y, w, d, h, max(2, round(w/1.25)))
    if h > 2.5 and w > 2.5 and rng2.random() < .5:
        box(rng2.choice(["corn", "coraGreen"]), x, y-d/2-.3, 1.32, w*.55, .55, .07)   # awning


def house(x,y,color,roof):
    box("walk",x,y,.18,3.35,4.5,.10)
    box(color,x,y+.3,1.12,3.1,2.85,1.84)
    gable(x,y+.3,2.06,3.38,3.15,1.04,roof)
    box("brick",x+.72,y+.98,2.79,.34,.36,.74)
    windows(x,y+.3,3.1,2.85,1.48,2,1,.94)
    box("ink",x,y-1.17,.7,.56,.12,.98)


def car(x,y,color,heading=0,long=False,tram=False):
    length = 4.1 if tram else 2.7 if long else 1.35
    width = .81 if long or tram else .68
    def part(mat, dx,dy,z,w,d,h):
        if heading:
            box(mat,x+dy,y+dx,z,d,w,h)
        else:
            box(mat,x+dx,y+dy,z,w,d,h)
    part("black",0,0,.20,width*.90,length*.95,.26)
    part(color,0,0,.37,width,length,.27)
    part(color,0,0,.62,width*.82,length*(.91 if long or tram else .56),.35)
    for side in (-1,1):
        part("ink",0,side*length*(.46 if long or tram else .29),.64,width*.61,.045,.19)
        for dy in (-.31,.31):
            part("black",side*(width/2-.017),dy*length,.19,.14,.23,.25)
        if long or tram:
            count = 7 if tram else 5
            for i in range(count):
                part("ink",side*width*.42,(i-(count-1)/2)*length*.79/count,
                     .64,.045,length*.55/count,.17)
    for dx in (-.25,.25):
        part("white",dx*width,-length*.5,.35,.13,.035,.08)


def lamp(x,y):
    box("steel",x,y,.88,.09,.09,1.76)
    box("steel",x,y-.17,1.76,.09,.36,.07)
    box("lamp-glow",x,y-.32,1.72,.15,.19,.075)


def screen(name,x,y,w,h,z):
    for offset in (-w*.40,w*.40):
        box("mini-fixture-metal",x+offset,y,z/2,.20,.20,z)
    box("mini-fixture-trim",x,y,z,w+.26,.29,h+.26)
    palette[name] = palette["ink"]
    mesh(name, [(x-w/2,y-.151,z-h/2),(x+w/2,y-.151,z-h/2),
                (x+w/2,y-.151,z+h/2),(x-w/2,y-.151,z+h/2)], [(0,1,2,3)])


xs, ys = [-31,-15,1,17,33], [-24,-8,8,24]
box("grass",0,0,-.43,1800,1800,.72)
box("road",1,0,-.09,68.2,52.2,.15)
for ix in range(4):
    for iy in range(3):
        x,y = xs[ix]+8,ys[iy]+8
        box("walk",x,y,.057,11.9,11.9,.12)
        box("lot",x,y,.118,11.2,11.2,.025)
        for dx,dy in [(-5.45,-5.45),(5.45,5.45),(5.45,-5.45)]:
            tree(x+dx,y+dy,rng.uniform(.78,1.22),rng.random()<.21)
        for dx, dy in [(-5.45,-1.6),(5.45,1.9),(1.7,-5.45),(-2.0,5.45)]:
            tree(x+dx, y+dy, rng2.uniform(.75,1.0))
        for dx, dy, ww, dd in [(-5.2,1.4,.5,1.4),(5.2,-1.2,.5,1.4),(2.5,5.2,1.4,.5)]:
            box("trim", x+dx, y+dy, .2, ww, dd, .22)
            box(rng2.choice(["bloomPink","bloomViolet","corn"]), x+dx, y+dy, .36, ww*.8, dd*.8, .12)
        lamp(x-5.56,y+4.5)
        lamp(x+5.55,y-4.4)

for x in xs:
    for y in ys:
        for j in range(8):
            o=(j-3.5)*.43
            for s in (-1,1):
                box("white",x+o,y+s*2.30,.014,.23,.65,.016)
                box("white",x+s*2.30,y+o,.014,.65,.23,.016)
    if x != -15:
        for y in ys[:-1]:
            for j in range(4):
                box("white",x,y+4.2+j*2.53,.015,.075,.94,.019)
for y in ys:
    for x in xs[:-1]:
        for j in range(4):
            box("white",x+4.2+j*2.53,y,.015,.94,.075,.019)

for k in range(121):
    box("wood",-15,-25+k*.42,.028,1.06,.13,.04)
for dx in (-.35,.35):
    box("steel",-15+dx,0,.065,.075,51,.055)
for a, b in zip(ys[:-1], ys[1:]):
    box("sedum",-15,(a+b)/2,.04,.6,b-a-5.6,.05)     # green tram track
for y in (-15,2,17):
    car(-15,y,"amber",tram=True)
for x in xs:
    for a, b in zip(ys[:-1], ys[1:]):
        for s_ in (-1, 1):
            box("bike",x+s_*1.83,(a+b)/2,.008,.4,b-a-6.2,.016)
for y in ys:
    for a, b in zip(xs[:-1], xs[1:]):
        for s_ in (-1, 1):
            box("bike",(a+b)/2,y+s_*1.83,.008,b-a-6.2,.4,.016)

for x,y in [(-23,16),(25,0)]:
    box("lawn",x,y,.155,11,11,.05)
    for i in range(3):
        for j in range(2):
            house(x+(i-1)*3.57,y+(j-.5)*5.2,
                  rng.choice(["sand","blue","mint","amber"]),rng.choice(["brick","brick","roof"]))

# The four central towers, two mixed-use blocks, and a row of compact shops.
for x,y,mixed in [(-7,0,False),(-23,0,True),(25,-16,True)]:
    if mixed:
        for i,col in enumerate(["amber","blue","lavender","mint"]):
            tower(x-3.92,y+4.0-i*2.62,2.65,2.50,2.9,col)
            for j in range(5):
                box(col if j%2 else "white",x-3.92+(j-2)*.48,y+2.55-i*2.62,1.32,.48,.53,.12)
        for j in (-1,1):
            tower(x+1.9,y+j*2.65,4.34,4.55,rng.uniform(7.4,11.1),rng.choice(["blue","sand"]))
    else:
        for i in (-1,1):
            for j in (-1,1):
                tower(x+i*2.56,y+j*2.57,4.05,4.07,rng.uniform(8.6,13.4),
                      "blue" if i*j>0 else "sand")

# Police, firehouse, hospital and market.
for x,y,color in [(-7,16,"navy"),(-7,-16,"brick"),(9,-16,"trim"),(-23,-16,"mint")]:
    tower(x+1.6,y+.9,6.05,5.25,4 if color=="trim" else 3.0,color,garage=color=="brick")
    for j in range(5):
        box("white",x-4.4+j*.87,y-3.85,.153,.045,1.5,.014)
        if j%2==0:
            car(x-4.02+j*.87,y-3.83,"red" if color=="brick" else "white")
    if color=="brick":
        tower(x+4.0,y+2.1,2.08,2.30,5.4,"brick")
        for j in range(3):
            box("steel",x-.28+j*1.72,y-1.79,.87,1.37,.13,1.43)
            for a in range(5):
                box("roof",x-.28+j*1.72,y-1.875,.31+a*.25,1.35,.05,.04)
    if color=="trim":
        tower(x+1.9,y+1.5,3.7,3.85,7.7,"trim")
        box("brick",x+1.9,y-.45,6.79,1.35,.17,1.35)
        box("white",x+1.9,y-.55,6.79,.77,.08,.24)
        box("white",x+1.9,y-.55,6.79,.24,.08,.77)
        rings("white",x+.5,y-3.8,.16,1.07,1.07,[(0,1),(.05,1)],28)
        for dx in (-.28,.28):
            box("brick",x+.5+dx,y-3.8,.224,.12,.90,.02)
        box("brick",x+.5,y-3.8,.224,.56,.12,.02)

# School, rec court, and park, including a fountain, pond and play structures.
tower(10.6,1.8,7.0,5.0,3.7,"sand")
box("brick",10.6,.37,3.91,2.27,2.10,3.7)
gable(10.6,.37,5.77,2.36,2.21,1.34,"red")
box("white",10.6,-.72,5.02,.68,.12,.68)
box("ink",10.6,-.80,5.13,.05,.05,.25)
box("ink",10.73,-.8,5.03,.27,.05,.05)
tower(11.0,-3.02,4.3,3.21,2.65,"blue")

for x,y in [(7,-2.6),(23,18.7)]:
    box("court",x,y,.17,3.65,3.2,.08)
    for dx in (-.92,.92):
        for dy in (-.42,.42):
            box("red",x+dx,y+dy,.84,.10,.10,1.28)
    box("yellow",x,y,.0+1.47,1.92,.11,.12)
    box("bus",x-.91,y,.89,.59,.74,.10)

x,y=9,16
box("lawn",x,y,.156,11,11,.05)
box("court",x-.8,y,.192,6.8,9.0,.045)
for dx in (-3.05,3.05):
    box("white",x-.8+dx,y,.22,.07,8.5,.019)
for dy in (-4.25,0,4.25):
    box("white",x-.8,y+dy,.22,6.1,.07,.019)
for i in range(24):
    a=i*math.tau/24
    box("white",x-.8+.76*math.cos(a),y+.76*math.sin(a),.22,.10,.10,.02)
for j in range(3):
    box("steel",x+3.3+j*.43,y,.23+j*.1,.38,7.1,.16+j*.2)

x,y=25,16
box("lawn",x,y,.156,11,11,.05)
box("walk",x,y,.192,1.34,10.7,.042)
box("walk",x,y,.192,10.7,1.23,.042)
box("court",23,18.7,.228,3.65,3.2,.024)
rings("trim",27.6,13.7,.17,2.23,1.89,[(0,1),(.15,1)],36)
rings("pool",27.6,13.7,.32,2.08,1.74,[(0,1),(.02,1)],36)
rings("steel",25,16,.21,.82,.82,[(0,1),(.23,1)],24)
rings("pool",25,16,.45,.71,.71,[(0,1),(.02,1)],24)
for i in range(6):
    tree(rng.uniform(20,30),rng.choice([11.2,20.6]),rng.uniform(.75,1.25))

stations = json.loads((root / "content" / "miniature-stations.json").read_text(encoding="utf-8"))
palette["mini-fixture-metal"] = palette["steel"]
palette["mini-fixture-trim"] = palette["trim"]
for station in stations:
    x, height, depth = station["centre"]
    screen(station["id"], x, -depth, station["width"], station["height"], height)

# Decorative forest, with a more open edge around the main street views.
for i in range(370):
    x,y=rng.uniform(-51,51),rng.uniform(-49,49)
    if -34.25 < x < 36.25 and -27.15 < y < 27.15:
        continue
    size, conifer = rng.uniform(.83,1.87), rng.random()<.46
    if x < -37 and y > -60:
        continue    # the corn field below
    tree(x,y,size,conifer)

# ---- Cora additions: corn field on the west edge, far woodland, Cora mill ----
for ci in range(15):
    cx = -63.5 + ci*1.45
    for seg in range(14):
        y0 = -63 + seg*9
        if -25 < y0+4.5 < -3 and cx > -47:
            continue
        hgt = rng2.uniform(1.0, 1.5)
        box("cornGreen", cx, y0+4.5, hgt/2, .62, 8.3, hgt)
        box("corn", cx, y0+4.5, hgt+.05, .24, 8.0, .1)
        if rng2.random() < .5:
            box("corn", cx + .34, y0+2+rng2.random()*5, hgt*.6, .12, .5, .16)
box("soil",-55,0,.1,29,128,.05)
# Cora mill: cream hall, deep green roof garden, corn sign board facing the city
mx, my = -41, -14
box("white", mx, my, 2.0, 8.5, 5.5, 4.0)
box("coraGreen", mx, my, 4.12, 8.7, 5.7, .25)
box("sedum", mx, my, 4.32, 7.8, 4.8, .15)
for i in range(5):
    bush(mx-3.2+i*1.6, my+1.4, 4.4, .6+.1*(i%2))
box("corn", mx, my-2.78, 3.1, 6.2, .14, 1.3)
box("coraGreen", mx, my-2.84, 3.1, 5.7, .06, .9)
for sx in (-5.2, -6.6):
    rings("white", mx+sx, my, 0, 1.0, 1.0, [(0,1),(5,1)], 12)
    rings("coraGreen", mx+sx, my, 5, 1.0, 1.0, [(0,1),(.5,.6)], 12)
for i in range(3):
    car(mx-2+i*2.0, my-4.4, "coraGreen", long=True, heading=0)
box("lot", mx, my-3, .06, 11, 14, .1)

def unit(v):
    length = math.hypot(*v)
    return tuple(c / length for c in v) if length else (0,1,0)


def normal(points, face):
    a,b,c = (points[i] for i in face[:3])
    u,v = [j-i for i,j in zip(a,b)], [j-i for i,j in zip(a,c)]
    return unit((u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]))


doc = {"asset":{"version":"2.0","generator":"RAG City miniature generator"},
       "scene":0,"scenes":[{"name":"Miniature city","nodes":[]}],
       "nodes":[],"meshes":[],"materials":[],"accessors":[],"bufferViews":[],"buffers":[]}
binary = bytearray()


def accessor(values, encoding, target, bounds=False):
    width = len(values[0])
    flat = array(encoding, (c for value in values for c in value))
    offset = len(binary)
    binary.extend(flat.tobytes())
    entry = {"bufferView":len(doc["bufferViews"]),"componentType":5125 if encoding=="I" else 5126,
             "count":len(values),"type":{1:"SCALAR",2:"VEC2",3:"VEC3"}[width]}
    if bounds:
        entry["min"] = [min(axis) for axis in zip(*values)]
        entry["max"] = [max(axis) for axis in zip(*values)]
    doc["bufferViews"].append({"buffer":0,"byteOffset":offset,"byteLength":len(binary)-offset,"target":target})
    doc["accessors"].append(entry)
    return len(doc["accessors"])-1


def linear(channel):
    return channel/12.92 if channel <= .04045 else ((channel+.055)/1.055)**2.4


for name,(points,faces) in batches.items():
    points = [(x,z,-y) for x,y,z in points]
    normals = [normal(points,f) for f in faces]
    smooth = name.startswith(("leaf","pine","lime","blossom"))
    vertices, vertex_normals, triangles = [], [], []
    if smooth:
        sums = [[0.,0.,0.] for _ in points]
        for face,n in zip(faces,normals):
            for i in face:
                for axis in range(3):
                    sums[i][axis] += n[axis]
        vertices, vertex_normals = points, [unit(v) for v in sums]
    for face,n in zip(faces,normals):
        indices = face
        if not smooth:
            indices = tuple(range(len(vertices),len(vertices)+len(face)))
            vertices.extend(points[i] for i in face)
            vertex_normals.extend([n]*len(face))
        for j in range(1,len(face)-1):
            triangles.extend((indices[0],indices[j],indices[j+1]))
    attributes = {"POSITION":accessor(vertices,"f",34962,True),"NORMAL":accessor(vertex_normals,"f",34962)}
    if name in {station["id"] for station in stations}:
        attributes["TEXCOORD_0"] = accessor([(0,1),(1,1),(1,0),(0,0)],"f",34962)
    color = [linear(int(palette[name][i:i+2],16)/255) for i in (0,2,4)]
    index = len(doc["nodes"])
    doc["materials"].append({"name":name,"pbrMetallicRoughness":
                             {"baseColorFactor":[*color,1],"roughnessFactor":.83,"metallicFactor":0}})
    doc["meshes"].append({"name":name,"primitives":[{"attributes":attributes,"material":index,
                         "indices":accessor([(i,) for i in triangles],"I",34963)}]})
    doc["nodes"].append({"name":name,"mesh":index})
    doc["scenes"][0]["nodes"].append(index)

doc["buffers"].append({"byteLength":len(binary)})
data = json.dumps(doc,separators=(",",":")).encode()
data += b" " * (-len(data)%4)
header = struct.pack("<4sII",b"glTF",2,28+len(data)+len(binary))
out.write_bytes(header+struct.pack("<I4s",len(data),b"JSON")+data+
                struct.pack("<I4s",len(binary),b"BIN\0")+binary)
print(f"{out.name}: {out.stat().st_size:,} bytes, {len(doc['meshes'])} meshes")
