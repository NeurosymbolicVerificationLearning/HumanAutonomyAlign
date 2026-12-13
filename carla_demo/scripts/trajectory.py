"""Project and composite a route ribbon onto a CARLA camera frame."""

import math

import numpy as np
from PIL import Image, ImageDraw

from .record_scene import EGO_FOV


TEAL = (28, 218, 180, 145)


def route_edges(route, carla, half_width=0.72):
    edges = []
    for side in (-half_width, half_width):
        edge = []
        for pose in route:
            location = pose.transform(carla.Location(y=side, z=0.04))
            edge.append((location.x, location.y, location.z, 1))
        edges.append(np.array(edge))
    return edges


def draw_trajectory(image, edges, first, last, occluder=None):
    if last - first < 2:
        return image.raw_data

    camera = np.array(image.transform.get_inverse_matrix())
    left, right = (edge[first:last] @ camera.T for edge in edges)
    visible = (left[:, 0] > 1) & (right[:, 0] > 1)
    if np.count_nonzero(visible) < 2:
        return image.raw_data
    contour = np.concatenate((left[visible], right[visible][::-1]))
    focal_length = image.width / (2 * math.tan(math.radians(EGO_FOV / 2)))
    x = image.width / 2 + focal_length * contour[:, 1] / contour[:, 0]
    y = image.height / 2 - focal_length * contour[:, 2] / contour[:, 0]
    x0, x1 = max(0, math.floor(min(x))), min(image.width, math.ceil(max(x)) + 1)
    y0, y1 = max(0, math.floor(min(y))), min(image.height, math.ceil(max(y)) + 1)
    if x1 <= x0 or y1 <= y0:
        return image.raw_data

    stencil = Image.new("L", (x1 - x0, y1 - y0))
    draw = ImageDraw.Draw(stencil)
    draw.polygon(list(zip(x - x0, y - y0)), fill=255)
    if occluder is not None:
        # Mask the projected bounds of the vehicle ahead.
        corners = occluder.bounding_box.get_world_vertices(occluder.get_transform())
        box = np.array([(v.x, v.y, v.z, 1) for v in corners]) @ camera.T
        depth = np.maximum(box[:, 0], .1)
        bx = image.width / 2 + focal_length * box[:, 1] / depth - x0
        by = image.height / 2 - focal_length * box[:, 2] / depth - y0
        draw.rectangle((min(bx), min(by), max(bx), max(by)), fill=0)
    pixels = np.frombuffer(image.raw_data, dtype=np.uint8).copy()
    pixels = pixels.reshape(image.height, image.width, 4)
    region = pixels[y0:y1, x0:x1, :3]
    covered = np.asarray(stencil) > 0
    blue_green_red = np.array(TEAL[:3][::-1], dtype=np.uint16)
    alpha = TEAL[3]
    region[covered] = (region[covered].astype(np.uint16) * (255 - alpha)
                       + blue_green_red * alpha) // 255
    return pixels
