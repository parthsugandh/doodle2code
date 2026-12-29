"""Packs the official shapes of PowerPoint (presetShapeDefinitions.xml, part of the ECMA-376 standard) small.

The file comes with Apache POI: unzip org/apache/poi/sl/draw/geom/presetShapeDefinitions.xml from its poi jar.
python3 scripts/pack-pptx-shapes.py presetShapeDefinitions.xml > src/studio/pptx/shapes.json
"""
import json
import sys
import xml.etree.ElementTree as ET

A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
STEPS = {'moveTo': 'M', 'lnTo': 'L', 'cubicBezTo': 'C', 'quadBezTo': 'Q'}


def sums(found):
    return ';'.join(' '.join([g.get('name'), *g.get('fmla').split()]) for g in (found if found is not None else []))


def step(command):
    kind = command.tag.replace(A, '')
    if kind == 'close':
        return 'Z'
    if kind == 'arcTo':
        return ' '.join(['A', *(command.get(k) for k in ('wR', 'hR', 'stAng', 'swAng'))])
    return ' '.join([STEPS[kind], *(point.get(k) for point in command for k in 'xy')])


shapes = {}
for shape in ET.parse(sys.argv[1]).getroot():
    paths = []
    for path in shape.find(A + 'pathLst'):
        packed = {'d': ';'.join(map(step, path))}
        packed |= {k: int(path.get(k)) for k in ('w', 'h') if path.get(k)}
        if path.get('fill', 'norm') != 'norm':
            packed['fill'] = path.get('fill')
        if path.get('stroke') in ('false', '0'):
            packed['stroke'] = False
        paths.append(packed)
    shapes[shape.tag.split('}')[-1]] = {
        'av': sums(shape.find(A + 'avLst')),
        'gd': sums(shape.find(A + 'gdLst')),
        'paths': paths,
        **({'room': [room.get(k) for k in 'ltrb']} if (room := shape.find(A + 'rect')) is not None else {}),
    }
print(json.dumps(shapes, separators=(',', ':')))
