// Dunes raymarcher without grain, LFO, or final color control.
// The normalized march-step count is displayed as grayscale.

uniform float uTime;
uniform vec2 uMouse; // expected 0..1, with y increasing upward

layout(location = 0) out vec4 fragColor;

const int STEPS = 20;
const float FAR = 50.0;

float terrain(vec3 p)
{
    return abs(
        sin(p.x * 1.7 + sin(p.z * 0.6) * 1.5)
        + 0.5 * sin(p.z * 2.3 + 11.0)
        + 0.3 * sin((p.x + p.z) * 4.1 + 3.0)
    ) * 0.4;
}

float mapScene(vec3 p)
{
    float amplitude = 0.5 + 2.5 * uMouse.y;
    float frequency = 0.35 + 1.6 * uMouse.x;

    float ground = p.y + 2.2
        + terrain(vec3(p.x * frequency, 0.0, p.z * frequency + uTime * 0.5))
        * amplitude;

    float dome = 14.0 - length(p);
    return min(ground, dome);
}

float marchSteps(vec3 rayOrigin, vec3 rayDirection)
{
    float distanceAlongRay = 0.0;

    for (int i = 0; i < STEPS; ++i)
    {
        float fieldValue = mapScene(rayOrigin + rayDirection * distanceAlongRay);

        if (fieldValue < 0.001)
        {
            return float(i);
        }

        distanceAlongRay += fieldValue;

        if (distanceAlongRay > FAR)
        {
            break;
        }
    }

    return float(STEPS);
}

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
    vec3 rayDirection = normalize(uv.x * right + uv.y * up + 0.7 * forward);

    float steps = marchSteps(rayOrigin, rayDirection);
    float normalizedSteps = steps / float(STEPS);

    fragColor = TDOutputSwizzle(vec4(vec3(normalizedSteps), 1.0));
}
