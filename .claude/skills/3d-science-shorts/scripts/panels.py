"""Build one compare shot from two or three finished pictures: a still, and a clip where the panels grow in."""
import argparse
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile
import uuid

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageOps

from alive import encode
from edit import FPS, H, W, fingerprint, require, still
from prompts import local, output_dir, project_dir

LAYOUTS = ('rows', 'columns', 'fan')
GAP = 10
LINE = (244, 241, 234)
OVER = 2  # Draw masks at twice the size, then shrink them for soft edges.


def regions(layout, count):
    """Polygons in frame pixels, listed in the order the sources are given."""
    if layout == 'rows':
        edges = [round(H * k / count) for k in range(count + 1)]
        return [[(0, a), (W, a), (W, b), (0, b)] for a, b in zip(edges, edges[1:])]
    if layout == 'columns':
        edges = [round(W * k / count) for k in range(count + 1)]
        return [[(a, 0), (b, 0), (b, H), (a, H)] for a, b in zip(edges, edges[1:])]
    if count == 2:
        top, bottom = round(.60 * W), round(.40 * W)
        return [[(0, 0), (top, 0), (bottom, H), (0, H)], [(top, 0), (W, 0), (W, H), (bottom, H)]]
    # Three wedges. Both split lines leave one point above the frame and
    # spread towards the bottom, so the middle panel is widest at the base.
    apex, left, right = (W / 2, -.12 * H), .24 * W, .76 * W
    cross = lambda x: apex[0] + (x - apex[0]) * (0 - apex[1]) / (H - apex[1])
    a, b = cross(left), cross(right)
    return [[(0, 0), (a, 0), (left, H), (0, H)],
            [(a, 0), (b, 0), (right, H), (left, H)],
            [(b, 0), (W, 0), (W, H), (right, H)]]


def mask(polygon):
    big = Image.new('L', (W * OVER, H * OVER), 0)
    ImageDraw.Draw(big).polygon([(x * OVER, y * OVER) for x, y in polygon], fill=255)
    return big.resize((W, H), Image.Resampling.LANCZOS)


def centre(polygon):
    """Area centroid, so a subject sits in the widest part of a wedge."""
    area = cx = cy = 0.
    for (x0, y0), (x1, y1) in zip(polygon, polygon[1:] + polygon[:1]):
        step = x0 * y1 - x1 * y0
        area += step
        cx += (x0 + x1) * step
        cy += (y0 + y1) * step
    return cx / (3 * area), cy / (3 * area)


