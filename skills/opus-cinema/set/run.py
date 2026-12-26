"""Films a stage.py or a draft.py. Started by `oc shoot` and `oc draft`, never by hand"""
import importlib
import json
import os
import sys
import time

with open(sys.argv[sys.argv.index('--') + 1], encoding='utf-8') as f:
    job = json.load(f)
sys.dont_write_bytecode = True  # leave no __pycache__ in the user's folder
sys.path[:0] = [job['film'], os.path.dirname(os.path.abspath(__file__))]
import bpy  # noqa: E402
import cine  # noqa: E402


class Film:
    """What a stage may ask: f.cues['hit'], f.shots['wide']['start'], f.size, f.fps, f.draft, f.prop('covered_car')"""

    def __init__(self):
        self.cues, self.fps, self.size, self.duration = job['cues'], job['fps'], job['size'], job['duration']
        self.shots = {s['id']: s for s in job['shots']}
        self.draft = bool(job.get('draft'))

    def file(self, *path):
        f = os.path.join(job['film'], *path)
        if not os.path.exists(f):
            raise SystemExit(f'Missing: {os.path.join(*path)}. For a prop: oc props get <film> {path[-1]}')
        return f

    def prop(self, name):
        return self.file('assets', 'props', name)

    def hdri(self, name):
        return self.file('assets', 'props', name, name + '.hdr')


draft = bool(job.get('draft'))
scene = cine.fresh(*job['pixels'], fps=job['fps'], samples=job['samples'], draft=draft)
stage = importlib.import_module(job['stage'])  # the user's file

cameras = stage.stage(Film())
if draft and not any(o.type == 'LIGHT' for o in scene.objects):
    cine.sun(38, -32, 3.2, soft=3)
lost = [s for s in {w['shot'] for w in job['frames']} if s not in cameras]
if lost:
    raise SystemExit(f"stage() returned no camera for: {', '.join(lost)}. It returned: {', '.join(cameras)}")
print('READY', flush=True)
for w in job['frames']:
    t0 = time.time()
    scene.camera = cameras[w['shot']]
    cine.clock(w['T'])
    part = w['file'] + '.part' + os.path.splitext(w['file'])[1]  # a frame counts only when it is whole
    scene.render.filepath = part
    bpy.ops.render.render(write_still=True)
    os.replace(part, w['file'])
    print(f"FRAME {w['shot']} {w['T']:.3f} {time.time() - t0:.2f}", flush=True)
