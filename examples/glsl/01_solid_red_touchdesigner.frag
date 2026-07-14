// TouchDesigner GLSL TOP pixel shader: constant red output.
// Do not add a #version line; TouchDesigner supplies it.

layout(location = 0) out vec4 fragColor;

void main()
{
    vec4 color = vec4(1.0, 0.0, 0.0, 1.0);
    fragColor = TDOutputSwizzle(color);
}
