#include <cmath>
#include <iomanip>
#include <iostream>

float terrain(float x, float z)
{
    const float waveA = std::sin(x * 1.7f + std::sin(z * 0.6f) * 1.5f);
    const float waveB = 0.5f * std::sin(z * 2.3f + 11.0f);
    const float waveC = 0.3f * std::sin((x + z) * 4.1f + 3.0f);

    return std::abs(waveA + waveB + waveC) * 0.4f;
}

int main()
{
    std::cout << std::fixed << std::setprecision(4);

    const float sampleCoordinates[][2] = {
        {0.0f, 0.0f},
        {0.5f, 0.0f},
        {1.0f, 0.5f},
        {2.0f, 1.0f},
        {-1.0f, 2.0f},
    };

    for (const auto& coordinate : sampleCoordinates)
    {
        const float x = coordinate[0];
        const float z = coordinate[1];
        const float height = terrain(x, z);

        std::cout << "terrain(x=" << std::setw(6) << x
                  << ", z=" << std::setw(6) << z
                  << ") = " << height << '\n';
    }

    return 0;
}
