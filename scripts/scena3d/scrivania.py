# Scena originale di Life is Framed: la scrivania davanti alla finestra, al tramonto. Tutto modellato qui, senza file di terzi.
# Uso: python scrivania.py <cartella trame> <cartella uscita> <largo|orizzontale|verticale|finestra|macchina|giochi|quaderno> <larghezza> <campioni> [solo-maschere|solo-scena]
import math, random, sys
import bpy
from mathutils import Vector, Matrix
TRAME, FUORI, VERSO, LARGO, CAMPIONI = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); COSA = sys.argv[6] if len(sys.argv) > 6 else 'tutto'; DISPO = 'verticale' if VERSO == 'verticale' else 'orizzontale'
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = S.collection; GRUPPI = {}

def rgb(h): h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]; return tuple(((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c) + (1,)
def mat(nome, colore='#ffffff', ruvido=0.6, metallo=0.0, img=None, emette=0.0, noise=0.0, scala=8.0, bump=0.0, coat=0.0, sheen=0.0):
    m = bpy.data.materials.new(nome); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    b.inputs['Roughness'].default_value = ruvido; b.inputs['Metallic'].default_value = metallo; b.inputs['Coat Weight'].default_value = coat; b.inputs['Sheen Weight'].default_value = sheen
    if img:
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{TRAME}/{img}', check_existing=True); t.extension = 'EXTEND'; l.new(t.outputs['Color'], b.inputs['Base Color'])
        if emette: l.new(t.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emette
    else:
        c = rgb(colore); b.inputs['Base Color'].default_value = c
        if emette: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = emette
        if noise:
            q = n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = scala; q.inputs['Detail'].default_value = 6; r = n.new('ShaderNodeMixRGB'); r.blend_type = 'MULTIPLY'; r.inputs[1].default_value = c; mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.3; mr.inputs['From Max'].default_value = 0.7; mr.inputs['To Min'].default_value = 1 - noise; mr.inputs['To Max'].default_value = 1 + noise * 0.5
            l.new(q.outputs['Fac'], mr.inputs['Value']); r.inputs[0].default_value = 1; l.new(mr.outputs['Result'], r.inputs[2]); l.new(r.outputs[0], b.inputs['Base Color'])
    if bump:
        q = n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = scala * 4; q.inputs['Detail'].default_value = 8; k = n.new('ShaderNodeBump'); k.inputs['Strength'].default_value = bump; k.inputs['Distance'].default_value = 0.01; l.new(q.outputs['Fac'], k.inputs['Height']); l.new(k.outputs['Normal'], b.inputs['Normal'])
    return m
def legno(nome, chiaro, scuro, scala=(1.2, 14, 14), ruvido=0.45):
    m = bpy.data.materials.new(nome); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; b.inputs['Roughness'].default_value = ruvido; b.inputs['Coat Weight'].default_value = 0.15
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scala; q = n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = 2.2; q.inputs['Detail'].default_value = 9; q.inputs['Roughness'].default_value = 0.62; q.inputs['Distortion'].default_value = 0.7; r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = 0.34; r.color_ramp.elements[0].color = rgb(scuro); r.color_ramp.elements[1].position = 0.68; r.color_ramp.elements[1].color = rgb(chiaro); k = n.new('ShaderNodeBump'); k.inputs['Strength'].default_value = 0.16; k.inputs['Distance'].default_value = 0.004
    l.new(tc.outputs['Object'], mp.inputs['Vector']); l.new(mp.outputs['Vector'], q.inputs['Vector']); l.new(q.outputs['Fac'], r.inputs['Fac']); l.new(r.outputs['Color'], b.inputs['Base Color']); l.new(q.outputs['Fac'], k.inputs['Height']); l.new(k.outputs['Normal'], b.inputs['Normal']); return m

def metti(o, gruppo=None, m=None, liscio=False):
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if gruppo: GRUPPI.setdefault(gruppo, []).append(o)
    if liscio:
        for f in o.data.polygons: f.use_smooth = True
    return o
def da_mesh(nome, v, f, uv=None):
    me = bpy.data.meshes.new(nome); me.from_pydata(v, [], f); me.update()
    if uv:
        u = me.uv_layers.new(); 
        for i, q in enumerate(uv): u.data[i].uv = q
    o = bpy.data.objects.new(nome, me); C.objects.link(o); return o
def box(nome, dim, loc, rot=(0, 0, 0), m=None, g=None, smusso=0.004, seg=3):
    x, y, z = (d / 2 for d in dim); v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]; f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = da_mesh(nome, v, f); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    if smusso: b = o.modifiers.new('b', 'BEVEL'); b.width = smusso; b.segments = seg; b.limit_method = 'NONE'
    return metti(o, g, m, liscio=bool(smusso) and seg > 2)
def cil(nome, r, h, loc, rot=(0, 0, 0), m=None, g=None, r2=None, n=48, smusso=0.0):
    v, f = [], []; r2 = r if r2 is None else r2
    for i in range(n): a = 2 * math.pi * i / n; v += [(math.cos(a) * r, math.sin(a) * r, -h / 2), (math.cos(a) * r2, math.sin(a) * r2, h / 2)]
    for i in range(n): j = (i + 1) % n; f.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    f.append(tuple(2 * i for i in reversed(range(n)))); f.append(tuple(2 * i + 1 for i in range(n)))
    o = da_mesh(nome, v, f); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    if smusso: b = o.modifiers.new('b', 'BEVEL'); b.width = smusso; b.segments = 3; b.angle_limit = 0.6
    metti(o, g, m); 
    for p in o.data.polygons: p.use_smooth = len(p.vertices) == 4
    return o
def toro(R, r, loc, rot, m, g=None, sx=1.0):
    v, f = [], []; N, M = 56, 16
    for i in range(N):
        a = 2 * math.pi * i / N
        for j in range(M): b = 2 * math.pi * j / M; v.append(((R + r * math.cos(b) * sx) * math.cos(a), (R + r * math.cos(b) * sx) * math.sin(a), r * math.sin(b)))
    for i in range(N):
        for j in range(M): f.append((i * M + j, ((i + 1) % N) * M + j, ((i + 1) % N) * M + (j + 1) % M, i * M + (j + 1) % M))
    o = da_mesh('toro', v, f); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; return metti(o, g, m, True)
def sfera(r, loc, m, g=None, s=(1, 1, 1), n=24):
    v, f = [], []
    for i in range(n + 1):
        t = math.pi * i / n
        for j in range(2 * n): a = math.pi * j / n; v.append((r * math.sin(t) * math.cos(a) * s[0], r * math.sin(t) * math.sin(a) * s[1], r * math.cos(t) * s[2]))
    for i in range(n):
        for j in range(2 * n): f.append((i * 2 * n + j, (i + 1) * 2 * n + j, (i + 1) * 2 * n + (j + 1) % (2 * n), i * 2 * n + (j + 1) % (2 * n)))
    o = da_mesh('sfera', v, f); o.location = loc; return metti(o, g, m, True)
def foglio(nome, w, h, loc, rot, m, g=None, curva=0.0, piega=0.0, n=14, spess=0.0006):
    """Foglio di carta con la trama sopra: centro, rotazione in gradi, curvatura dolce."""
    v, f, uv = [], [], []
    for j in range(n + 1):
        for i in range(n + 1): x, y = (i / n - 0.5) * w, (j / n - 0.5) * h; v.append((x, y, curva * (x / w * 2) ** 2 + piega * (y / h * 2) ** 3))
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i; f.append((a, a + 1, a + n + 2, a + n + 1)); uv += [(i / n, j / n), ((i + 1) / n, j / n), ((i + 1) / n, (j + 1) / n), (i / n, (j + 1) / n)]
    o = da_mesh(nome, v, f, uv); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = spess; s.offset = -1; return metti(o, g, m, True)
def figlio(o, p):
    o.parent = p; return o
def vuoto(loc, rot=(0, 0, 0)):
    o = bpy.data.objects.new('v', None); C.objects.link(o); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; return o

Z = 0.75  # piano della scrivania
crema, scuro = mat('crema', '#efe6d6', 0.42, coat=0.2), mat('scuro', '#20242f', 0.38, coat=0.25)
# ── Stanza ──
muro = mat('muro', '#8790ad', 0.95, noise=0.15, scala=3.2, bump=0.12)
W0, W1, H0, H1 = 0.0, 0.92, 1.0, 1.98  # apertura della finestra
Y = 0.43
for nome, d, l in (('m1', (3, 0.1, 3.2), (W0 - 1.5, Y + 0.05, 1.4)), ('m2', (3, 0.1, 3.2), (W1 + 1.5, Y + 0.05, 1.4)), ('m3', (W1 - W0, 0.1, 1.0), ((W0 + W1) / 2, Y + 0.05, H0 - 0.5)), ('m4', (W1 - W0, 0.1, 1.2), ((W0 + W1) / 2, Y + 0.05, H1 + 0.6))): box(nome, d, l, m=muro, smusso=0)
box('soffitto', (6, 4, 0.1), (0, -1, 3), m=mat('soff', '#7c86a8', 0.9), smusso=0); box('retro', (6, 0.1, 4), (0, -3.2, 1.4), m=mat('retro', '#4a5478', 0.9), smusso=0)
box('lato1', (0.1, 4, 4), (-2.4, -1.4, 1.4), m=mat('lato', '#59658f', 0.9), smusso=0)
telaio = mat('telaio', '#e9e4da', 0.5, noise=0.06)
for x in (W0, W1): box('t', (0.05, 0.14, H1 - H0 + 0.05), (x, Y + 0.02, (H0 + H1) / 2), m=telaio)
for z in (H0, H1): box('t', (W1 - W0 - 0.05, 0.14, 0.05), ((W0 + W1) / 2, Y + 0.02, z), m=telaio)  # tra un montante e l'altro: due facce sovrapposte uscirebbero nere
box('t', (0.03, 0.06, H1 - H0), ((W0 + W1) / 2, Y + 0.04, (H0 + H1) / 2), m=telaio); box('t', (W1 - W0, 0.05, 0.026), ((W0 + W1) / 2, Y + 0.04, H0 + 0.64), m=telaio)
box('davanzale', (W1 - W0 + 0.16, 0.2, 0.03), ((W0 + W1) / 2, Y - 0.03, H0 - 0.03), m=telaio)
cielo = mat('cielo', img='cielo.jpg', emette=1.25, ruvido=1); cielo.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)
for lk in list(cielo.node_tree.links):
    if lk.to_socket.name == 'Base Color': cielo.node_tree.links.remove(lk)
fin = foglio('cielo', 2.6 if DISPO == 'orizzontale' else 3.9, 1.625 if DISPO == 'orizzontale' else 2.44, (1.09 if DISPO == 'orizzontale' else 1.43, Y + 1.25, 1.51 if DISPO == 'orizzontale' else 1.31), (90, 0, 0), cielo, 'finestra', spess=0.001); fin.visible_shadow = False; fin.visible_diffuse = False
mare2 = box('mare2', (4, 0.01, 1.2), (1.1, Y + 1.27, 0.0), m=mat('mare2', '#5d5488', 1, emette=1.1), smusso=0); mare2.visible_shadow = False; mare2.visible_diffuse = False
# Tende
def tenda(x0, x1, seme):
    v, f, n, k = [], [], 90, 10; random.seed(seme); fase = random.random() * 6
    for j in range(k + 1):
        for i in range(n + 1): t = i / n; s = 1 - 0.16 * math.sin(math.pi * j / k); v.append((x0 + (x1 - x0) * (0.5 + (t - 0.5) * s), Y - 0.165 + 0.024 * math.sin(t * 34 + fase + 0.5 * math.sin(j)), 2.1 - 1.24 * j / k))
    for j in range(k):
        for i in range(n): a = j * (n + 1) + i; f.append((a, a + 1, a + n + 2, a + n + 1))
    o = da_mesh('tenda', v, f); m = mat('tenda', '#d9a08a', 0.9, sheen=0.4); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Transmission Weight'].default_value = 0.0; b.inputs['Subsurface Weight'].default_value = 0.35; b.inputs['Subsurface Radius'].default_value = (0.05, 0.03, 0.02); return metti(o, None, m, True)
tenda(-0.17, 0.07, 1); tenda(0.86, 1.12, 5)
cil('bastone', 0.011, 1.5, (0.47, Y - 0.165, 2.11), (0, 90, 0), m=mat('ottone', '#b98d4f', 0.35, 0.9))
# ── Scrivania ──
box('piano', (3.4 if VERSO == 'largo' else 2.3, 0.86, 0.045), (-0.55 if VERSO == 'largo' else 0, -0.01, Z - 0.0225), m=legno('noce', '#b57a4c', '#6b3f26'), smusso=0.008)
# ── Quaderno (Diario) ──
q = vuoto((-0.13, -0.13, Z), (0, 0, 7)); LQ, HQ = 0.205, 0.275
figlio(box('copertina', (2 * LQ + 0.022, HQ + 0.016, 0.006), (0, 0, 0.003), m=mat('pelle', '#7a3b46', 0.55, noise=0.2, scala=20), g='diario', smusso=0.003), q)
for s in (-1, 1):
    figlio(box('blocco', (LQ, HQ, 0.012), (s * (LQ / 2 + 0.001), 0, 0.012), (0, -s * 1.2, 0), m=mat('carta', '#efe7d6', 0.9), g='diario', smusso=0.002), q)
    v, f, uv = [], [], []; n = 24
    for j in range(2):
        for i in range(n + 1): t = i / n; v.append(((t * LQ + 0.001) * s, (j - 0.5) * HQ, 0.0195 + 0.013 * math.sin(math.pi * min(1, t * 1.6)) * (1 - t) + 0.002))
    for i in range(n):
        a = i; quad = (a, a + 1, a + n + 2, a + n + 1) if s > 0 else (a + 1, a, a + n + 1, a + n + 2); f.append(quad)
        for w in quad: i2 = w % (n + 1); u = i2 / n; uv.append((u if s > 0 else 1 - u, 0 if w <= n else 1))
    figlio(metti(da_mesh('pagina', v, f, uv), 'diario', mat('pag', img='pagina-dx.png' if s > 0 else 'pagina-sx.png', ruvido=0.9), True), q)
penna = vuoto((0.115, -0.2, Z + 0.036), (0, 90, 62)); figlio(cil('penna', 0.0042, 0.135, (0, 0, 0), m=mat('pennab', '#2f3c78', 0.25, coat=0.6), g='diario'), penna); figlio(cil('punta', 0.0042, 0.016, (0, 0, 0.075), m=mat('oro', '#c9a25e', 0.25, 0.9), g='diario', r2=0.0008), penna)
# ── Fotocamera istantanea ──
c = vuoto((-0.66, -0.06, Z), (0, 0, 24)) if DISPO == 'orizzontale' else vuoto((-0.56, -0.02, Z), (0, 0, 18)); G = 'camera'
figlio(box('corpo', (0.158, 0.1, 0.088), (0, 0, 0.046), m=crema, g=G, smusso=0.016, seg=5), c); figlio(box('base', (0.15, 0.106, 0.03), (0, -0.002, 0.018), m=scuro, g=G, smusso=0.008), c); figlio(box('testa', (0.15, 0.07, 0.034), (0, 0.006, 0.1), m=crema, g=G, smusso=0.012, seg=5), c)
figlio(cil('obiettivo', 0.034, 0.03, (0.004, -0.058, 0.066), (90, 0, 0), m=scuro, g=G, smusso=0.003), c); figlio(cil('anello', 0.027, 0.01, (0.004, -0.075, 0.066), (90, 0, 0), m=mat('acciaio', '#a9adb8', 0.25, 0.9), g=G), c); figlio(sfera(0.021, (0.004, -0.07, 0.066), mat('vetro', '#15203f', 0.04, coat=1), G, (1, 0.62, 1)), c)
figlio(box('flash', (0.046, 0.01, 0.02), (0.042, -0.03, 0.104), m=mat('flash', '#f7f3e4', 0.2, emette=0.5), g=G, smusso=0.003), c); figlio(box('mirino', (0.03, 0.01, 0.018), (-0.046, -0.03, 0.104), m=scuro, g=G, smusso=0.003), c); figlio(cil('scatto', 0.009, 0.01, (-0.056, -0.052, 0.07), (90, 0, 0), m=mat('rosso', '#d6574a', 0.35, coat=0.4), g=G, smusso=0.002), c)
for i, h in enumerate(('#3f7f8c', '#e0a24c')): figlio(box('riga', (0.0085, 0.002, 0.026), (0.058 + i * 0.0085, -0.0505, 0.062), m=mat(f'r{i}', h, 0.4), g=G, smusso=0), c)
figlio(foglio('sviluppo', 0.08, 0.094, (0, -0.082, 0.02), (6, 0, 0), mat('istb', '#f6f3ec', 0.5), G), c); figlio(foglio('svil', 0.066, 0.066, (0, -0.075, 0.0218), (6, 0, 0), mat('ist0', img='foto-mare.jpg', ruvido=0.25), G), c)
# ── Istantanee sparse (Editor) ──
bianco = mat('istbianco', '#f6f3ec', 0.45)
for img, x, y, r, z in ((('foto-bosco', -0.62, -0.285, 21, 0.0008), ('foto-procione', -0.505, -0.255, -13, 0.0018), ('foto-notte', -0.415, -0.175, 8, 0.0026), ('foto-gatto', -0.40, -0.305, 15, 0.0036)) if DISPO == 'orizzontale' else (('foto-bosco', -0.56, -0.24, 17, 0.0008), ('foto-procione', -0.455, -0.285, -12, 0.0018), ('foto-notte', -0.44, -0.165, 7, 0.0026), ('foto-gatto', -0.545, -0.345, -6, 0.0036))):
    p = vuoto((x, y, Z + z), (0, 0, r)); figlio(foglio('ist', 0.088, 0.106, (0, 0, 0.0012), (0, 0, 0), bianco, 'foto', curva=0.002), p); figlio(foglio('istf', 0.074, 0.074, (0, 0.0088, 0.0018), (0, 0, 0), mat(img, img=f'{img}.jpg', ruvido=0.22), 'foto', curva=0.0014), p)
# ── Fogli appesi (Studio) ──
SX = -0.5 if DISPO == 'orizzontale' else -0.435
fb = foglio('story', 0.6, 0.424, (SX, Y - 0.012, 1.44), (90, -1.4, 0), mat('story', img='storyboard.png', ruvido=0.92), 'studio', curva=-0.006, spess=0.001)
for x, z in ((SX - 0.275, 1.632), (SX + 0.278, 1.648)): sfera(0.0075, (x, Y - 0.024, z), mat('puntina', '#d6574a', 0.3, coat=0.5), 'studio')
for img, x, z, r in (('foto-bosco', -1.02, 1.5, 6), ('foto-caffe', -0.98, 1.27, -7), ('foto-mare', -0.31, 1.86, -5), ('foto-notte', -0.62, 1.88, 4)):
    foglio('mur', 0.115, 0.138, (x, Y - 0.006, z), (90, r, 0), bianco, None, curva=-0.003); foglio('murf', 0.098, 0.098, (x, Y - 0.0085, z + 0.0115), (90, r, 0), mat('m' + img, img=f'{img}.jpg', ruvido=0.3), None, curva=-0.002)
# ── Barattolo, adesivi, nastro (Libreria) ──
G = 'libreria'; jx, jy = 0.27, 0.185
cil('barattolo', 0.04, 0.1, (jx, jy, Z + 0.05), m=mat('latta', '#4f7c8a', 0.4, coat=0.3, noise=0.1), g=G, smusso=0.003); cil('dentro', 0.036, 0.002, (jx, jy, Z + 0.1005), m=scuro, g=G); cil('fascia', 0.0408, 0.04, (jx, jy, Z + 0.05), m=mat('fascia', '#efe6d6', 0.7), g=G)
for i, (h, a, b, l) in enumerate((('#e0a24c', 12, 3, 0.19), ('#d6574a', -10, 6, 0.185), ('#5d9a6b', 4, -12, 0.2), ('#7f6fc4', -5, -7, 0.18), ('#2f3c78', 9, 11, 0.195), ('#c98ba0', -14, -2, 0.17))):
    p = vuoto((jx + math.sin(math.radians(a)) * 0.05, jy - math.sin(math.radians(b)) * 0.04, Z + 0.02 + l / 2), (b, a, 0)); figlio(cil('matita', 0.0038, l, (0, 0, 0), m=mat(f'mat{i}', h, 0.35, coat=0.3), g=G, n=6), p); figlio(cil('legnetto', 0.0038, 0.014, (0, 0, l / 2 + 0.007), m=mat(f'ml{i}', '#dcb98a', 0.7), g=G, r2=0.0009, n=6), p)
foglio('adesivi', 0.19, 0.234, (0.335, -0.075, Z + 0.0014), (0, 0, -13), mat('ades', img='adesivi.png', ruvido=0.6), G, curva=0.003, piega=0.004)
nas = vuoto((0.385, 0.045, Z + 0.0125), (0, 0, 20)); figlio(cil('rotolo', 0.034, 0.022, (0, 0, 0), m=mat('washi', '#8fb0c9', 0.7), g=G, smusso=0.002), nas); figlio(cil('foro', 0.0235, 0.0226, (0, 0, 0), m=mat('cartone', '#b99a72', 0.9), g=G), nas); figlio(cil('foro2', 0.0215, 0.0232, (0, 0, 0), m=mat('cartone2', '#6b5238', 0.9), g=G), nas)
fo = vuoto((0.245, 0.03, Z + 0.005), (0, 0, -52))
for s in (-1, 1): figlio(toro(0.0165, 0.0036, (s * 0.017, -0.048, 0), (0, 0, 0), mat('manico', '#d6574a', 0.4, coat=0.3), G), fo); figlio(box('lama', (0.009, 0.092, 0.002), (-s * 0.007, 0.018, s * 0.001), (0, 0, s * 9), m=mat('lama', '#c5cad6', 0.2, 0.95), g=G, smusso=0.0006), fo)
# ── Giochi e joypad (Collezione) ──
G = 'collezione'; x = 0.62 if DISPO == 'orizzontale' else 0.5
for i, (h, s, al) in enumerate((('#3a5fa8', 0.0155, 0.19), ('#c25a4e', 0.0155, 0.19), ('#e6d9bf', 0.0155, 0.19), ('#3f7f6d', 0.0155, 0.19), ('#8169b8', 0.0155, 0.19), ('#d9964a', 0.022, 0.198), ('#2b3353', 0.0155, 0.19))):
    x += s / 2; box('custodia', (s, 0.135, al), (x, 0.175 + (i % 3) * 0.004, Z + al / 2), m=mat(f'cus{i}', h, 0.32, coat=0.35), g=G, smusso=0.0022); box('dorso', (s * 0.6, 0.001, al * 0.62), (x, 0.175 + (i % 3) * 0.004 - 0.068, Z + al * 0.52), m=mat(f'dor{i}', '#f3ead8', 0.6), g=G, smusso=0); box('segno', (s * 0.62, 0.0014, 0.014), (x, 0.175 + (i % 3) * 0.004 - 0.0682, Z + al * 0.9), m=mat(f'seg{i}', '#f0b45e' if i % 2 else '#ffffff', 0.5), g=G, smusso=0); x += s / 2 + 0.0008
cu = vuoto((x + 0.05, 0.15, Z + 0.093), (-14, 0, -20)); figlio(box('custodiaf', (0.135, 0.0155, 0.19), (0, 0, 0), m=mat('cusf', '#26315c', 0.3, coat=0.4), g=G, smusso=0.003), cu); figlio(foglio('copf', 0.122, 0.172, (0.002, -0.0084, 0), (90, 0, 0), mat('copf', img='foto-notte.jpg', ruvido=0.25), G, spess=0.0004), cu)
def joypad(loc, rot):
    g0 = vuoto(loc, rot); mb = bpy.data.metaballs.new('pad'); ob = bpy.data.objects.new('pad', mb); C.objects.link(ob); mb.resolution = 0.0032; mb.render_resolution = 0.0022; mb.threshold = 0.5
    for (px, py, pz), r, s in (((0, 0.004, 0), 0.046, (1.5, 0.92, 0.5)), ((-0.05, -0.006, 0), 0.044, (1.05, 1, 0.56)), ((0.05, -0.006, 0), 0.044, (1.05, 1, 0.56)), ((-0.064, -0.044, -0.003), 0.03, (0.9, 1.5, 0.72)), ((0.064, -0.044, -0.003), 0.03, (0.9, 1.5, 0.72))): e = mb.elements.new(type='ELLIPSOID'); e.co = (px, py, pz); e.radius = r; e.size_x, e.size_y, e.size_z = s
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); bpy.data.objects.remove(ob); o = bpy.data.objects.new('padm', me); C.objects.link(o); sm = o.modifiers.new('s', 'SMOOTH'); sm.factor = 0.6; sm.iterations = 8; metti(o, G, mat('padm', '#e8e3da', 0.42, coat=0.15), True); figlio(o, g0)
    alto = max(v.co.z for v in me.vertices); H = alto
    for px, py in ((-0.052, 0.012), (0.026, -0.018)): figlio(cil('basel', 0.0135, 0.006, (px, py, H - 0.002), m=scuro, g=G), g0); figlio(cil('leva', 0.0088, 0.012, (px, py, H + 0.006), m=scuro, g=G, smusso=0.002), g0); figlio(cil('cap', 0.0112, 0.0035, (px, py, H + 0.0125), m=mat('gomma', '#3a4055', 0.7), g=G, smusso=0.001), g0)
    for (dx, dy), h in (((0, 0.0125), '#e8c14f'), ((0, -0.0125), '#6bb58a'), ((-0.0125, 0), '#6d8fe0'), ((0.0125, 0), '#dd6a62')): figlio(cil('tasto', 0.0056, 0.006, (0.055 + dx, 0.014 + dy, H + 0.0005), m=mat('t' + h, h, 0.25, coat=0.5), g=G, smusso=0.0014), g0)
    for d in ((0.022, 0.0075), (0.0075, 0.022)): figlio(box('croce', (d[0], d[1], 0.006), (-0.026, -0.02, H - 0.0005), m=scuro, g=G, smusso=0.0015), g0)
    figlio(cil('centro', 0.007, 0.003, (0, 0.016, H + 0.0004), m=mat('luce', '#a9acff', 0.3, emette=1.6), g=G, smusso=0.001), g0)
