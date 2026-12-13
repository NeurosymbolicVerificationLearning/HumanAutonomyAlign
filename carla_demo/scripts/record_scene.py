#!/usr/bin/env python3
"""Record a CARLA drive or a scenario supplied by a caller."""

import argparse
from contextlib import ExitStack
from datetime import date
from functools import partial
from pathlib import Path
from queue import Empty, Queue
import math
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory


FPS = 30
WIDTH = 1280
HEIGHT = 720
EGO_WIDTH = 2560
EGO_HEIGHT = 1440
TIMEOUT = 10.0
EGO_FOV = 65


def hold_green(light, carla, cleanup):
    group = light.get_group_traffic_lights() or [light]
    for member in group:
        cleanup.callback(member.freeze, member.is_frozen())
        cleanup.callback(member.set_state, member.get_state())
    for member in group:
        member.freeze(True)
        member.set_state(carla.TrafficLightState.Red)
    light.set_state(carla.TrafficLightState.Green)


def record_scene(args, carla, ffmpeg, setup=None):
    client = carla.Client(args.host, args.port)
    client.set_timeout(TIMEOUT)
    world = client.load_world(args.town) if args.town else client.get_world()
    original_settings = world.get_settings()
    if original_settings.synchronous_mode:
        raise RuntimeError("Use a CARLA world in asynchronous mode so this script can own the ticks.")

    with ExitStack() as cleanup:
        settings = world.get_settings()
        settings.synchronous_mode = True
        settings.fixed_delta_seconds = 1 / FPS
        settings.no_rendering_mode = False
        cleanup.callback(world.apply_settings, original_settings)
        world.apply_settings(settings)

        blueprints = world.get_blueprint_library()
        vehicle_blueprint = blueprints.find("vehicle.tesla.model3")
        advance = None
        annotate = None
        if setup is not None:
            vehicle, advance, annotate = setup(world, carla, cleanup, vehicle_blueprint)
            camera_pose = carla.Transform(
                carla.Location(x=0.5, y=-0.32, z=1.25), carla.Rotation(pitch=-2)
            )
        else:
            traffic_manager = client.get_trafficmanager()
            cleanup.callback(traffic_manager.set_synchronous_mode, False)
            traffic_manager.set_synchronous_mode(True)
            for spawn_point in world.get_map().get_spawn_points():
                vehicle = world.try_spawn_actor(vehicle_blueprint, spawn_point)
                if vehicle is not None:
                    break
            else:
                raise RuntimeError("No available vehicle spawn point in this town.")
            cleanup.callback(vehicle.destroy)
            vehicle.set_autopilot(True, traffic_manager.get_port())
            camera_pose = carla.Transform(
                carla.Location(x=-6, z=3), carla.Rotation(pitch=-12)
            )

        camera_blueprint = blueprints.find("sensor.camera.rgb")
        width, height = WIDTH, HEIGHT
        if setup is not None:
            width, height = EGO_WIDTH, EGO_HEIGHT
            camera_blueprint.set_attribute("fov", str(EGO_FOV))
        camera_blueprint.set_attribute("image_size_x", str(width))
        camera_blueprint.set_attribute("image_size_y", str(height))
        camera = world.spawn_actor(
            camera_blueprint,
            camera_pose,
            attach_to=vehicle,
            attachment_type=carla.AttachmentType.Rigid,
        )
        cleanup.callback(camera.destroy)
        frames = Queue()
        camera.listen(frames.put)
        cleanup.callback(camera.stop)

        output = args.output.resolve()
        output.parent.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=output.parent) as temporary:
            video = Path(temporary) / "recording.mp4"
            command = [
                ffmpeg, "-hide_banner", "-loglevel", "error",
                "-f", "rawvideo", "-pixel_format", "bgra",
                "-video_size", f"{width}x{height}", "-framerate", str(FPS),
                "-i", "pipe:0", "-c:v", "libx264", "-pix_fmt", "yuv420p",
                "-crf", "17" if setup is not None else "23",
                "-movflags", "+faststart", str(video),
            ]
            with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
                try:
                    for index in range(round(args.seconds * FPS)):
                        if advance is not None:
                            advance(index)
                        frame = world.tick()
                        image = frames.get(timeout=TIMEOUT)
                        while image.frame < frame:
                            image = frames.get(timeout=TIMEOUT)
                        if image.frame != frame:
                            raise RuntimeError(f"Expected camera frame {frame}, got {image.frame}.")
                        pixels = annotate(image) if annotate is not None else image.raw_data
                        encoder.stdin.write(pixels)
                    encoder.stdin.close()
                    if encoder.wait() != 0:
                        raise RuntimeError("FFmpeg failed to encode the video.")
                except Empty as exc:
                    encoder.kill()
                    raise RuntimeError("Timed out waiting for a CARLA camera frame.") from exc
                except BaseException:
                    encoder.kill()
                    raise
            video.replace(output)

    print(f"Saved {output}")


