// Visualize the camera ray direction as RGB.
// Direction components are remapped from approximately -1..1 to 0..1.

uniform vec2 uMouse; // expected 0..1, with y increasing upward

layout(location = 0) out vec4 fragColor;

void main()
{
    vec2 resolution = uTDOutputInfo.res.zw;
    vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;

    float angle = (uMouse.x - 0.5) * 3.0;
    vec3 rayOrigin = vec3(
        sin(angle) * 8.0,
        1.2 + (uMouse.y - 0.5) * 3.0,
        cos(angle) * 8.0
    );

    vec3 forward = normalize(-rayOrigin);
    vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, forward);
    vec3 rayDirection = normalize(
        uv.x * right
        + uv.y * up
        + 0.7 * forward
    );

    vec3 visibleDirection = 0.5 + 0.5 * rayDirection;
    fragColor = TDOutputSwizzle(vec4(visibleDirection, 1.0));
}
