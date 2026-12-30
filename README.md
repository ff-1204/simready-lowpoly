# SimReady Low-Poly

English | [한국어](README.ko.md) | [日本語](README.ja.md)

**[Open the explorer](https://ff-1204.github.io/simready-lowpoly/?lang=en)**: search the models, view them in 3D and download GLB files in your browser.

Low-poly versions of 2,594 NVIDIA SimReady 3D models, 3.14 GB reduced to 78.1 MB. The files are plain GLB with vertex colors and no textures, so three.js and other glTF 2.0 viewers that support `KHR_mesh_quantization` open them directly.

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
- Made glass with low transmission opaque, and blurred or removed labels and print

## Models

File sizes and triangle counts for every model are in [lowpoly/report.json](lowpoly/report.json).

## Classification

[catalog.csv](catalog.csv) sorts all 2,595 models of the source dataset into 12 groups. 2,594 of them are converted; `set_office_main_a01` is left out because its shape breaks when reduced.

| Folder | Group | Models in source | Included here | Size | Preview |
|---|---|---:|---:|---:|---|
| `food` | Food & drink | 531 | 531 | 9.4 MB | [View](preview/food.png) |
| `kitchen` | Kitchen & tableware | 225 | 225 | 2.7 MB | [View](preview/kitchen.png) |
| `packaging` | Packaging & containers | 255 | 255 | 6.8 MB | [View](preview/packaging.png) |
| `logistics` | Logistics & storage | 157 | 157 | 10.4 MB | [View](preview/logistics.png) |
| `tools` | Tools & workshop | 403 | 403 | 16.0 MB | [View](preview/tools.png) |
| `automotive` | Automotive parts | 283 | 283 | 13.3 MB | [View](preview/automotive.png) |
| `medical` | Medical | 215 | 215 | 6.2 MB | [View](preview/medical.png) |
| `furniture` | Furniture & office | 78 | 77 | 1.3 MB | [View](preview/furniture.png) |
| `safety` | Safety & signs | 95 | 95 | 2.8 MB | [View](preview/safety.png) |
| `cleaning` | Cleaning & waste | 66 | 66 | 1.2 MB | [View](preview/cleaning.png) |
| `facility` | Building & facility | 110 | 110 | 5.0 MB | [View](preview/facility.png) |
| `hobby` | Stationery, art & misc | 177 | 177 | 3.1 MB | [View](preview/hobby.png) |

## Notes

- This project is not made, sponsored or endorsed by NVIDIA or codepawl.
- NVIDIA and SimReady are names of NVIDIA Corporation. The CC BY 4.0 license does not grant trademark rights.
- The models are provided as is, without warranties.