def reserve_recording_path(folder, script_name, height, recording_date):
    """Reserve the next numbered file for this script across all dates."""
    folder.mkdir(parents=True, exist_ok=True)
    pattern = re.compile(rf"\d{{8}}_{re.escape(script_name)}_v(\d+)_\d+p\.mp4")
    versions = (pattern.fullmatch(path.name) for path in folder.iterdir())
    version = max((int(match[1]) for match in versions if match), default=0) + 1
    while True:
        path = folder / f"{recording_date:%Y%m%d}_{script_name}_v{version:02d}_{height}p.mp4"
        try:
            path.touch(exist_ok=False)
        except FileExistsError:
            version += 1
        else:
            return path


def run_recorder(setup=None, script=__file__, duration=15, minimum_frames=1, town=None, styles=None):
    """Run the recorder CLI with an optional ego-view scenario.

    The setup callback receives the world, CARLA module, cleanup stack, and
    vehicle blueprint. It returns the ego vehicle, a frame-index callback,
    and a camera-frame callback that returns BGRA pixels. Either frame
    callback may be None.
    """
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1", help="CARLA server host")
    parser.add_argument("--port", type=int, default=2000, help="CARLA server RPC port")
    parser.add_argument("--town", default=town, help="CARLA map to load before recording")
    parser.add_argument("--seconds", type=float, default=duration, help="Video duration in seconds")
    parser.add_argument("--output", type=Path, help="Override the dated, numbered MP4 path")
    if styles:
        parser.add_argument("--style", choices=styles, default=styles[0])
    args = parser.parse_args()
    if styles:
        setup = partial(setup, style=args.style)
        script = Path(script).with_stem(f"{Path(script).stem}_{args.style}")
    if not math.isfinite(args.seconds) or args.seconds < 1 / FPS:
        parser.error(f"--seconds must be finite and at least {1 / FPS:g}.")
    if args.output is not None and args.output.suffix.lower() != ".mp4":
        parser.error("--output must end in .mp4.")
    if round(args.seconds * FPS) < minimum_frames:
        parser.error(f"--seconds must include at least {minimum_frames} frames.")
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        parser.error("Install FFmpeg with libx264 and put it on PATH.")
    try:
        import carla
    except ImportError:
        parser.error("Install the CARLA Python API matching your server version.")

    reserved_output = None
    try:
        if args.output is None:
            folder = Path(__file__).resolve().parents[1] / "recordings"
            height = EGO_HEIGHT if setup is not None else HEIGHT
            reserved_output = reserve_recording_path(folder, Path(script).stem, height, date.today())
            args.output = reserved_output
        record_scene(args, carla, ffmpeg, setup)
    except (OSError, RuntimeError) as exc:
        parser.exit(1, f"Recording failed: {exc}\n")
    except KeyboardInterrupt:
        parser.exit(130, "Recording interrupted.\n")
    finally:
        if reserved_output is not None and reserved_output.stat().st_size == 0:
            reserved_output.unlink()


if __name__ == "__main__":
    run_recorder()
