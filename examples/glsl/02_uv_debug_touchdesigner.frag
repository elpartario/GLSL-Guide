// Coordinate diagnostic.
// Red represents normalized horizontal position.
// Green represents normalized vertical position.

layout(location = 0) out vec4 fragColor;

void main()
{
    vec2 resolution = uTDOutputInfo.res.zw;
    vec2 uv01 = gl_FragCoord.xy / resolution;

    fragColor = TDOutputSwizzle(vec4(uv01.x, uv01.y, 0.0, 1.0));
}