joypad((0.7, -0.165, Z + 0.0265), (0, 0, 22)) if DISPO == 'orizzontale' else joypad((0.545, -0.235, Z + 0.0265), (0, 0, 14))
# ── Lampada, tazza, libri, pianta ──
ott = mat('ottone2', '#c39a5c', 0.3, 0.85); la = vuoto((-0.93, 0.2, Z), (0, 0, -10)); figlio(cil('basel', 0.075, 0.016, (0, 0, 0.008), m=ott, smusso=0.004), la)
def asta(a, b, r, m): a, b = Vector(a), Vector(b); d = b - a; o = cil('asta', r, d.length, (a + b) / 2, m=m, n=20); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); return o
figlio(asta((0, 0, 0.015), (-0.05, 0.03, 0.33), 0.006, ott), la); figlio(asta((-0.05, 0.03, 0.33), (0.15, -0.05, 0.53), 0.006, ott), la); figlio(sfera(0.012, (-0.05, 0.03, 0.33), ott), la)
cap = figlio(cil('cappello', 0.085, 0.09, (0.19, -0.066, 0.505), (0, -32, -20), m=mat('capp', '#34506b', 0.45, coat=0.3), r2=0.032, smusso=0.002), la); figlio(sfera(0.026, (0.206, -0.072, 0.476), mat('lampadina', '#ffd9a0', 0.4, emette=26)), la)
tz = vuoto((0.02, 0.2, Z), (0, 0, 30)); figlio(cil('tazza', 0.036, 0.082, (0, 0, 0.041), m=mat('ceramica', '#c9665a', 0.25, coat=0.6), r2=0.039, smusso=0.003), tz); figlio(cil('caffe', 0.0345, 0.001, (0, 0, 0.0785), m=mat('caffe', '#3b2116', 0.15, coat=0.5)), tz); figlio(cil('orlo', 0.0375, 0.0012, (0, 0, 0.0822), m=mat('ceram2', '#e2b3a6', 0.3)), tz); figlio(toro(0.024, 0.0055, (0.044, 0, 0.042), (90, 0, 0), mat('ceramica3', '#c9665a', 0.25, coat=0.6)), tz)
z = Z
for h, w, d, s, r in (('#3a4a7c', 0.23, 0.16, 0.028, 4), ('#b58a4e', 0.2, 0.145, 0.022, -5), ('#7a3b46', 0.21, 0.15, 0.03, 9)):
    o = vuoto((-0.68, 0.27, z + s / 2), (0, 0, r)); figlio(box('libro', (w, d, s), (0, 0, 0), m=mat('lib' + h, h, 0.6, noise=0.12, scala=18), smusso=0.0025), o); figlio(box('pagine', (w - 0.008, d - 0.006, s - 0.007), (0.0, -0.0042, 0), m=mat('pagl', '#eadfca', 0.95), smusso=0), o); z += s
