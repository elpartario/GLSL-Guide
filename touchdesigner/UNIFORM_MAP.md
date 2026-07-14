# Uniform Map

This file documents the external-value contract for `08_dunes_touchdesigner.frag`.

| Uniform | GLSL type | Expected range | Meaning | Suggested TouchDesigner source |
|---|---|---:|---|---|
| `uTime` | `float` | seconds | Drives terrain travel and animated grain | `absTime.seconds` or Timer CHOP |
| `uLfo` | `float` | `-1..1` | Gates global intensity; negative values are clamped by the shader | LFO CHOP → Null CHOP |
| `uMouse.x` | `float` component | `0..1` | Controls camera orbit and terrain frequency | Constant/Mouse In/MIDI CHOP |
| `uMouse.y` | `float` component | `0..1`, Y-up contract | Controls camera height and terrain amplitude | Constant/Mouse In/MIDI CHOP |
| `uColor` | `vec4` | `0..1` per component | Multiplies final intensity by an RGB color | GLSL TOP Color uniform/custom parameter |

## Data path

```text
TouchDesigner control source
        ↓
optional normalize/filter/lag
        ↓
stable Null CHOP or custom parameter
        ↓
GLSL TOP uniform parameter/expression
        ↓
uniform upload
        ↓
all fragment invocations read the value
```

## Browser-name conversion

| Original WebGL name | TouchDesigner name | Change |
|---|---|---|
| `time` | `uTime` | Bind from TouchDesigner time source |
| `lfoJs` | `uLfo` | Bind from LFO/audio control |
| `mouse` | `uMouse` | Use explicit `0..1`, Y-up contract |
| `resolution` | built-in `uTDOutputInfo.res.zw` | No custom uniform needed |
| `gl_FragColor` | `fragColor` | Declare output and use `TDOutputSwizzle` |
