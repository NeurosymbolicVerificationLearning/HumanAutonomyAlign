"""Scripted CARLA driving styles on a narrow, two-way mountainside road."""

import math
import random
from pathlib import Path

import numpy as np
from PIL import Image

from ..scripts.record_scene import FPS, run_recorder
from ..scripts.trajectory import draw_trajectory, route_edges


LANE_CENTER = 1.55
ROAD_EDGE = 3.25
SPEED = 10
LENGTH = 320
DURATION = 15
TIME_SCALE = 20 / DURATION  # Fit the full 20-second maneuver into the clip.
STYLES = ("aggressive", "medium", "conservative")
LEAD_SPEED = 4.5
FOLLOW_GAP = 14  # Center-to-center distance keeps the opposing lane visible.
PASS_TIME = 13.5  # Oncoming car passes the medium driver at about 12.9 s.
ASSETS = Path(__file__).resolve().parents[1] / "assets" / "mountain"
ASPHALT = "/Game/Carla/Static/GenericMaterials/Roads/MI_Road_Asphalt_B.MI_Road_Asphalt_B"
EDGE_PAINT = (
    "/Game/Carla/Static/GenericMaterials/Vehicles/CarPaints/"
    "MI_CarPaint_Matte_White01.MI_CarPaint_Matte_White01"
)
CENTER_PAINT = (
    "/Game/Carla/Static/GenericMaterials/Roads/"
    "MI_Road_Asphalt_B_LaneMarkingYellow.MI_Road_Asphalt_B_LaneMarkingYellow"
)
DRY_EARTH = "/Game/Carla/Static/GenericMaterials/Ground/MI_Dirt.MI_Dirt"
RAIL_METAL = "/Game/Carla/Static/GuardRail/Materials/GuardRail/MI_Guardrail.MI_Guardrail"


def center(x):
    return 7 * math.sin(x / 34)


def elevation(x):
    return 34 + 1.6 * math.sin(x / 49)


def surface(carla, x, offset, height=0):
    return carla.Location(x=x, y=center(x) + offset, z=elevation(x) + height)


def strip(world, rows, material, reverse=False):
    width = len(rows[0])
    vertices = [axis for row in rows for point in row for axis in (point.x, point.y, point.z)]
    triangles = []
    for row in range(len(rows) - 1):
        for col in range(width - 1):
            a = row * width + col
            b = a + width
            faces = (a, b, a + 1, a + 1, b, b + 1)
            triangles.extend(faces if reverse else reversed(faces))
    world.spawn_custom_mesh(vertices, triangles, material)


def add_cliff_scans(world):
    with np.load(ASSETS / "cliff-scan.npz") as scan:
        vertices = scan["vertices"]
        triangles = scan["triangles"]

    for tile, position in enumerate(range(2, LENGTH + 10, 16)):
        reflected = tile % 3 == 1
        x = position + vertices[:, 0] * (-1 if reflected else 1)
        y = 6.8 + 1.5 * np.sin(x / 21) - vertices[:, 2] * .82
        y += 7 * np.sin(x / 34)
        z = 32.9 + 1.6 * np.sin(x / 49) + vertices[:, 1] * (1.5 + .18 * (tile % 4))
        winding = triangles if reflected else triangles[:, ::-1]
        world.spawn_custom_mesh(np.column_stack((x, y, z)).ravel().tolist(),
                                winding.ravel().tolist(), "dirt")


def add_rocky_shoulders(world, carla):
    with Image.open(ASSETS / "rocky-ground-height.jpg") as image:
        relief = np.asarray(image.convert("L"), dtype=np.float32) / 255
    for side in (-1, 1):
        rows = []
        widths = (0, .12, .27, .45, .62)
        if side > 0:
            widths += (1.4, 2.4, 3.6, 5, 7)
        for i, x in enumerate(np.arange(0, LENGTH + .25, .25)):
            row = []
            for j, width in enumerate(widths):
                bump = (relief[(i * 67) % relief.shape[0], (j * 91) % relief.shape[1]] - .5)
                height = -.025 - width * .06 + bump * min(.17, width)
                row.append(surface(carla, float(x), side * (ROAD_EDGE + width), float(height)))
            rows.append(row)
        strip(world, rows, "dirt", reverse=side < 0)


