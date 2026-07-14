# TouchDesigner Build Checklist

## Minimal image chain

```text
Text DAT: dunes_pixel
        ↓ assigned as Pixel Shader DAT
GLSL TOP: dunes_glsl
        ↓
Null TOP: out_dunes
```

## Shader setup

- Use a current TouchDesigner build and GLSL TOP.
- Use vertex/pixel mode.
- Do not add a manual `#version` line.
- Assign `examples/glsl/08_dunes_touchdesigner.frag` to a Text DAT.
- Declare `layout(location = 0) out vec4 fragColor;`.
- Write final output through `TDOutputSwizzle`.
- Start at 1280 × 720 or below while debugging.

## Uniform bindings

| Uniform | Suggested binding |
|---|---|
| `uTime` | `absTime.seconds` or Timer CHOP seconds |
| `uLfo` | `op('null_lfo')[0]` |
| `uMouse.x` | `op('null_mouse')['mousex']` |
| `uMouse.y` | `op('null_mouse')['mousey']` |
| `uColor` | GLSL TOP color uniform, e.g. `(1.0, 0.03, 0.01, 1.0)` |

## Control CHOPs

```text
Constant CHOP mouse_controls
    mousex = 0.5
    mousey = 0.5
        ↓
Null CHOP null_mouse
```

```text
LFO CHOP lfo_gate, sine, output -1..1
        ↓
Null CHOP null_lfo
```

## Coordinate test

Load `02_uv_debug_touchdesigner.frag` first. Confirm horizontal red and vertical green gradients. Add exactly one vertical flip only if the intended orientation requires it.

## Debug order

1. Solid red.
2. UV gradient.
3. Time pulse.
4. Mouse/uniform display.
5. Terrain field.
6. Ray direction.
7. Step count.
8. Full shader.

## Output color

Recommended red:

```text
R 1.00
G 0.03
B 0.01
A 1.00
```

## Common mistakes

- Legacy `gl_FragColor` in a modern GLSL context.
- Missing `TDOutputSwizzle`.
- A uniform declared but not used, so it is optimized out.
- Mouse Y flipped in both CHOPs and shader.
- Incorrect operator-relative path.
- Running immediately at 4K while debugging.
- Treating grain speckles as persistent particles.
