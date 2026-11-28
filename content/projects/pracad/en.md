## Why

I know Blender well, but I missed "mathematical" modelling for 3D printing. SolidWorks can crash and opens a hundred windows. praCAD is my own CAD for macOS, aimed straight at a Bambu Lab printer.

## What it does

- **parts** with a feature tree: a constrained sketcher, extrude, revolve, fillets, shell, patterns, mirror,
- **assemblies with joints**: revolute, slider, live collisions while dragging,
- **2D drawings** with projections, sections and dimensions, PDF export,
- 3MF export with colours, STL and STEP; STEP/STL/3MF/OBJ import,
- **Changes**: a visual diff between git commits.

The geometry kernel (OpenCASCADE) runs in a separate process, so a geometry error is a red feature in the tree, not a closed window. Every change saves itself.

On the screenshots: a robotic mower project.
