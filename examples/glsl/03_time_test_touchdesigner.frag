// Time-uniform diagnostic.
// Bind uTime to absTime.seconds or a Timer CHOP value.

uniform float uTime;

layout(location = 0) out vec4 fragColor;

void main()
{
    float pulse = 0.5 + 0.5 * sin(uTime);
    fragColor = TDOutputSwizzle(vec4(pulse, 0.0, 0.0, 1.0));
}