def add_valley_terrain(world):
    """Build a dry basin and eroded distant ridges beyond the road cut."""
    with Image.open(ASSETS / "badlands-elevation.png") as image:
        rgb = np.asarray(image.convert("RGB"), dtype=np.float32)[18:224:2, 62:250:2]
    heights = rgb[:, :, 0] * 256 + rgb[:, :, 1] + rgb[:, :, 2] / 256 - 32768
    low, high = np.percentile(heights, (5, 97))
    relief = np.clip((heights - low) / (high - low), 0, 1.15)
    across = np.linspace(-248, -1430, relief.shape[1])
    along = np.linspace(-540, 1130, relief.shape[0])

    x, y = np.meshgrid(along, across, indexing="ij")
    # Feather the valley floor into the base of the road's cliff.
    blend = np.clip((-y - 248) / 255, 0, 1)
    blend = blend**2 * (3 - 2 * blend)
    ridges = (4 * np.sin(x / 31 + y / 47) * np.cos(y / 34)
              + 2 * np.sin(x / 11 + y / 16))
    crest = 50 + 13 * np.sin(x / 90) + 6 * np.sin(x / 33 + .8)
    z = crest + blend * (45 + 188 * relief + ridges)
    vertices = np.stack((x, y, z), axis=-1).ravel().tolist()
    grade_x, grade_y = np.gradient(z, along, across)
    grade = np.hypot(grade_x, grade_y)
    width = relief.shape[1]
    triangles = []
    for row in range(relief.shape[0] - 1):
        for col in range(width - 1):
            a = row * width + col
            b = a + width
            triangles.extend((a, b, a + 1, a + 1, b, b + 1))

    world.spawn_custom_mesh(vertices, triangles, DRY_EARTH)

    add_valley_outcrops(world, x, y, z, grade)


def add_opposite_cut(world, carla):
    """Connect the pit floor to the eroded ridges with visible cut benches."""
    profile = (
        (-124, -46), (-154, -45), (-171, -43), (-181, -38),
        (-191, -17), (-197, -14), (-211, -13), (-215, -10),
        (-225, 17), (-230, 21), (-238, 22), (-243, 26),
        (-248, 50),
    )
    rows = []
    for x in range(-535, 1131, 4):
        relief = 13 * math.sin(x / 90) + 6 * math.sin(x / 33 + .8)
        row = []
        for index, (offset, height) in enumerate(profile):
            edge = index / (len(profile) - 1)
            scour = math.sin(x / 7 + index * .48) * math.sin(math.pi * edge)
            row.append(carla.Location(
                x=x,
                y=offset + 2.5 * scour,
                z=height + relief * edge + 3.5 * scour,
            ))
        rows.append(row)
    strip(world, rows, "dirt", reverse=True)


def add_valley_outcrops(world, x, y, z, grade):
    """Break up the slope with small, embedded sections of the cliff scan."""
    with np.load(ASSETS / "cliff-scan.npz") as scan:
        vertices = scan["vertices"]
        triangles = scan["triangles"][:, ::-1]

    rng = random.Random(81)
    for row in range(5, x.shape[0] - 5, 5):
        for col in range(9, 43, 5):
            if grade[row, col] < .22 or rng.random() > .52:
                continue
            angle = rng.uniform(0, math.tau)
            scale = rng.uniform(.45, 1.25)
            east, north = vertices[:, 0] * scale, -vertices[:, 2] * scale
            xx = x[row, col] + east * math.cos(angle) - north * math.sin(angle)
            yy = y[row, col] + east * math.sin(angle) + north * math.cos(angle)
            zz = z[row, col] - 2.1 * scale + vertices[:, 1] * scale
            world.spawn_custom_mesh(np.column_stack((xx, yy, zz)).ravel().tolist(),
                                    triangles.ravel().tolist(), "dirt")


