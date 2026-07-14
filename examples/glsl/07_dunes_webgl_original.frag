// example-dunes.glsl - an ORIGINAL raymarcher in the 404.zero
// spirit (grainy terrain, step-count shading, LFO flicker).
// Free to use, modify, publish - it's yours.
//
// Browser/WebGL-oriented source supplied for this guide.

#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform float time;
uniform float lfoJs;
uniform vec2 mouse;
uniform vec2 resolution;

const int STEPS = 20;
const float FAR = 50.0;

float hash(float n)
{
    return fract(sin(n) * 43758.5453123);
}

float terrain(vec3 p)
{
    return abs(
        sin(p.x * 1.7 + sin(p.z * 0.6) * 1.5)
        + 0.5 * sin(p.z * 2.3 + 11.0)
        + 0.3 * sin((p.x + p.z) * 4.1 + 3.0)
    ) * 0.4;
}

float map(vec3 p)
{
    float my = 1.0 - mouse.y;
    float amp = 0.5 + 2.5 * my;
    float freq = 0.35 + 1.6 * mouse.x;
    float ground = p.y + 2.2
        + terrain(vec3(p.x * freq, 0.0, p.z * freq + time * 0.50)) * amp;
    float dome = 14.0 - length(p);
    return min(ground, dome);
}

float marchSteps(vec3 ro, vec3 rd)
{
    float d = 0.0;

    for (int i = 0; i < STEPS; i++)
    {
        float h = map(ro + rd * d);

        if (h < 0.001)
        {
            return float(i);
        }

        d += h;

        if (d > FAR)
        {
            break;
        }
    }

    return float(STEPS);
}

void main()
{
    vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;
    float my = 1.0 - mouse.y;

    float ang = (mouse.x - 0.5) * 3.0;
    vec3 ro = vec3(sin(ang) * 8.0, 1.2 + (my - 0.5) * 3.0, cos(ang) * 8.0);
    vec3 fwd = normalize(-ro);
    vec3 rgt = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(rgt, fwd);
    vec3 rd = normalize(uv.x * rgt + uv.y * up + 0.7 * fwd);

    float steps = marchSteps(ro, rd);
    float c = pow(steps / float(STEPS), 1.6) * 1.8;

    vec2 g = gl_FragCoord.xy / resolution;
    float grain = hash(g.x * 127.1 + g.y * 311.7 + fract(time) * 17.0) * 0.5 + 0.5;

    float gate = 0.12 + 0.88 * max(lfoJs, 0.0);

    gl_FragColor = vec4(vec3(c * grain * gate), 1.0);
}
