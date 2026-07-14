// Display the terrain function directly as a 2D scalar field.

uniform float uTime;
uniform vec2 uMouse; // expected 0..1

layout(location = 0) out vec4 fragColor;

float terrain(vec3 p)
{
    return abs(
        sin(p.x * 1.7 + sin(p.z * 0.6) * 1.5)
        + 0.5 * sin(p.z * 2.3 + 11.0)
        + 0.3 * sin((p.x + p.z) * 4.1 + 3.0)
    ) * 0.4;
}

void main()
{
    vec2 resolution = uTDOutputInfo.res.zw;
    vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;

    float frequency = 0.35 + 1.6 * uMouse.x;
    vec3 samplePosition = vec3(
        uv.x * 8.0 * frequency,
        0.0,
        uv.y * 8.0 * frequency + uTime * 0.5
    );

    float value = terrain(samplePosition);
    fragColor = TDOutputSwizzle(vec4(value, 0.0, 0.0, 1.0));
}
