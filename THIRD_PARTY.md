# What gets downloaded

Nothing below is part of this repository. `oc setup` installs it into `~/.cache/opus-cinema` on your machine, under each project's own licence.

| Tool                                                                               | Version | Licence          | Used for                            |
| ---------------------------------------------------------------------------------- | ------- | ---------------- | ----------------------------------- |
| [three.js](https://github.com/mrdoob/three.js)                                     | 0.188.0 | MIT              | 3D and shaders                      |
| [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer)          | 0.0.28  | MIT              | path tracing                        |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh)                      | 0.10.1  | MIT              | path tracing                        |
| [playwright-core](https://github.com/microsoft/playwright)                         | 1.66.1  | Apache-2.0       | driving the browser                 |
| [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static)                       | 5.3.0   | GPL-3.0-or-later | encoding; run as a separate program |
| [@ffprobe-installer/ffprobe](https://github.com/SavageCore/node-ffprobe-installer) | 2.1.2   | LGPL-2.1         | reading media files                 |

With `oc setup --voice`:

| Tool                                                                                     | Version | Licence            | Used for                      |
| ---------------------------------------------------------------------------------------- | ------- | ------------------ | ----------------------------- |
| [kokoro-js](https://github.com/hexgrad/kokoro) and the Kokoro-82M voice model            | 1.2.1   | Apache-2.0         | speaking                      |
| [@huggingface/transformers](https://github.com/huggingface/transformers.js)              | 3.8.1   | Apache-2.0         | running the models            |
| [Whisper base](https://huggingface.co/onnx-community/whisper-base_timestamped) by OpenAI |         | see its model page | hearing words and their times |

With `oc setup --camera`:

| Tool                               | Version | Licence          | Used for                                                                           |
| ---------------------------------- | ------- | ---------------- | ---------------------------------------------------------------------------------- |
| [Blender](https://www.blender.org) | 5.2.6   | GPL-3.0-or-later | filming sets and drafts; run as a separate program. What you make with it is yours |

With `oc props get`:

|                                                                     | Licence | Used for                                                                        |
| ------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------- |
| Models, surfaces and skies from [Poly Haven](https://polyhaven.com) | CC0     | dressing the set. Each film folder keeps a list of what it used and who made it |
