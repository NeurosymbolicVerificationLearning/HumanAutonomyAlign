Poly Haven mountain assets, all CC0.

- [Namaqualand Cliff 02](https://polyhaven.com/a/namaqualand_cliff_02), Dario Barresi and Rico Cilliers. The NPZ contains simplified scan geometry derived from the glTF download.
- [Rocks Ground 02](https://polyhaven.com/a/rocks_ground_02), Rob Tuytel. The height map adds surface relief to the gravel shoulders.
- [Alps Field](https://polyhaven.com/a/alps_field), Andreas Mischok. The JPEG is a tone-mapped equirectangular image derived from the 2K HDRI.

The 3D valley uses [Mapzen/AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)
data from the Dolomites, tile [12/2185/1447](https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/2185/1447.png).
The scene rescales the elevation tile to fit the road cut. See the
[upstream terrain attributions](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

The Mine-inspired scene uses a cropped [Death Valley elevation tile](https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/1437/3205.png)
from the same Mapzen/AWS dataset. Its stepped cuts are modeled in the scenario
after the [CARLA Mine_01 documentation](https://carla-ue5.readthedocs.io/en/latest/map_mine/).
