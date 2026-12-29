# SimReady Low-Poly

English | [한국어](README.ko.md) | [日本語](README.ja.md)

Low-poly versions of 10 NVIDIA SimReady 3D models, 17.14 MB reduced to 337.4 KB. The files are plain GLB with vertex colors and no textures, so three.js and other glTF 2.0 viewers that support `KHR_mesh_quantization` open them directly.

![Original on the left, low-poly on the right](compare.png)

## Attribution

- Original 3D models: **NVIDIA SimReady**, [nvidia/simready-assets](https://huggingface.co/datasets/nvidia/simready-assets)
- GLB conversion used as input: **codepawl**, [codepawl/simready-glb](https://huggingface.co/datasets/codepawl/simready-glb)
- Low-poly modification: **ff-1204**
- License: [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)

If you reuse these models, keep this credit line:

```text
"SimReady Low-Poly" by ff-1204, modified from NVIDIA SimReady (https://huggingface.co/datasets/nvidia/simready-assets) via codepawl/simready-glb (https://huggingface.co/datasets/codepawl/simready-glb), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
```

## Changes from the original

- Reduced the number of triangles and removed surfaces that cannot be seen from outside
- Removed textures and normals, and baked the colors into vertices
- Merged all parts into one mesh, and removed joints, mass and collision data
- Made the beer bottle glass opaque and left out its label

## Models

| Group | Model | Triangles | Size |
|---|---|---|---|
| Food & drink | [Beer bottle](lowpoly/food/food_beverage_beerBottle_a01.glb) | 8,856 → 300 | 124.9 KB → 4.9 KB |
| Food & drink | [Eggplant](lowpoly/food/food_produce_eggplant_a01.glb) | 1,884 → 500 | 137.4 KB → 7.4 KB |
| Packaging & containers | [Cardboard box](lowpoly/packaging/box_cardboard_a01.glb) | 554 → 300 | 55.9 KB → 4.7 KB |
| Packaging & containers | [Plastic drum](lowpoly/packaging/drum_plastic_blue_a01.glb) | 27,858 → 498 | 235.8 KB → 7.2 KB |
| Logistics & storage | [Pallet](lowpoly/logistics/pallet_a01.glb) | 2,052 → 300 | 248.6 KB → 5.1 KB |
| Logistics & storage | [Storage rack](lowpoly/logistics/rack_bulk_storage_a03.glb) | 323,200 → 5,846 | 3.47 MB → 62.7 KB |
| Logistics & storage | [Forklift](lowpoly/logistics/vehicle_forklift_blue_a01.glb) | 329,784 → 5,026 | 2.55 MB → 96.2 KB |
| Tools & workshop | [Cordless drill](lowpoly/tools/powerTool_drill_b01.glb) | 151,101 → 1,684 | 1.20 MB → 22.5 KB |
| Automotive parts | [V8 engine](lowpoly/automotive/engineAssembly_v8_engine_a01.glb) | 958,715 → 7,611 | 7.40 MB → 99.1 KB |
| Furniture & office | [Office chair](lowpoly/furniture/chair_office_fabric_manager_a01.glb) | 91,424 → 1,963 | 1.72 MB → 27.5 KB |

## Classification

[catalog.csv](catalog.csv) sorts all 2,595 models of the source dataset into 12 groups. Only the 10 models above are included as low-poly files.

| Folder | Group | Models in source | Included here |
|---|---|---:|---:|
| `food` | Food & drink | 531 | 2 |
| `kitchen` | Kitchen & tableware | 225 | 0 |
| `packaging` | Packaging & containers | 255 | 2 |
| `logistics` | Logistics & storage | 157 | 3 |
| `tools` | Tools & workshop | 403 | 1 |
| `automotive` | Automotive parts | 283 | 1 |
| `medical` | Medical | 215 | 0 |
| `furniture` | Furniture & office | 78 | 1 |
| `safety` | Safety & signs | 95 | 0 |
| `cleaning` | Cleaning & waste | 66 | 0 |
| `facility` | Building & facility | 110 | 0 |
| `hobby` | Stationery, art & misc | 177 | 0 |

## Notes

- This project is not made, sponsored or endorsed by NVIDIA or codepawl.
- NVIDIA and SimReady are names of NVIDIA Corporation. The CC BY 4.0 license does not grant trademark rights.
- The models are provided as is, without warranties.