va = vuoto((0.78, Y - 0.05, H0 - 0.014)); figlio(cil('vaso', 0.038, 0.075, (0, 0, 0.0375), m=mat('coccio', '#b8674a', 0.85, noise=0.15, scala=14), r2=0.05, smusso=0.003), va); figlio(cil('terra', 0.045, 0.002, (0, 0, 0.0745), m=mat('terra', '#33241c', 1)), va)
vf = mat('foglia', '#4d7d4f', 0.55, noise=0.2, scala=10)
for i in range(22):
    a, inc, l = i * 2.399, 18 + (i % 7) * 9, 0.1 + (i % 5) * 0.018; v, f = [], []; n = 9
    for j in range(n + 1): t = j / n; ww = 0.018 * math.sin(math.pi * min(1, t * 1.02)) ** 0.8 * (1.1 - t * 0.35); dd = l * t; e = math.radians(90 - inc - t * 46); px = sum(math.cos(math.radians(90 - inc - u / n * 46)) * l / n for u in range(j)); pz = sum(math.sin(math.radians(90 - inc - u / n * 46)) * l / n for u in range(j)); v += [(px, -ww, pz), (px, 0, pz - 0.003), (px, ww, pz)]
    for j in range(n): f += [(3 * j, 3 * j + 1, 3 * j + 4, 3 * j + 3), (3 * j + 1, 3 * j + 2, 3 * j + 5, 3 * j + 4)]
    o = da_mesh('foglia', v, f); o.rotation_euler = (0, 0, a); o.location = (0, 0, 0.07); metti(o, None, vf, True); figlio(o, va)