def add_guardrail(world, carla):
    """Place a low galvanized rail and posts on the drop-off side."""
    offset = -3.62
    profile = ((-.04, .46), (.035, .52), (-.035, .61),
               (.035, .70), (-.04, .76))
    rows = []
    for x in range(LENGTH + 1):
        # Lower the terminal sections into the shoulder.
        drop = .48 * max(0, 1 - min(x, LENGTH - x) / 4)
        rows.append([surface(carla, x, offset + dy, height - drop)
                     for dy, height in profile])
    strip(world, rows, RAIL_METAL, reverse=True)

    vertices = []
    triangles = []
    for x in range(4, LENGTH, 4):
        a = len(vertices) // 3
        for height in (-.32, .70):
            for dx, dy in ((-.055, -.055), (.055, -.055), (.055, .055), (-.055, .055)):
                point = surface(carla, x + dx, offset - .085 + dy, height)
                vertices.extend((point.x, point.y, point.z))
        for side in range(4):
            corner = a + side
            following = a + (side + 1) % 4
            triangles.extend((corner, corner + 4, following, following, corner + 4, following + 4))
    world.spawn_custom_mesh(vertices, triangles, RAIL_METAL)


def build_landscape(world, carla):
    road = range(0, LENGTH + 1, 2)
    strip(world, [[surface(carla, x, -ROAD_EDGE), surface(carla, x, ROAD_EDGE)] for x in road], ASPHALT)

    rng = random.Random(29)
    for wall, material, reverse in [
        ([(6.8, -.12), (7.3, -.06), (8, 2), (8.7, 5.5), (10, 10),
          (12, 17), (15, 22), (32, 24), (65, 16)], "dirt", False),
        # Cut faces separated by benches along the rim of the basin.
        ([(-3.25, -.02), (-3.9, -.06), (-5.3, -1.4), (-9, -13),
          (-11, -20), (-21, -21.5), (-25, -22.5), (-30, -34),
          (-36, -43), (-55, -44.5), (-62, -46), (-73, -59),
          (-96, -68), (-140, -82)], "dirt", True),
    ]:
        rows = []
        for x in range(-20, LENGTH + 31, 5):
            row = []
            for col, (offset, height) in enumerate(wall):
                jitter = min(col, 4)
                wave = math.sin(x / (13 + col) + col) * jitter
                row.append(surface(carla, x, offset + rng.uniform(-.26, .26) * jitter,
                                   height + wave + rng.uniform(-.55, .55) * jitter))
            rows.append(row)
        strip(world, rows, material, reverse)

    add_valley_terrain(world)
    add_opposite_cut(world, carla)
    add_cliff_scans(world)
    add_rocky_shoulders(world, carla)
    add_guardrail(world, carla)

    for offset in (-3.02, 3.02):
        strip(world, [[surface(carla, x, offset - .035, .024),
                       surface(carla, x, offset + .035, .024)] for x in road], EDGE_PAINT)
    for x in range(0, LENGTH - 3, 7):
        strip(world, [[surface(carla, end, -.06, .025), surface(carla, end, .06, .025)]
                      for end in (x, x + 3)], CENTER_PAINT)


def ramp_distance(seconds, duration):
    """Integral of a smooth speed change from zero to one, then cruising."""
    if seconds >= duration:
        return seconds - duration / 2
    u = max(0, seconds) / duration
    return duration * u**3 * (1 - u / 2)


def ego_position(seconds, style):
    x = 20 + SPEED * seconds
    if style != "aggressive":
        # Each speed ramp averages half the initial closing speed.
        closing = SPEED - LEAD_SPEED
        braking = 2 * (42 - 20 - FOLLOW_GAP) / closing
        x -= closing * ramp_distance(seconds, braking)
        if style == "medium":
            # Build speed in our own lane before pulling out.
            x += closing * ramp_distance(seconds - 12, 3.4)
    return min(x, LENGTH - 35)


