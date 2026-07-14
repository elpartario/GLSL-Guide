#include <algorithm>
#include <iomanip>
#include <iostream>

// Convert a value from one numerical interval into another.
// This is the same algebraic idea as a Math CHOP range conversion,
// Max's scale object, or a small chain of arithmetic objects in Pd.
float mapRange(
    float value,
    float inputMin,
    float inputMax,
    float outputMin,
    float outputMax)
{
    const float inputWidth = inputMax - inputMin;

    // Avoid division by zero when the input interval has no width.
    if (inputWidth == 0.0f)
    {
        return outputMin;
    }

    const float normalized = (value - inputMin) / inputWidth;
    return outputMin + normalized * (outputMax - outputMin);
}

int main()
{
    int midiValue = 64;

    std::cout << "Enter a MIDI value from 0 to 127: ";
    if (!(std::cin >> midiValue))
    {
        std::cerr << "Input was not an integer.\n";
        return 1;
    }

    midiValue = std::clamp(midiValue, 0, 127);

    // Cast before division so the calculation uses floating-point math.
    const float normalized = static_cast<float>(midiValue) / 127.0f;
    const float terrainHeight = mapRange(normalized, 0.0f, 1.0f, 0.5f, 3.0f);

    std::cout << std::fixed << std::setprecision(4);
    std::cout << "Clamped MIDI value: " << midiValue << '\n';
    std::cout << "Normalized value:   " << normalized << '\n';
    std::cout << "Terrain height:     " << terrainHeight << '\n';

    return 0;
}