# Lucine appese
filo = []; N = 30
for i in range(N + 1):
    t = i / N; x = (-1.95 if VERSO == 'largo' else -1.25) + (3.3 if VERSO == 'largo' else 2.6) * t; zz = (1.985 if DISPO == 'orizzontale' else 2.2) - 0.085 * (1 - (2 * ((t * 3) % 1) - 1) ** 2); filo.append((x, Y - 0.1, zz))
lum = mat('lucina', '#ffcf8a', 0.4, emette=9)
for i, (x, y, zz) in enumerate(filo):
    if i: asta(filo[i - 1], filo[i], 0.0014, scuro)
    sfera(0.0085, (x, y, zz - 0.014), lum, None, (1, 1, 1.35), 12)
# ── Luci ──
def luce(tipo, loc, verso, forza, col, **k):
    d = bpy.data.lights.new('l', tipo); d.energy = forza; d.color = col
    for a, b in k.items(): setattr(d, a, b)
    o = bpy.data.objects.new('l', d); C.objects.link(o); o.location = loc; o.rotation_euler = (Vector(verso) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
LUCI = [luce('SUN', (1.55, 2.6, 2.35), (0.0, 0.0, 0.75), 7.4, (1.0, 0.57, 0.28), angle=0.02), luce('AREA', (0.46, Y + 0.16, 1.5), (0.1, -0.6, 0.8), 13, (1.0, 0.70, 0.56), size=0.9), luce('AREA', (-0.9, -2.2, 2.3), (0, 0, 0.8), 17, (0.62, 0.72, 1.0), size=1.8), luce('POINT', (-0.735, 0.13, 1.21), (0, 0, 0), 4.2, (1.0, 0.72, 0.42), shadow_soft_size=0.03)]
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.10, 0.13, 0.26, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.55
# ── Inquadrature ──
# Dettagli per le foto d'esempio: posizione, punto guardato, focale, diaframma
VISTE = {'finestra': ((0.32, -0.80, 1.44), (0.48, 0.6, 1.375), 33, 11), 'macchina': ((-0.40, -0.50, 1.00), (-0.655, -0.06, 0.822), 44, 3.2), 'giochi': ((0.60, -0.66, 1.12), (0.665, 0.0, 0.80), 37, 4.5), 'quaderno': ((-0.10, -0.58, 1.20), (-0.105, -0.115, 0.765), 38, 5.6)}
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); C.objects.link(co); S.camera = co
if VERSO in VISTE: co.location, m0, cam.lens, F = VISTE[VERSO]; mira = Vector(m0); S.render.resolution_x, S.render.resolution_y = LARGO, round(LARGO / 1.5)
elif VERSO == 'largo': co.location = (-0.03, -1.45, 1.60); mira = Vector((-0.045, 0.1, 1.10)); cam.lens = 20.6; cam.shift_x = -0.135; S.render.resolution_x, S.render.resolution_y = LARGO, round(LARGO / 2.1)
elif DISPO == 'orizzontale': co.location = (-0.03, -1.45, 1.60); mira = Vector((-0.045, 0.1, 1.10)); cam.lens = 26.5; S.render.resolution_x, S.render.resolution_y = LARGO, round(LARGO * 0.625)
else: co.location = (-0.02, -0.98, 2.2); mira = Vector((-0.02, 0.125, 1.02)); cam.sensor_fit = 'HORIZONTAL'; cam.lens = 35.25; cam.shift_y = 0.15; S.render.resolution_x, S.render.resolution_y = LARGO, round(LARGO * 1.18)
co.rotation_euler = (mira - co.location).to_track_quat('-Z', 'Y').to_euler(); cam.dof.use_dof = True; cam.dof.focus_distance = (Vector((-0.1, -0.05, 0.78)) - co.location).length; cam.dof.aperture_fstop = 9
if VERSO in VISTE: cam.dof.focus_distance = (mira - co.location).length; cam.dof.aperture_fstop = F
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.render.resolution_percentage = 100; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = 0.03; S.cycles.samples = CAMPIONI; S.cycles.max_bounces = 7; S.cycles.caustics_reflective = False; S.cycles.caustics_refractive = False; S.cycles.sample_clamp_indirect = 4
try: S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception as e: print('denoise', e)
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = 0.35; S.render.image_settings.file_format = 'PNG'
if COSA != 'solo-maschere': S.render.filepath = f'{FUORI}/scrivania-{VERSO}.png'; bpy.ops.render.render(write_still=True)
if COSA != 'solo-scena':
    # Maschere: il gruppo in bianco, tutto il resto in nero, nessuna luce
    def piatto(nome, v): m = bpy.data.materials.new(nome); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (v, v, v, 1); o = n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0], o.inputs[0]); return m
    B, N0 = piatto('b', 1), piatto('n', 0)
    for l in LUCI: l.hide_render = True
    w.node_tree.nodes['Background'].inputs[1].default_value = 0; cam.dof.use_dof = False; S.view_settings.view_transform = 'Raw'; S.view_settings.look = 'None'; S.view_settings.exposure = 0; S.cycles.samples = 12; S.cycles.use_denoising = False; S.cycles.use_adaptive_sampling = False; S.cycles.max_bounces = 0; S.render.image_settings.color_mode = 'BW'
    ogg = [o for o in C.objects if o.type == 'MESH']
    for g, l in GRUPPI.items():
        ins = set(l)
        for o in ogg:
            for i in range(len(o.data.materials)): o.data.materials[i] = B if o in ins else N0
        S.render.filepath = f'{FUORI}/maschera-{VERSO}-{g}.png'; bpy.ops.render.render(write_still=True)
print('fatto', list(GRUPPI))