PASS_X = ego_position(PASS_TIME, "medium")


def lane_offset(x, style="aggressive"):
    def smooth(value):
        value = max(0, min(1, value))
        return value**3 * (10 - 15 * value + 6 * value**2)

    if style == "conservative":
        return LANE_CENTER
    if style == "medium":
        out = smooth((x - PASS_X) / 19)
        back = smooth((x - 127) / 22)
    else:
        out = smooth((x - 36) / 18)
        back = smooth((x - 78) / 20)
    return LANE_CENTER * (1 - 2 * out + 2 * back)


def pose(carla, x, lane, reverse=False):
    offset = lane(x)
    tangent = (center(x + .1) + lane(x + .1) - center(x - .1) - lane(x - .1)) / .2
    yaw = math.degrees(math.atan2(tangent, 1)) + 180 * reverse
    return carla.Transform(surface(carla, x, offset), carla.Rotation(yaw=yaw))


def setup(world, carla, cleanup, ego_blueprint, style="aggressive"):
    if world.get_map().name.rsplit("/", 1)[-1] != "EmptyMap":
        raise RuntimeError("The custom mountainside terrain requires EmptyMap.")
    build_landscape(world, carla)
    world.set_weather(carla.WeatherParameters(
        cloudiness=29, sun_altitude_angle=29, sun_azimuth_angle=305,
        fog_density=16, fog_distance=110,
    ))

    def place(actor_pose):
        actor_pose.location.z += .22
        return actor_pose

    def spawn(blueprint, actor_pose):
        actor = world.spawn_actor(blueprint, place(actor_pose))
        cleanup.callback(actor.destroy)
        actor.set_simulate_physics(False)
        return actor

    same_lane = lambda x: LANE_CENTER
    opposing_lane = lambda x: -LANE_CENTER
    lane = lambda x: lane_offset(x, style)
    ego = spawn(ego_blueprint, pose(carla, 20, lane))
    blueprints = world.get_blueprint_library()
    slow_blueprint = blueprints.find("vehicle.nissan.patrol")
    slow_blueprint.set_attribute("color", "140,72,32")
    slow = spawn(slow_blueprint, pose(carla, 42, same_lane))
    oncoming = spawn(blueprints.find("vehicle.lincoln.mkz"),
                     pose(carla, 200, opposing_lane, reverse=True))

    step = .5
    route = [pose(carla, i * step, lane) for i in range(int(LENGTH / step))]
    edges = route_edges(route, carla, half_width=.62)
    ego_x, lead_x = 20, 42

    def advance(frame):
        nonlocal ego_x, lead_x
        seconds = frame / FPS * TIME_SCALE
        ego_x = ego_position(seconds, style)
        lead_x = min(42 + LEAD_SPEED * seconds, LENGTH - 12)
        ego.set_transform(place(pose(carla, ego_x, lane)))
        slow.set_transform(place(pose(carla, lead_x, same_lane)))
        oncoming.set_transform(place(pose(carla, max(5, 200 - 8.8 * seconds),
                                           opposing_lane, reverse=True)))

    def annotate(image):
        # Show the lane change as the car approaches the decision point.
        if ego_x < 33:
            return image.raw_data
        # Stop the ribbon at the rear of the lead vehicle while following.
        end = ego_x + 34
        start = ego_x + 5
        if style == "conservative" or (style == "medium" and ego_x < PASS_X):
            start = ego_x + 3
            end = lead_x - 2.5
        return draw_trajectory(image, edges, math.ceil(start / step),
                               min(len(route), math.ceil(end / step)),
                               occluder=slow if lead_x > ego_x + 3 else None)

    return ego, advance, annotate


if __name__ == "__main__":
    run_recorder(setup, script=__file__, duration=DURATION, town="EmptyMap", styles=STYLES)
