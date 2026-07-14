#include <algorithm>
#include <cmath>
#include <iostream>
#include <string>

float terrain(float x, float z)
{
    return std::abs(
        std::sin(x * 1.7f + std::sin(z * 0.6f) * 1.5f)
        + 0.5f * std::sin(z * 2.3f + 11.0f)
        + 0.3f * std::sin((x + z) * 4.1f + 3.0f)
    ) * 0.4f;
}

int main()
{
    constexpr int width = 80;
    constexpr int height = 30;
    constexpr float xScale = 10.0f;
    constexpr float zScale = 6.0f;

    const std::string ramp = " .:-=+*#%@";

    for (int row = 0; row < height; ++row)
    {
        for (int column = 0; column < width; ++column)
        {
            const float u = static_cast<float>(column) / static_cast<float>(width - 1);
            const float v = static_cast<float>(row) / static_cast<float>(height - 1);

            const float x = (u - 0.5f) * xScale;
            const float z = (v - 0.5f) * zScale;
            const float value = terrain(x, z);

            // The terrain can exceed 1.0 after its waves are summed,
            // so clamp before converting the value to a character index.
            const float visible = std::clamp(value, 0.0f, 1.0f);
            const std::size_t index = static_cast<std::size_t>(
                visible * static_cast<float>(ramp.size() - 1)
            );

            std::cout << ramp[index];
        }

        std::cout << '\n';
    }

    return 0;
}