def place(picture, polygon, focus, zoom):
    """Cover the panel's box and put the chosen point of the picture on the panel's centre."""
    xs, ys = [p[0] for p in polygon], [p[1] for p in polygon]
    left, top = max(0, int(min(xs))), max(0, int(min(ys)))
    right, bottom = min(W, int(-(-max(xs) // 1))), min(H, int(-(-max(ys) // 1)))
    scale = max((right - left) / picture.width, (bottom - top) / picture.height) * zoom
    size = (max(right - left, round(picture.width * scale)), max(bottom - top, round(picture.height * scale)))
    scaled = picture.resize(size, Image.Resampling.LANCZOS)
    cx, cy = centre(polygon)
    x = min(left, max(right - size[0], round(cx - focus[0] * size[0])))
    y = min(top, max(bottom - size[1], round(cy - focus[1] * size[1])))
    layer = Image.new('RGB', (W, H))
    layer.paste(scaled, (x, y))
    return layer


def composite(pictures, polygons, focuses, zoom):
    frame = Image.new('RGB', (W, H))
    masks = []
    for picture, polygon, focus in zip(pictures, polygons, focuses):
        cover = mask(polygon)
        frame.paste(place(picture, polygon, focus, zoom), (0, 0), cover)
        masks.append(np.asarray(cover, dtype=np.float32) / 255)
    pen = ImageDraw.Draw(frame)
    for k, polygon in enumerate(polygons[:-1]):
        # Neighbours share the edge listed second (rows) or between corners 1 and 2.
        shared = [p for p in polygon if p in polygons[k + 1]]
        require(len(shared) == 2, 'Panels must share one straight edge')
        pen.line(shared, fill=LINE, width=GAP)
    return frame, masks


def ease(value):
    value = min(1., max(0., value))
    return 1 - (1 - value) ** 3


def frames(final, masks, polygons, backdrop, count, grow, stagger):
    """Each panel rises from its own bottom edge. The finished picture then holds."""
    done = np.asarray(final, dtype=np.float32)
    base = np.empty_like(done)
    base[:] = backdrop
    rows = np.arange(H, dtype=np.float32)[:, None]
    settle = round((grow + stagger * (len(masks) - 1)) * FPS)
    held = None
    for number in range(count):
        if number >= settle:
            if held is None:
                held = np.ascontiguousarray(np.asarray(final)[:, :, ::-1])
            yield held
            continue
        shown = np.zeros((H, W), dtype=np.float32)
        for k, (cover, polygon) in enumerate(zip(masks, polygons)):
            ys = [p[1] for p in polygon]
            top, bottom = max(0., min(ys)), min(float(H), max(ys))
            edge = bottom - ease((number / FPS - stagger * k) / grow) * (bottom - top)
            shown = np.maximum(shown, cover * np.clip(rows - edge + 1, 0, 1))
        mixed = base + (done - base) * shown[:, :, None]
        yield np.ascontiguousarray(np.clip(mixed + .5, 0, 255).astype(np.uint8)[:, :, ::-1])


def source(root, value):
    """A shot number reads shots/sNN.png. A file name reads that picture from the panels folder."""
    if value.isdigit():
        number = int(value)
        require(number >= 1, 'Shot numbers start at 1')
        path = local(local(root, 'shots'), f's{number:02d}.png')
        require(path.is_file(), f'Missing {path}')
        return still(path), f's{number:02d}'
    require(Path(value).name == value, f'Put {value} in the panels folder and give its file name only')
    path = local(local(root, 'panels'), value)
    require(path.is_file(), f'Missing {path}')
    with Image.open(path) as opened:
        require(getattr(opened, 'n_frames', 1) == 1, f'Use one ordinary picture for {value}')
        picture = ImageOps.exif_transpose(opened).convert('RGB')
    require(min(picture.size) >= 480, f'{value} is too small. Use at least 480 pixels on the short side.')
    return picture, value


def point(text):
    try:
        x, y = (float(part) for part in text.split(','))
    except ValueError:
        raise argparse.ArgumentTypeError('Write a focus as X,Y between 0 and 1, such as 0.5,0.4') from None
    if not (0 <= x <= 1 and 0 <= y <= 1):
        raise argparse.ArgumentTypeError('Keep both focus values between 0 and 1')
    return x, y


def colour(text):
    try:
        return ImageColor.getrgb(text)[:3]
    except ValueError:
        raise argparse.ArgumentTypeError('Write the backdrop as a colour such as #10141b') from None


def publish(folder, staged, dest, replace):
    if dest.exists():
        require(replace, f'{dest} exists. Add --replace to back it up and replace it.')
        backup = folder / ('previous' + dest.suffix)
        shutil.copy2(dest, backup)
        require(fingerprint(backup) == fingerprint(dest), f'Cannot verify the backup of {dest}')
        print(f'Previous file saved in {backup}')
    staged.replace(dest)
    print(f'Check {dest}')


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('project', type=Path, metavar='PROJECT')
    parser.add_argument('sources', nargs='+', metavar='SOURCE',
                        help='Two or three shot numbers, or picture names in PROJECT/panels')
    parser.add_argument('--shot', type=int, required=True, metavar='N', help='The shot this compare picture fills')
    parser.add_argument('--layout', choices=LAYOUTS, default='rows')
    parser.add_argument('--focus', type=point, action='append', metavar='X,Y',
                        help='The point of each picture to centre in its panel. Give one for all or one each.')
    parser.add_argument('--zoom', type=float, default=1., help='1 fills the panel. Larger values crop closer.')
    parser.add_argument('--seconds', type=float, default=8., help='Clip length. Keep it longer than the shot.')
    parser.add_argument('--grow', type=float, default=.4, help='Seconds each panel takes to rise')
    parser.add_argument('--stagger', type=float, default=.12, help='Seconds between panel starts')
    parser.add_argument('--backdrop', type=colour, default=(16, 20, 27), metavar='COLOUR')
    parser.add_argument('--still-only', action='store_true', help='Write the picture without the clip')
    parser.add_argument('--replace', action='store_true', help='Back up and replace an existing picture and clip')
    args = parser.parse_args()
    require(2 <= len(args.sources) <= 3, 'Give two or three sources')
    require(args.shot >= 1, 'Shot numbers start at 1')
    require(1 <= args.zoom <= 4, 'Keep --zoom between 1 and 4')
    require(.1 <= args.grow <= 2 and 0 <= args.stagger <= 1, 'Use --grow from 0.1 to 2 and --stagger from 0 to 1')
    count = round(args.seconds * FPS)
    settle = round((args.grow + args.stagger * (len(args.sources) - 1)) * FPS)
    require(settle + FPS <= count <= 20 * FPS, 'Use --seconds long enough to hold the finished picture, up to 20')
    focuses = args.focus or [(.5, .5)]
    require(len(focuses) in (1, len(args.sources)), 'Give one --focus for all panels or one for each')
    focuses = focuses * len(args.sources) if len(focuses) == 1 else focuses

    root = project_dir(args.project)
    tag = f's{args.shot:02d}'
    pictures, names = [], []
    for value in args.sources:
        picture, name = source(root, value)
        require(name != tag, f'Shot {args.shot} cannot be one of its own panels')
        pictures.append(picture)
        names.append(name)
    polygons = regions(args.layout, len(pictures))
    final, masks = composite(pictures, polygons, focuses, args.zoom)

    shots = output_dir(root, 'shots')
    picture_dest = local(shots, tag + '.png')
    clip_dest = None if args.still_only else local(output_dir(root, 'clips'), tag + '.mp4')
    for dest in (picture_dest, clip_dest):
        require(dest is None or not dest.is_dir(), f'Expected a file at {dest}')
        require(dest is None or args.replace or not dest.exists(),
                f'{dest} exists. Add --replace to back it up and replace it.')
    folder = Path(tempfile.mkdtemp(prefix='panels-', dir=output_dir(root, 'build')))
    print(f'{tag}  {args.layout}  {" | ".join(names)}  work folder {folder}', flush=True)
    staged = folder / (uuid.uuid4().hex + '.png')
    with staged.open('xb') as out:
        final.save(out, format='PNG')
    still(staged)
    movie = None
    if clip_dest is not None:
        movie = folder / (tag + '.mp4')
        encode(movie, frames(final, masks, polygons, args.backdrop, count, args.grow, args.stagger), count)
    publish(folder, staged, picture_dest, args.replace)
    if movie is not None:
        publish(folder, movie, clip_dest, args.replace)
        print(f'Add "clip_start": 0 to shot {args.shot} in plan.json so the edit opens on the first frame.')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError, RuntimeError, OverflowError,
            struct.error, subprocess.SubprocessError) as error:
        raise SystemExit(f'Compare shot error: {error}') from None
