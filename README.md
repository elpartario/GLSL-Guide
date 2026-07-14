# From CPU Instructions to GLSL Dunes in TouchDesigner

## A project-centered foundation in C++, shader programming, raymarching, and real-time visual systems

**Intended reader:** a composer and audiovisual artist who already thinks comfortably in signal flow, modulation, objects, messages, and real-time systems through Pure Data, Max/MSP, Ableton Live, and TouchDesigner, but is new to conventional text programming and GPU shader programming.

**Primary project:** understand, reconstruct, modify, and port the supplied grainy raymarched dunes shader into TouchDesigner.

**What this guide does not try to do:** teach every feature of C++, every stage of modern graphics APIs, or every operator in TouchDesigner. It builds the strongest practical foundation needed for shader-based audiovisual work, then gives you a path for expanding that foundation through projects.

---

## Table of contents

1. [How to use this guide](#1-how-to-use-this-guide)
2. [The central mental model](#2-the-central-mental-model)
3. [What a computer is doing physically](#3-what-a-computer-is-doing-physically)
4. [What CPU instructions actually are](#4-what-cpu-instructions-actually-are)
5. [How C++ becomes an executing program](#5-how-c-becomes-an-executing-program)
6. [The anatomy of basic C++](#6-the-anatomy-of-basic-c)
7. [Values, variables, memory, and data types](#7-values-variables-memory-and-data-types)
8. [The mathematics you need for this project](#8-the-mathematics-you-need-for-this-project)
9. [Building C++ code piece by piece](#9-building-c-code-piece-by-piece)
10. [From C++ thinking to GLSL thinking](#10-from-c-thinking-to-glsl-thinking)
11. [CPU, GPU, pixels, fragments, and parallel work](#11-cpu-gpu-pixels-fragments-and-parallel-work)
12. [The graphics pipeline in plain language](#12-the-graphics-pipeline-in-plain-language)
13. [The essential GLSL language](#13-the-essential-glsl-language)
14. [Coordinates, vectors, colors, and time](#14-coordinates-vectors-colors-and-time)
15. [What a ray is](#15-what-a-ray-is)
16. [Distance fields and raymarching](#16-distance-fields-and-raymarching)
17. [Rebuilding the dunes shader in programmer order](#17-rebuilding-the-dunes-shader-in-programmer-order)
18. [Complete line-by-line analysis of the dunes shader](#18-complete-line-by-line-analysis-of-the-dunes-shader)
19. [Porting the shader to TouchDesigner](#19-porting-the-shader-to-touchdesigner)
20. [Building the TouchDesigner control network](#20-building-the-touchdesigner-control-network)
21. [Debugging the shader systematically](#21-debugging-the-shader-systematically)
22. [Performance, resolution, and GPU cost](#22-performance-resolution-and-gpu-cost)
23. [Project-based exercises](#23-project-based-exercises)
24. [Glossary](#24-glossary)
25. [References and learning resources](#25-references-and-learning-resources)

---

# 1. How to use this guide

Do not try to memorize the whole document before making anything. Treat it like a studio manual:

1. Read a section until its central idea makes sense.
2. Type the code yourself rather than only copying it.
3. Change one value and predict what will happen.
4. Run the code.
5. Compare the result with your prediction.
6. Keep a short log of what changed and why.

The key learning loop is:

> **predict → change → run → observe → explain**

That loop is more valuable than memorizing syntax.

A shader can seem mysterious because a small amount of text produces a complicated image. The solution is not to stare at the full shader longer. The solution is to temporarily replace the final image with diagnostic images that expose one intermediate value at a time.

For example, instead of rendering the dunes, you might output the screen coordinate as color:

```glsl
fragColor = vec4(uv.x, uv.y, 0.0, 1.0);
```

Or display the raymarch step count:

```glsl
float debugValue = steps / float(STEPS);
fragColor = vec4(vec3(debugValue), 1.0);
```

This is the shader equivalent of placing number boxes, meters, scopes, and print objects throughout a Max or Pd patch.

## 1.1 The three layers you will learn

This guide repeatedly moves among three layers:

### Layer A: physical computation

Electrical states, transistors, registers, memory, CPU instructions, GPU execution units.

### Layer B: programming concepts

Values, variables, functions, loops, conditions, vectors, coordinate systems, compilation.

### Layer C: artistic systems

Terrain, camera motion, visual grain, LFO gating, audio response, TouchDesigner control networks.

The goal is to keep these layers connected. You should be able to say both:

- “This line adds animated displacement to the terrain,” and
- “The GPU evaluates this arithmetic independently for many fragments and writes the result into a texture.”

## 1.2 A warning about simplified explanations

At several points, this guide gives a simplified model first and a more precise model second. This is deliberate. A simplified model is useful when it predicts the behavior you care about. It becomes a problem only when you mistake it for the complete architecture.

For example:

- Useful simplification: “A fragment shader runs once per pixel.”
- More precise version: it runs once per generated fragment or sample, and fragments are candidates for updating pixels in a framebuffer.

For a full-screen TouchDesigner GLSL TOP without multisampling complications, “once per output pixel” is generally the right working model.

---

# 2. The central mental model

A computer program is a method for transforming stored states into new stored states.

A **state** can be:

- a number in a CPU register;
- a byte in RAM;
- a color value in a GPU texture;
- the current sample value in an audio buffer;
- the position of a point in a TouchDesigner POP;
- the current value of a CHOP channel;
- the contents of a Max or Pd message.

A program says, in some form:

> take these values, perform these operations, and place the results here.

This is already familiar from Pd and Max.

Consider the Pd patch:

```text
[5]
 |
[+ 3]
 |
[8]
```

Conceptually, it means:

1. Produce the number `5`.
2. Send it to an addition operation whose other operand is `3`.
3. Produce `8`.

In C++ the same transformation could be written:

```cpp
int result = 5 + 3;
```

In GLSL it could be:

```glsl
float result = 5.0 + 3.0;
```

The surface language changes, but the computational relationship remains:

```text
inputs → operation → output
```

## 2.1 Text programming is still a patch

A useful way to read text code is as a dataflow graph written vertically.

```cpp
float terrainHeight = baseHeight + wave * amplitude;
```

can be imagined as:

```text
baseHeight ----\
                [+] ---- terrainHeight
wave -> [* amp]-/
```

A function resembles a reusable abstraction or subpatch:

```cpp
float multiply(float a, float b)
{
    return a * b;
}
```

Comparable patch idea:

```text
[inlet a] ----\
              [*] ---- [outlet]
[inlet b] ----/
```

A function call:

```cpp
float answer = multiply(4.0f, 0.5f);
```

is comparable to creating an instance of that abstraction and sending `4` and `0.5` into it.

## 2.2 The major difference from patching

In Max or Pd, the visual layout and patch cords explicitly show much of the dataflow. In text code:

- names identify data;
- punctuation identifies structure;
- order and scope affect when names exist and when operations happen;
- functions hide internal operations behind a name;
- loops describe repeated copies of an operation without drawing each copy.

A loop is especially important. Instead of creating 20 copies of an object chain, you write one chain and ask the computer to repeat it 20 times.

```cpp
for (int i = 0; i < 20; i++)
{
    // repeated operation
}
```

The dunes shader uses exactly this idea to take up to 20 marching steps along each viewing ray.

---

# 3. What a computer is doing physically

## 3.1 Electricity is not the same thing as “a number”

Inside a digital computer, electrical conditions represent symbolic states. A simplified digital circuit treats a voltage range as logical `0` and another range as logical `1`.

The voltage is physical. The meaning “zero,” “one,” “true,” “false,” “part of an instruction,” or “part of a color” is imposed by the circuit design and the software convention.

A single binary digit is a **bit**:

```text
0
1
```

Eight bits form a byte:

```text
01001010
```

That same byte pattern can mean different things depending on context:

- an unsigned integer;
- part of a signed integer;
- a character code;
- part of a floating-point number;
- an instruction opcode;
- one channel of a pixel;

Bits do not carry meaning by themselves. Meaning comes from how hardware or software interprets them.

## 3.2 Transistors and logic gates

A transistor can act, approximately, like an electronically controlled switch. Large arrangements of transistors implement logical operations such as:

- NOT: invert a bit;
- AND: output 1 only when both inputs are 1;
- OR: output 1 when either input is 1;
- XOR: output 1 when inputs differ.

These logic operations are combined into larger circuits:

- adders;
- comparators;
- multiplexers;
- registers;
- counters;
- decoders;
- caches;
- arithmetic and logic units.

You do not need transistor-level design to write shaders. You do need the conceptual bridge:

> the mathematical operations in your code ultimately cause physical circuits to change electrical states according to a designed sequence.

## 3.3 Clocked state changes

Most general-purpose processors coordinate work with a clock. The clock provides recurring timing boundaries. At those boundaries, parts of the circuit can capture new values.

A simplified CPU story is:

1. Fetch an instruction from memory.
2. Decode what operation it requests.
3. Obtain the required values.
4. Execute the operation.
5. Store the result.
6. Continue with another instruction.

Modern processors overlap and reorder much of this work internally, so the real implementation is more complicated. The model remains useful because programs behave as though instructions produce an ordered set of allowed effects.

## 3.4 Registers

Registers are very small, very fast storage locations inside a processor. An instruction might conceptually mean:

```text
add the value in register A to the value in register B
place the result in register C
```

A hypothetical instruction could be represented in assembly-like notation as:

```asm
ADD R3, R1, R2
```

meaning:

```text
R3 = R1 + R2
```

The exact syntax and available registers depend on the processor architecture.

## 3.5 The arithmetic and logic unit

The arithmetic and logic unit, or ALU, performs operations such as:

- integer addition and subtraction;
- bitwise logic;
- comparisons;
- shifts.

Processors also contain specialized units for:

- floating-point arithmetic;
- vector arithmetic;
- loading and storing memory;
- branch prediction;
- texture sampling on GPUs;
- transcendental approximations such as sine on graphics hardware.

When your shader calls `sin()`, you are not commanding one universal “sine transistor.” The compiler and GPU architecture select an implementation that may use specialized hardware, polynomial approximation, lookup methods, or a combination.

## 3.6 Memory hierarchy

A simplified hierarchy is:

```text
registers → caches → RAM → storage
fast/small                   slow/large
```

Storage such as an SSD preserves files when power is off. RAM holds currently loaded programs and working data. Caches keep recently or frequently needed data closer to the CPU. Registers hold values being used directly by instructions.

On a GPU, there are additional memory categories and caches, including texture memory, buffers, shared workgroup memory, and per-invocation registers. Their exact behavior depends on the GPU architecture and graphics API.

## 3.7 What happens when you launch a program

A simplified Windows process is:

1. The executable file exists on storage.
2. The operating system creates a process.
3. The operating system maps executable code and data into virtual memory.
4. Required dynamic libraries are loaded or mapped.
5. A thread begins execution at a defined entry point.
6. The CPU fetches machine-code bytes from memory.
7. The program requests services from the operating system when needed.

When TouchDesigner launches, it becomes such a process. When it compiles your GLSL shader, it communicates with the graphics stack. The resulting GPU program is scheduled for execution when the GLSL TOP cooks.

---

# 4. What CPU instructions actually are

## 4.1 An instruction is an architecture-defined operation

A CPU instruction is a bit pattern defined by an **instruction set architecture**, or ISA. Examples of ISAs include x86-64 and ARM64.

The ISA defines things such as:

- available instructions;
- register names and sizes;
- how instruction bytes are encoded;
- how memory addresses are formed;
- how function calls and returns can be implemented;
- what effects operations have on flags and state.

Intel’s software developer manuals describe the architecture and the encodings and effects of x86 instructions. They are far more detailed than you need for this guide, but they establish an important fact: machine instructions are not vague metaphors. Each supported instruction form has a defined binary encoding and defined behavior.

## 4.2 Machine code and binary are not separate stages

A common beginner sequence is imagined as:

```text
C++ → assembly → machine code → binary
```

This is slightly misleading because **machine code is binary data**. “Binary” is not a later semantic form; it is the physical file representation of encoded machine instructions and data.

A more accurate common build path is:

```text
C++ source
→ compiler internal representation
→ optimized lower-level representation
→ machine instructions in an object file
→ linked executable
```

A compiler may emit an assembly-language text file as an intermediate output, or it may generate machine code without saving a human-readable assembly file.

Assembly language is a textual notation closely associated with machine instructions. For example:

```asm
add eax, ebx
```

is readable text. The processor does not read those characters. An assembler translates that text into the machine-code byte encoding for the target architecture.

## 4.3 Does C++ “send instructions to the CPU”?

Not directly while you are typing it.

When you write:

```cpp
int result = a + b;
```

that source text is stored as character data in a file. The CPU does not natively understand the C++ grammar.

A compiler analyzes the source and produces lower-level code. The linker combines compiled units and libraries into an executable. Later, when the executable runs, the CPU fetches its machine instructions.

So a careful answer is:

> C++ source describes intended computation. A toolchain translates that description into an executable form containing machine instructions. The operating system loads that executable, and the CPU executes the instructions.

## 4.4 One C++ line is not necessarily one CPU instruction

This line:

```cpp
float c = std::sin(x) * amplitude + offset;
```

may become many machine instructions, function calls, vector instructions, or optimized transformations.

Conversely, the compiler may remove code entirely when it can prove the result is unused.

The relationship between source lines and machine instructions depends on:

- processor architecture;
- compiler;
- optimization level;
- data types;
- surrounding code;
- available instruction extensions;
- whether values are known at compile time.

## 4.5 CPU instructions may be decoded into micro-operations

On many modern CPUs, the externally visible instruction is decoded internally into one or more smaller operations often called micro-operations. This is an implementation detail beneath the ISA.

That gives us three related levels:

```text
C++ statement
↓ compiler
machine instruction sequence defined for the ISA
↓ processor decoder
internal hardware operations
```

Do not treat this as a mandatory three-file conversion process. The internal micro-operations are generated inside the processor as it executes instructions.

## 4.6 A musical comparison

Think of a written performance instruction:

```text
play a crescendo from niente to forte over eight seconds
```

That instruction is not the air pressure waveform itself. It is a higher-level specification that a performer and instrument realize through many physical actions.

Similarly:

```cpp
value = std::sin(phase);
```

is a higher-level specification. The compiler and processor realize it through lower-level operations.

The analogy has limits, but it helps distinguish description from execution.

---

# 5. How C++ becomes an executing program

The C++ standard describes translation phases, and practical Windows toolchains commonly divide the build into preprocessing, compilation, object-file generation, and linking. Microsoft’s compiler documentation describes `.obj` files and the linker’s role in combining object files and libraries into an executable.

## 5.1 Source file

A source file commonly ends in `.cpp`:

```text
main.cpp
```

It contains text:

```cpp
#include <iostream>

int main()
{
    std::cout << "Hello\n";
    return 0;
}
```

## 5.2 Preprocessing

Lines beginning with `#` are preprocessor directives.

```cpp
#include <iostream>
```

Conceptually, `#include` makes declarations from a header available in the translation unit. Macros and conditional compilation are also handled during preprocessing.

A helpful but imperfect mental model is that the preprocessor produces a larger source unit that contains the needed declarations.

## 5.3 Compilation

The compiler:

1. tokenizes and parses the language;
2. checks syntax and type rules;
3. builds internal representations;
4. performs optimization;
5. generates target code.

A syntax error means the source does not match the grammar.

A type error means an operation is not valid for the supplied kinds of values.

For example:

```cpp
int x = "hello";
```

tries to initialize an integer with a string literal and should be rejected.

## 5.4 Object files

A translation unit is compiled into an object file such as:

```text
main.obj
```

The object file can contain:

- machine code;
- data;
- symbolic names;
- relocation information;
- unresolved references to functions or data defined elsewhere.

It is not necessarily a complete runnable program.

## 5.5 Linking

The linker combines object files and libraries. It resolves references such as:

> this code calls a function named `someFunction`; where is its compiled definition?

The linker produces an executable or library.

A useful Max/Pd comparison:

- A source file resembles an abstraction definition.
- An unresolved external symbol resembles an abstraction referring to an object that cannot be found.
- Linking resembles collecting all required compiled abstractions and making the references point to real implementations.

## 5.6 Loading and execution

When you run the executable, the operating system loads or maps it and begins a process. The CPU executes machine instructions. Input, graphics, file access, and audio usually involve operating-system services and hardware drivers.

## 5.7 Shader compilation is related but different

GLSL also undergoes compilation, but the host application and graphics driver are involved.

A simplified shader path is:

```text
GLSL source in a DAT
→ TouchDesigner supplies declarations and compilation context
→ graphics compiler checks and translates the shader
→ GPU-executable representation is created
→ GLSL TOP dispatches rendering work
→ GPU writes pixels into an output texture
```

The exact intermediate representation and final native GPU code depend on the graphics stack and GPU vendor.

---

# 6. The anatomy of basic C++

Consider this program:

```cpp
#include <iostream>
#include <cmath>

float makeWave(float position, float frequency, float amplitude)
{
    float phase = position * frequency;
    float wave = std::sin(phase);
    return wave * amplitude;
}

int main()
{
    float position = 1.25f;
    float result = makeWave(position, 2.0f, 0.5f);

    std::cout << result << '\n';
    return 0;
}
```

## 6.1 Comments

```cpp
// This is a single-line comment.
```

```cpp
/*
This is a multi-line comment.
*/
```

Comments are for humans. They generally do not become runtime instructions.

## 6.2 Include directives

```cpp
#include <iostream>
#include <cmath>
```

These make standard-library declarations available:

- `iostream` supports stream input/output;
- `cmath` provides mathematical functions such as `std::sin`.

## 6.3 Function definition

```cpp
float makeWave(float position, float frequency, float amplitude)
```

This declares a function named `makeWave`.

Piece by piece:

- first `float`: the return type;
- `makeWave`: the function name;
- parentheses: parameter list;
- each `float name`: a parameter and its type.

The body is enclosed in braces:

```cpp
{
    // function body
}
```

## 6.4 Local variables

```cpp
float phase = position * frequency;
```

This says:

1. create a local variable named `phase`;
2. its type is `float`;
3. compute `position * frequency`;
4. initialize `phase` with the result.

## 6.5 Expressions

```cpp
position * frequency
```

is an expression. It produces a value.

```cpp
wave * amplitude
```

is another expression.

## 6.6 Statements

```cpp
float wave = std::sin(phase);
```

is a statement. The semicolon marks its end.

A block contains statements:

```cpp
{
    statement1;
    statement2;
}
```

## 6.7 Function call

```cpp
std::sin(phase)
```

calls the function `sin` in the namespace `std` and supplies `phase` as an argument.

```cpp
makeWave(position, 2.0f, 0.5f)
```

calls your own function with three arguments.

## 6.8 Return statement

```cpp
return wave * amplitude;
```

ends the function call and provides a value back to the caller.

In Max/Pd terms, this resembles producing a value at an outlet, but a conventional function call also has a structured entry and exit: arguments enter, the function body runs, and one return value is produced for this function signature.

## 6.9 `main`

```cpp
int main()
```

is the conventional starting function for a hosted C++ program.

Its return value is an integer status code. Returning `0` conventionally indicates successful completion.

## 6.10 Namespace qualifier

```cpp
std::cout
std::sin
```

`std::` identifies names from the C++ standard-library namespace.

Think of it as an explicit path that prevents ambiguous names, somewhat like an operator path in TouchDesigner:

```text
/project1/control/lfo1
```

The analogy is not exact, but both disambiguate a name by placing it in a context.

## 6.11 Scope

A name exists within a scope.

```cpp
float makeWave(float position)
{
    float localValue = position * 2.0f;
    return localValue;
}
```

`localValue` exists within the function body. Code elsewhere cannot normally refer to that local variable.

Scope is one of the most important differences between a patch and text code. In a patch, visibility is often spatial or based on send/receive names. In C++ and GLSL, braces and declaration locations define much of the visibility.

---

# 7. Values, variables, memory, and data types

## 7.1 Value

A value is a piece of information interpreted according to a type.

Examples:

```text
4
-0.25
true
'A'
```

## 7.2 Variable

A variable is a named storage location or named object whose value can be read and, depending on its declaration, changed.

```cpp
float amplitude = 0.5f;
amplitude = 0.8f;
```

The name `amplitude` lets the program refer to the current value.

A parameter box in TouchDesigner offers a useful comparison: the parameter has a name and current value, and operators read it when they cook. The implementation is different, but the artistic role is similar.

## 7.3 Constant

A constant is intended not to change after initialization.

```cpp
const int steps = 20;
```

GLSL commonly uses:

```glsl
const int STEPS = 20;
```

This tells the compiler and reader that the marching limit is fixed for that shader compilation.

## 7.4 Integers

```cpp
int count = 20;
```

Integers represent whole numbers within a bounded range.

The exact range depends on the integer type and implementation. For shader work, the important conceptual distinction is:

- use integers for counts, indices, and discrete states;
- use floating-point values for continuous quantities such as coordinates, brightness, time, distance, and amplitude.

## 7.5 Floating-point numbers

```cpp
float amplitude = 0.4f;
```

A floating-point number approximates real-valued quantities over a wide range. It cannot represent every real number exactly.

For example, many decimal fractions do not have an exact finite binary representation. This means floating-point calculations include rounding.

In shader art, this usually matters through:

- precision limits;
- accumulated error;
- threshold comparisons;
- very large or very small values;
- differences across GPUs.

## 7.6 Boolean values

```cpp
bool active = true;
```

A Boolean has two logical states:

```text
true
false
```

Conditions use Boolean results:

```cpp
if (height < 0.001f)
{
    // surface considered reached
}
```

## 7.7 Assignment versus equality

```cpp
x = 5;
```

means assign `5` to `x`.

```cpp
x == 5
```

asks whether `x` equals `5`.

This distinction causes many beginner errors.

## 7.8 Arrays

An array stores multiple values of the same type:

```cpp
float values[4] = {0.1f, 0.4f, 0.8f, 1.0f};
```

Indices usually begin at zero:

```cpp
values[0] // first value
values[3] // fourth value
```

A CHOP channel can be thought of as a sequence of samples, while a GLSL uniform array is a sequence of same-typed shader values. The storage and execution models differ, but indexing is the shared concept.

## 7.9 Structures

A structure groups related values:

```cpp
struct Particle
{
    float x;
    float y;
    float velocityX;
    float velocityY;
};
```

An actual particle system might store many `Particle` values. Your dunes fragment shader does not do that. It computes one color per fragment from coordinates and mathematical functions.

## 7.10 Memory addresses and pointers: the minimum foundation

RAM can be understood as addressable storage. A pointer stores an address.

```cpp
int value = 10;
int* pointerToValue = &value;
```

- `&value` obtains the address of `value`;
- `int*` is a pointer-to-integer type;
- `*pointerToValue` accesses the integer at that address.

You do not need pointers to understand the dunes shader. You should know they exist because C++ APIs, audio buffers, image buffers, and custom TouchDesigner operators use them extensively.

## 7.11 Stack and heap: a practical introduction

A simplified distinction:

- local variables and function call information commonly use stack storage;
- dynamically allocated objects commonly use heap storage.

Modern C++ encourages resource-managing containers and smart pointers rather than manual `new` and `delete` for ordinary code.

For this guide, avoid manual dynamic allocation. Use local variables, standard containers, and fixed-size values.

## 7.12 Texture memory and pixel values

A GPU texture is an organized block of image data. A two-dimensional RGBA texture can be imagined as a grid:

```text
pixel (0,0): R G B A
pixel (1,0): R G B A
pixel (2,0): R G B A
...
```

A TouchDesigner TOP represents image/texture data. A GLSL TOP computes an output texture. The shader does not usually “send color to the monitor” directly. It writes color values to the TOP’s output texture, which can then be processed, composited, rendered, or displayed.

---

# 8. The mathematics you need for this project

The dunes shader uses elementary arithmetic, algebraic substitution, trigonometry, coordinate geometry, and vector algebra. It does not require advanced calculus to use or modify.

## 8.1 Arithmetic

The four basic operations:

```text
addition       a + b
subtraction    a - b
multiplication a * b
division       a / b
```

Example:

```glsl
float amp = 0.5 + 2.5 * my;
```

Read it in stages:

1. multiply `my` by `2.5`;
2. add `0.5`;
3. store the result as `amp`.

When `my = 0`:

```text
amp = 0.5
```

When `my = 1`:

```text
amp = 3.0
```

This is a linear mapping from the input range `0..1` to the output range `0.5..3.0`.

Max/Pd equivalent:

```text
[my]
 |
[* 2.5]
 |
[+ 0.5]
 |
[amp]
```

TouchDesigner equivalent:

- Math CHOP multiply;
- Math CHOP add;
- or one expression.

## 8.2 Algebra

Algebra lets names stand for values and functions.

```glsl
float ground = p.y + 2.2 + terrainValue * amp;
```

You can substitute test values:

```text
p.y = -1.0
terrainValue = 0.4
amp = 2.0
```

Then:

```text
ground = -1.0 + 2.2 + 0.4 × 2.0
ground = -1.0 + 2.2 + 0.8
ground = 2.0
```

Substitution is one of the best debugging tools for unfamiliar code.

## 8.3 Functions

A mathematical function maps inputs to an output:

```text
f(x) = x²
```

Programming function:

```glsl
float square(float x)
{
    return x * x;
}
```

The terrain function maps a 3D position to one scalar terrain value:

```text
terrain: position → height-like amount
```

The scene map maps a 3D position to one distance-like scalar:

```text
map: position → distance-like value
```

## 8.4 Trigonometry

The shader uses sine:

```glsl
sin(value)
```

Sine produces a smooth periodic output from `-1` to `1`.

Key facts:

- the input is measured in radians;
- adding to the input shifts phase;
- multiplying the input changes frequency over the input domain;
- multiplying the output changes amplitude.

Generic form:

```glsl
amplitude * sin(position * frequency + phaseOffset)
```

Max/Pd comparison:

```text
[position] → [* frequency] → [+ phase] → [sin] → [* amplitude]
```

Audio comparison:

```text
oscillator phase → sine waveshaper → amplitude
```

The same mathematics can describe an audio oscillator over time or terrain variation over space.

### Time domain versus spatial domain

Audio oscillator:

```text
sin(time × frequency)
```

Spatial stripe pattern:

```text
sin(xPosition × frequency)
```

Traveling spatial wave:

```text
sin(xPosition × frequency + time × speed)
```

The dunes shader uses spatial sine functions and moves their input over time.

## 8.5 Absolute value

```glsl
abs(x)
```

turns negative values positive:

```text
abs(-0.7) = 0.7
abs( 0.7) = 0.7
```

Applied to sine, it folds the negative half upward. This doubles the apparent ridge frequency and creates sharper valleys at the zero crossings.

## 8.6 Fractional part

```glsl
fract(x)
```

returns the fractional part:

```text
fract(3.75) = 0.75
fract(8.12) = 0.12
```

The shader uses:

```glsl
fract(time)
```

so the time contribution repeatedly wraps through `0..1` each second.

Pd has `[wrap~]` for a related operation on a signal. Max has operators and expressions that can produce the fractional remainder. The important idea is periodic wrapping.

## 8.7 Powers

```glsl
pow(x, 1.6)
```

raises `x` to the power `1.6`.

For `x` between `0` and `1`, an exponent greater than `1` makes midrange values darker while leaving `0` and `1` fixed. This changes contrast.

## 8.8 Minimum and maximum

```glsl
min(a, b)
max(a, b)
```

The shader uses:

```glsl
max(lfoJs, 0.0)
```

to clamp negative LFO values to zero.

It uses:

```glsl
min(ground, dome)
```

to combine two implicit scene fields by selecting whichever value is smaller at a position.

## 8.9 Vectors

A vector is an ordered group of numbers.

```glsl
vec2 uv;
vec3 position;
vec4 color;
```

Geometric interpretation:

```text
vec2: x, y
vec3: x, y, z
```

Color interpretation:

```text
vec3: red, green, blue
vec4: red, green, blue, alpha
```

The storage structure is the same kind of numeric tuple; the meaning comes from use.

## 8.10 Vector addition and scalar multiplication

```glsl
ro + rd * d
```

means:

1. multiply every component of direction vector `rd` by scalar distance `d`;
2. add the resulting vector to origin `ro`.

If:

```text
ro = (1, 2, 3)
rd = (0, 0, -1)
d  = 5
```

then:

```text
rd * d = (0, 0, -5)
ro + rd*d = (1, 2, -2)
```

This is a point five units forward along the ray.

## 8.11 Length

```glsl
length(p)
```

computes Euclidean magnitude:

```text
sqrt(x² + y² + z²)
```

For a position vector measured from the origin, `length(p)` is its distance from the origin.

## 8.12 Normalize

```glsl
normalize(v)
```

returns a vector with the same direction but length `1`.

Direction vectors are usually normalized so that multiplying by `d` means traveling approximately `d` world units.

## 8.13 Cross product

```glsl
cross(a, b)
```

returns a vector perpendicular to both 3D vectors. The shader uses it to construct the camera’s right and up directions from a forward vector and a world-up reference.

You do not need to derive the determinant formula immediately. Learn its geometric role first:

> given two nonparallel directions, cross product produces a perpendicular direction whose orientation follows the coordinate system’s handedness.

## 8.14 Coordinate geometry

The shader uses several coordinate spaces:

- pixel/window coordinates from `gl_FragCoord`;
- centered screen coordinates `uv`;
- world-space positions `p`;
- camera basis vectors `fwd`, `rgt`, and `up`.

Most shader confusion is coordinate confusion. Always ask:

1. What does this vector represent?
2. In what coordinate space?
3. What is its expected range?
4. Is Y upward or downward?
5. Is it a point, direction, color, or arbitrary tuple?

---

# 9. Building C++ code piece by piece

The repository includes three C++ examples in `examples/cpp`.

## 9.1 Project 1: values and expressions

Goal: see names, values, arithmetic, and output.

```cpp
#include <iostream>

int main()
{
    float mouseY = 0.75f;
    float amplitude = 0.5f + 2.5f * mouseY;

    std::cout << "mouseY: " << mouseY << '\n';
    std::cout << "amplitude: " << amplitude << '\n';

    return 0;
}
```

Read it as a patch:

```text
0.75 → mouseY
mouseY → * 2.5 → + 0.5 → amplitude
amplitude → print
```

### Experiment

Change `mouseY` to:

```text
0.0
0.25
0.5
0.75
1.0
```

Before running, calculate the expected amplitude.

## 9.2 Project 2: a terrain function

```cpp
#include <cmath>
#include <iostream>

float terrain(float x, float z)
{
    float waveA = std::sin(x * 1.7f + std::sin(z * 0.6f) * 1.5f);
    float waveB = 0.5f * std::sin(z * 2.3f + 11.0f);
    float waveC = 0.3f * std::sin((x + z) * 4.1f + 3.0f);

    return std::abs(waveA + waveB + waveC) * 0.4f;
}

int main()
{
    float value = terrain(1.0f, 2.0f);
    std::cout << value << '\n';
    return 0;
}
```

This isolates the same mathematics used by the GLSL terrain function.

### Why do this in C++ first?

The function is called once, produces one number, and prints it. You do not yet need to think about millions of fragments running in parallel.

Once you understand that:

```text
position (x,z) → terrain function → scalar value
```

GLSL changes the execution scale, not the basic function meaning.

## 9.3 Project 3: sampling a two-dimensional grid

A fragment shader evaluates a function over a grid of screen locations. We can imitate that on the CPU:

```cpp
for (int row = 0; row < height; row++)
{
    for (int column = 0; column < width; column++)
    {
        // calculate one cell
    }
}
```

This nested loop visits every location in a rectangular grid.

A CPU program generally processes the loop iterations as an instruction sequence, though the compiler and CPU may vectorize or parallelize portions. A fragment shader instead presents work suitable for execution across many GPU invocations.

## 9.4 Build commands on Windows

With Visual Studio Build Tools and a Developer Command Prompt:

```bat
cl /EHsc examples\cpp\01_values.cpp
```

Then run:

```bat
01_values.exe
```

With MinGW-w64 `g++`:

```bat
g++ -std=c++20 -Wall -Wextra -pedantic examples\cpp\01_values.cpp -o 01_values.exe
```

Then:

```bat
01_values.exe
```

The exact installation and command environment depend on your compiler setup.

## 9.5 How to read compiler errors

Start at the first error, not the last. Later errors often cascade from an earlier missing character or invalid declaration.

For each error, identify:

1. file name;
2. line and column;
3. diagnostic message;
4. the nearest relevant declaration;
5. punctuation immediately above that line.

Common beginner errors:

- missing semicolon;
- unmatched brace;
- misspelled variable name;
- using a name before declaration;
- wrong number of function arguments;
- mixing incompatible types.

## 9.6 A disciplined code-building pattern

For every function:

1. state the intended input;
2. state the intended output;
3. write the simplest function that returns a visible test value;
4. test it;
5. add one mathematical term;
6. test again;
7. refactor names only after behavior is understood.

This is the same reason you build a Max/Pd patch in working stages rather than placing 100 objects before turning DSP on.

---
# 10. From C++ thinking to GLSL thinking

GLSL looks similar to C and C++, but its environment and purpose are different.

Compare:

```cpp
float intensity = amplitude * std::sin(phase);
```

and:

```glsl
float intensity = amplitude * sin(phase);
```

The syntax is nearly identical. The major change is not punctuation. The major change is **who calls the code, how many times it runs, what data it receives, and where its result goes**.

## 10.1 In an ordinary C++ program

You usually control the entry point and call sequence:

```cpp
int main()
{
    float value = makeWave(1.0f);
    print(value);
}
```

The program explicitly calls `makeWave`.

## 10.2 In a fragment shader

The graphics system invokes `main()` for many fragments. You do not manually write:

```text
run shader for pixel 0
run shader for pixel 1
run shader for pixel 2
```

Instead, you provide a program describing the operation for one invocation:

```glsl
void main()
{
    // calculate the color for this fragment
}
```

The graphics system schedules the many invocations.

A useful analogy is a Pd abstraction placed automatically for every sample location in an image. The analogy is imperfect because GPU execution has specific grouping and scheduling rules, but it captures the shift:

> you describe the local rule; the GPU applies that rule over a large domain.

## 10.3 GLSL is not “C++ running on the GPU”

GLSL has C-like syntax, but it is its own language with:

- shader-stage-specific inputs and outputs;
- vector and matrix types built into the language;
- graphics functions such as texture sampling;
- restrictions based on graphics execution;
- compilation managed through the graphics API and driver;
- no ordinary console, file system, or operating-system calls from a fragment shader.

A fragment shader cannot call `std::cout`, open a file, or create a normal application window. Its job is constrained by the graphics pipeline and the resources bound by the host application.

## 10.4 The host program and the shader program

The browser page in the original dunes project is the **host**. JavaScript supplies uniforms such as:

```text
time
lfoJs
mouse
resolution
```

The fragment shader consumes those values.

In TouchDesigner, TouchDesigner is the host. A GLSL TOP, its parameters, DATs, CHOPs, and the graphics backend take the role that JavaScript and WebGL took in the browser version.

The shader is not the whole program. It is one specialized program inside a larger host system.

## 10.5 Uniforms as patch cables into the shader

A uniform is a value that is constant across all fragment invocations for one draw/cook, though it can change on the next frame.

```glsl
uniform float time;
uniform vec2 mouse;
```

For a given frame:

- every fragment sees the same `time`;
- every fragment sees the same `mouse`;
- each fragment sees a different `gl_FragCoord`.

Max/Pd comparison:

- `uniform time` resembles a control value broadcast to every copy of an abstraction;
- `gl_FragCoord` resembles a unique instance index or coordinate supplied separately to each copy.

TouchDesigner comparison:

- a CHOP channel drives a GLSL TOP uniform;
- the GLSL TOP cooks an entire output image;
- each pixel invocation receives the same uniform value but a distinct coordinate.

## 10.6 Why GLSL favors vectors

Graphics calculations repeatedly use grouped values:

- 2D coordinates: `(x, y)`;
- 3D positions: `(x, y, z)`;
- RGBA color: `(r, g, b, a)`;
- matrix rows and columns.

GLSL makes these first-class types:

```glsl
vec2 coordinate = vec2(0.25, 0.75);
vec3 position = vec3(1.0, 2.0, -3.0);
vec4 color = vec4(1.0, 0.0, 0.0, 1.0);
```

Operations apply componentwise when appropriate:

```glsl
vec3 a = vec3(1.0, 2.0, 3.0);
vec3 b = a * 2.0;
```

produces:

```text
b = (2, 4, 6)
```

This would require several ordinary scalar objects in a patch, but GLSL treats it as one vector expression.

---

# 11. CPU, GPU, pixels, fragments, and parallel work

## 11.1 CPU: few complex general-purpose workers

A CPU is designed for general-purpose computation, low-latency control, operating-system work, complex branching, and a wide range of tasks. Modern CPUs contain multiple cores and substantial vector capabilities, but their architecture differs from a GPU’s emphasis.

## 11.2 GPU: many arithmetic workers for data-parallel tasks

A GPU is designed to perform large amounts of similar arithmetic across many data elements. Graphics naturally provides such work:

- transform many vertices;
- shade many fragments;
- process many texture elements;
- update many particles or points.

A simplified comparison:

```text
CPU: run a complicated score with many different responsibilities
GPU: perform many related parts of a repeated texture at enormous scale
```

The GPU is not merely “faster.” It is faster for workloads that fit its parallel architecture and memory model.

## 11.3 What parallel means here

Suppose an output is 1920 × 1080:

```text
2,073,600 pixel locations
```

The fragment shader conceptually has an invocation for each generated fragment covering those locations. The GPU executes invocations in groups and schedules them across hardware resources.

It does not necessarily execute all two million at the exact same instant. “Parallel” means many are in flight and processed through a massively data-parallel execution model.

## 11.4 Why independent fragment work matters

A basic fragment shader calculates its own output without directly reading a neighboring invocation’s local variables.

This independence allows broad parallel scheduling.

If every fragment had to wait for the fragment to its left, execution would become more sequential and difficult to distribute.

Texture sampling gives a fragment access to stored image data, including nearby pixels if the shader requests them. That is different from directly sharing ordinary local variables among arbitrary fragment invocations.

## 11.5 Fragment versus pixel

A **pixel** is a stored picture element in an image or framebuffer.

A **fragment** is generated data associated with a potential contribution to a pixel/sample during rasterization.

Reasons they are not always one-to-one include:

- multisampling;
- overlapping geometry;
- discarded fragments;
- depth testing;
- blending;
- fragments outside the final visible result.

For a full-screen GLSL TOP that writes one opaque color per location, “the shader runs once per output pixel” is the practical working model. Derivative’s GLSL TOP documentation uses that model explicitly for image-based TOP shaders.

## 11.6 The frame as a block of computation

At 60 frames per second, the system has approximately:

```text
16.67 milliseconds per frame
```

Within that frame budget, TouchDesigner may need to:

- cook CHOP networks;
- process input devices;
- run Python callbacks;
- execute TOP chains;
- render geometry;
- execute GLSL shaders;
- transfer data;
- present the result.

If a full-screen shader uses 20 raymarch iterations per fragment at 4K resolution, the amount of work rises quickly.

Resolution comparison:

```text
1920 × 1080 = 2.07 million pixels
3840 × 2160 = 8.29 million pixels
2160 × 3840 = 8.29 million pixels
```

4K contains four times as many pixel locations as 1080p. If shader cost per pixel stays similar, the fragment workload is roughly four times larger before considering other effects.

## 11.7 Branching on a GPU

This shader contains branches:

```glsl
if (h < 0.001) return float(i);
if (d > FAR) break;
```

Nearby fragment invocations often execute in groups. When invocations in a group take different branches, the hardware may need to execute multiple paths while masking results. This is called divergence in common GPU terminology.

Do not conclude that all `if` statements are forbidden. The correct lesson is:

- understand branches as potential performance costs;
- prioritize clarity first;
- measure before aggressively rewriting;
- use early exits when they save substantial repeated work.

The raymarcher’s early surface hit can save iterations, so the branch is useful.

---

# 12. The graphics pipeline in plain language

## 12.1 The pipeline idea

A graphics pipeline is a sequence of stages that transforms scene data into image data.

A simplified conventional path is:

```text
vertices
→ vertex shader
→ primitive assembly
→ rasterization
→ fragment shader
→ depth/blend/output operations
→ framebuffer/texture
```

The dunes shader is unusual in an instructive way: it creates the appearance of a 3D world almost entirely inside a fragment shader drawn over a full-screen surface.

## 12.2 Vertices

A vertex is a point used to define geometry such as triangles.

A full-screen quad is usually represented by triangles covering the output. TouchDesigner handles this setup for a GLSL TOP.

You are not supplying a mesh of dunes. The only conventional geometry needed is the screen-covering surface that causes fragments to be generated.

## 12.3 Vertex shader

A vertex shader processes vertices. In a normal 3D render, it can transform model positions through world, camera, and projection matrices.

For the GLSL TOP dunes project, you generally do not need to provide a custom vertex shader. TouchDesigner supplies the full-screen setup and useful coordinates.

## 12.4 Rasterization

Rasterization determines which screen samples are covered by primitives and generates fragments with interpolated data.

For the full-screen quad, rasterization creates coverage over the whole output image.

## 12.5 Fragment shader

The fragment shader calculates output values, commonly color, for each fragment.

The dunes shader asks, for each fragment:

1. where is this fragment on the screen?
2. what viewing ray corresponds to that location?
3. where does that ray encounter the mathematical scene?
4. how many marching steps did that take?
5. what brightness should that step count produce?
6. how should grain and LFO modify it?
7. what RGBA color should be written?

## 12.6 Framebuffer or texture output

The calculated color is written into an output attachment: in TouchDesigner, the GLSL TOP’s texture.

That texture can feed:

- Level TOP;
- Composite TOP;
- Feedback TOP;
- Lookup TOP;
- Render TOP workflows;
- Window COMP;
- Movie File Out TOP;
- projector output.

## 12.7 Max/Jitter comparison

In Jitter, you may think of a matrix or texture containing cells/pixels. A `jit.gl.slab` shader or Gen/Jitter operation applies computation across that image data.

The GLSL TOP is conceptually close to a GPU image-processing object whose internal patch is text-based GLSL.

The critical difference from ordinary Max messages is rate and scale. A message might update a control value once. A fragment shader uses that control value inside an operation evaluated across the entire output image.

---

# 13. The essential GLSL language

## 13.1 Basic scalar types

```glsl
float brightness = 0.5;
int stepCount = 20;
bool hit = false;
```

`float` is the dominant numeric type for positions, colors, distances, and animation.

## 13.2 Vector types

```glsl
vec2 uv = vec2(0.0, 0.0);
vec3 rayOrigin = vec3(0.0, 1.0, 8.0);
vec4 color = vec4(1.0, 0.0, 0.0, 1.0);
```

Integer vectors also exist:

```glsl
ivec2 pixelIndex = ivec2(100, 200);
```

## 13.3 Constructors

A constructor builds a value:

```glsl
vec3(1.0, 0.0, 0.0)
```

A single scalar is duplicated across components:

```glsl
vec3(0.5)
```

means:

```glsl
vec3(0.5, 0.5, 0.5)
```

That is why the original final line is grayscale:

```glsl
vec3(c * grain * gate)
```

The same intensity enters red, green, and blue.

## 13.4 Swizzling

You can access components by names:

```glsl
position.x
position.y
position.z
color.r
color.g
color.b
color.a
```

You can group components:

```glsl
vec2 xy = position.xy;
vec3 rgb = color.rgb;
```

GLSL also allows `stpq` names commonly used for texture coordinates:

```glsl
vUV.st
```

For a `vec2`, `.xy` and `.st` refer to the same two numeric components; the different naming suggests different semantic use.

## 13.5 Componentwise arithmetic

```glsl
vec3 a = vec3(1.0, 2.0, 3.0);
vec3 b = vec3(4.0, 5.0, 6.0);
vec3 c = a + b;
```

produces:

```text
(5, 7, 9)
```

```glsl
vec3 d = a * b;
```

performs componentwise multiplication:

```text
(4, 10, 18)
```

This is not a dot product. Dot product uses:

```glsl
dot(a, b)
```

## 13.6 Functions

```glsl
float hash(float n)
{
    return fract(sin(n) * 43758.5453123);
}
```

Parts:

- return type: `float`;
- function name: `hash`;
- parameter: one float named `n`;
- body: expression and return.

## 13.7 `void main()`

```glsl
void main()
{
}
```

`void` means the function does not return an ordinary value through `return expression;`.

The shader communicates its output by writing to a declared output variable, for example in modern TouchDesigner GLSL:

```glsl
layout(location = 0) out vec4 fragColor;
```

then:

```glsl
fragColor = TDOutputSwizzle(color);
```

## 13.8 Uniform declarations

```glsl
uniform float uTime;
uniform float uLfo;
uniform vec2 uMouse;
```

The host must provide values matching the declared names and compatible types.

## 13.9 Constants

```glsl
const int STEPS = 20;
const float FAR = 50.0;
```

These define fixed values with readable names.

## 13.10 Loops

```glsl
for (int i = 0; i < STEPS; i++)
{
}
```

Breakdown:

```glsl
int i = 0
```

initialize counter.

```glsl
i < STEPS
```

continue while true.

```glsl
i++
```

increment after each iteration.

The body executes for `i = 0, 1, 2, ... 19` when `STEPS = 20`, unless a `return` or `break` exits early.

## 13.11 Conditions

```glsl
if (h < 0.001)
{
    return float(i);
}
```

The comparison produces a Boolean.

The cast:

```glsl
float(i)
```

converts integer `i` into floating-point form.

## 13.12 Built-in functions used in the dunes code

```text
sin       periodic sine
fract     fractional part
abs       absolute value
length    vector magnitude
min       smaller value
max       larger value
normalize unit-length vector
cross     perpendicular 3D vector
pow       exponentiation
```

## 13.13 Precision declarations

The browser shader begins:

```glsl
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
```

This is typical of OpenGL ES/WebGL shader compatibility. It chooses high precision when supported and otherwise medium precision.

For a TouchDesigner GLSL TOP using desktop/Vulkan-oriented GLSL 4.60, remove this block. Also do not add your own `#version` line; TouchDesigner’s current GLSL TOP documentation states that TouchDesigner inserts the version declaration automatically.

## 13.14 Old versus modern fragment output

Older or compatibility shader examples use:

```glsl
gl_FragColor = color;
```

Modern TouchDesigner examples use an explicit output:

```glsl
layout(location = 0) out vec4 fragColor;
```

and then:

```glsl
fragColor = TDOutputSwizzle(color);
```

Do not mechanically paste `gl_FragColor` examples into a modern TouchDesigner GLSL TOP without adapting the output syntax.

---

# 14. Coordinates, vectors, colors, and time

## 14.1 Pixel coordinates

In a fragment shader, `gl_FragCoord.xy` gives window-relative coordinates for the fragment.

At an output resolution of 1920 × 1080, X spans approximately the pixel centers across the width and Y spans across the height.

Raw pixel coordinates are resolution dependent. A shape defined as 100 pixels wide appears proportionally smaller at higher resolutions.

## 14.2 Normalized coordinates

The dunes shader calculates:

```glsl
vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;
```

Break it down.

### Step A: center the coordinate system

```glsl
gl_FragCoord.xy - 0.5 * resolution
```

`0.5 * resolution` is the center point in pixels.

Subtracting it moves the origin from a corner to the image center.

Before:

```text
corner-based coordinates
```

After:

```text
center = (0,0)
left = negative X
right = positive X
down = negative Y
up = positive Y
```

### Step B: divide by image height

```glsl
/ resolution.y
```

This expresses coordinates in units of image height and preserves the visual aspect ratio.

Why not divide X by width and Y by height independently?

If you did:

```glsl
uv = gl_FragCoord.xy / resolution;
```

both axes would span `0..1`, but a geometric circle calculation could stretch when the image is not square unless you correct the aspect ratio.

By dividing both components by height, one coordinate unit has the same pixel scale on X and Y.

At 1920 × 1080:

```text
vertical range ≈ -0.5 .. 0.5
horizontal range ≈ -0.8889 .. 0.8889
```

At 1080 × 1920:

```text
vertical range ≈ -0.5 .. 0.5
horizontal range ≈ -0.28125 .. 0.28125
```

That narrower horizontal field is one reason portrait outputs need camera/framing tuning even when the shader is mathematically aspect-correct.

## 14.3 UV coordinates

The name `uv` is conventional. U and V are often used instead of X and Y for texture coordinates.

In TouchDesigner, when no custom vertex shader is supplied, the GLSL TOP provides `vUV`, with values interpolating across the image, commonly from 0 to 1.

You can choose either:

- build coordinates from `gl_FragCoord` and output resolution, closely matching the original;
- build centered coordinates from `vUV` and apply aspect correction.

Equivalent TouchDesigner form:

```glsl
vec2 resolution = uTDOutputInfo.res.zw;
vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;
```

Or:

```glsl
vec2 uv = vUV.st - 0.5;
uv.x *= uTDOutputInfo.res.z / uTDOutputInfo.res.w;
```

The first version is closer to the supplied shader.

## 14.4 Color values

A standard floating-point RGB convention is:

```text
0.0 = no channel intensity
1.0 = full nominal channel intensity
```

Examples:

```glsl
vec3(0.0, 0.0, 0.0) // black
vec3(1.0, 1.0, 1.0) // white
vec3(1.0, 0.0, 0.0) // red
vec3(0.0, 1.0, 0.0) // green
vec3(0.0, 0.0, 1.0) // blue
```

The dunes code can produce values above `1.0` because:

```glsl
* 1.8
```

raises brightness. What happens to values above one depends on texture format and later processing. An 8-bit normalized output clamps them; floating-point TOP formats can preserve extended values for later tonemapping or compositing.

## 14.5 Alpha

The fourth component is alpha:

```glsl
vec4(red, green, blue, alpha)
```

The shader outputs alpha `1.0`, meaning fully opaque under ordinary alpha conventions.

This does not automatically mean “visible red over transparency” unless downstream blending and premultiplication are configured consistently.

## 14.6 Time

Time is just a number that increases.

```text
0.0 seconds
0.0167 seconds
0.0333 seconds
...
```

When time enters a formula, it makes the output change each frame.

Static spatial wave:

```glsl
sin(p.z * 2.0)
```

Animated traveling wave:

```glsl
sin(p.z * 2.0 + uTime)
```

The shader moves the terrain input with:

```glsl
p.z * freq + time * 0.50
```

This does not move stored terrain geometry. It changes the coordinates used to evaluate the procedural function. The visible pattern appears to travel because each frame samples a shifted part of the mathematical field.

Max/Pd comparison:

```text
[phasor~] or [line] creates changing phase
phase is added to lookup position
waveform appears to move
```

## 14.7 LFO as a uniform

The browser host sends a sine value:

```text
-1 .. 1
```

The shader computes:

```glsl
float gate = 0.12 + 0.88 * max(lfoJs, 0.0);
```

This is control-rate modulation applied uniformly to the entire image for that frame.

It resembles multiplying an audio signal by an amplitude envelope, except the “signal” being multiplied is image intensity.

```text
image brightness × visual amplitude envelope
```

---

# 15. What a ray is

## 15.1 Simple explanation

Imagine a virtual camera looking into a 3D world.

For each screen location, draw an imaginary line starting at the camera and passing through that location into the world.

That line is a viewing ray.

The shader asks:

> if I look from the camera through this screen location, what part of the mathematical scene do I encounter?

## 15.2 A ray has two essential values

```text
ray origin: where it starts
ray direction: where it points
```

In code:

```glsl
vec3 ro; // ray origin
vec3 rd; // ray direction
```

## 15.3 The ray equation

A point along a ray is:

```glsl
ro + rd * d
```

where `d` is distance traveled along the ray.

Mathematical form:

```text
P(d) = O + dD
```

- `P`: point on ray;
- `O`: origin;
- `D`: direction;
- `d`: scalar distance.

## 15.4 Visual analogy

Hold a flashlight at `ro`. Aim it in direction `rd`.

- at `d = 0`, you are at the flashlight;
- at `d = 1`, you are one direction-unit forward;
- at `d = 10`, you are ten direction-units forward.

If `rd` is normalized, those units correspond consistently to distance.

## 15.5 Camera origin

The dunes shader places the camera:

```glsl
vec3 ro = vec3(
    sin(ang) * 8.0,
    1.2 + (my - 0.5) * 3.0,
    cos(ang) * 8.0
);
```

The X and Z coordinates form a circle of radius 8:

```text
x = sin(angle) × radius
z = cos(angle) × radius
```

As angle changes, the camera orbits the origin.

The Y coordinate changes with mouse Y.

## 15.6 Forward direction

```glsl
vec3 fwd = normalize(-ro);
```

The origin of the world is `(0,0,0)`.

The vector from camera position `ro` to the origin is:

```text
origin - camera
= (0,0,0) - ro
= -ro
```

Normalizing produces a unit forward direction toward the origin.

## 15.7 Right direction

```glsl
vec3 rgt = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
```

The world-up reference is:

```glsl
vec3(0.0, 1.0, 0.0)
```

The cross product finds a perpendicular direction, used as camera right.

## 15.8 Camera up direction

```glsl
vec3 up = cross(rgt, fwd);
```

Once right and forward are known, another cross product produces a perpendicular camera-up direction.

The three vectors form a camera basis:

```text
right
up
forward
```

This resembles defining three axes for a local coordinate system attached to the camera.

## 15.9 Ray direction for each screen coordinate

```glsl
vec3 rd = normalize(
    uv.x * rgt +
    uv.y * up +
    0.7 * fwd
);
```

Read it as vector mixing:

- move right or left according to `uv.x`;
- move up or down according to `uv.y`;
- point forward by a base amount `0.7`.

Each fragment has different `uv`, so each fragment constructs a slightly different ray direction.

The constant `0.7` affects field of view:

- smaller forward weight: wider perspective;
- larger forward weight: narrower, zoomed-in perspective.

This is not a focal length in physical units, but it plays a related role in this simple camera model.

## 15.10 Why the ray is not a visible object

The shader does not draw a line mesh for each ray. A ray is a mathematical query path used during calculation.

After the shader computes a color, the ray exists only as intermediate numbers for that fragment invocation.

---

# 16. Distance fields and raymarching

## 16.1 Simple explanation

Raymarching finds a surface by repeatedly moving along a ray.

At each position, a scene function returns a number describing how far the point is from a surface—or, in this stylized shader, a value used approximately like a distance.

The algorithm:

1. start at the camera;
2. ask the scene how far the current point is from something;
3. move forward by that amount;
4. repeat;
5. stop when close enough to a surface or too far away.

## 16.2 Signed distance function

A signed distance function, or SDF, commonly returns:

```text
positive: outside a surface
zero: on the surface
negative: inside the surface
```

For a sphere centered at the origin with radius `r`:

```glsl
float sphereSDF(vec3 p, float r)
{
    return length(p) - r;
}
```

Why?

- `length(p)` is distance from center;
- subtract radius;
- points exactly radius units away return zero.

## 16.3 Sphere tracing

If the function returns a true conservative distance to the nearest surface, the marcher can safely move by that amount without crossing the surface. This form is often called sphere tracing.

Conceptually, at each point you fit the largest safe sphere around the point that does not reach a surface, then move to its edge.

## 16.4 The dunes `map()` is distance-like, not a rigorously exact SDF

The supplied terrain field is:

```glsl
float ground = p.y + 2.2
             + terrain(vec3(p.x * freq, 0.0,
                            p.z * freq + time * 0.50)) * amp;
```

This defines a height-field surface where `ground = 0`, but because the terrain can have slopes, the returned value is not necessarily the exact Euclidean distance to that surface.

The marcher still produces an effective stylized result with a low step count. However, it may:

- overshoot;
- miss thin details;
- behave differently from mathematically exact sphere tracing;
- depend strongly on thresholds and scale.

This distinction matters when you later build more precise raymarchers.

## 16.5 The ground field

The surface occurs when:

```text
p.y + 2.2 + terrainValue × amp = 0
```

Solve for Y:

```text
p.y = -2.2 - terrainValue × amp
```

Because `terrainValue` is nonnegative after `abs()`, the terrain lies at or below `-2.2` in this coordinate system.

Increasing `amp` makes the downward displacement larger. Visually, depending on camera framing, this reads as taller/deeper terrain relief.

## 16.6 The dome field

```glsl
float dome = 14.0 - length(p);
```

Compare with a conventional sphere SDF:

```glsl
length(p) - 14.0
```

The sign is reversed.

For this dome expression:

- inside radius 14: positive;
- on radius 14: zero;
- outside radius 14: negative.

It acts as an enclosing inside-out boundary around the camera.

## 16.7 Combining fields

```glsl
return min(ground, dome);
```

At every point, choose the smaller field value.

For conventional consistently signed SDFs, `min(a,b)` represents a union. Here the sign conventions and height-field approximation are stylized, but the practical effect is that the marcher can terminate on either the terrain boundary or the enclosing sphere boundary.

The dome prevents rays from traveling forever into an empty background and contributes to the visual enclosure.

## 16.8 Marching code

```glsl
float marchSteps(vec3 ro, vec3 rd)
{
    float d = 0.0;

    for (int i = 0; i < STEPS; i++)
    {
        float h = map(ro + rd * d);

        if (h < 0.001)
            return float(i);

        d += h;

        if (d > FAR)
            break;
    }

    return float(STEPS);
}
```

### `d = 0`

Start at the ray origin.

### `ro + rd * d`

Calculate current point along the ray.

### `h = map(...)`

Ask scene for distance-like step size.

### `h < 0.001`

Treat a very small value as a hit.

Exact equality to zero is not reliable because floating-point values and iterative approximation rarely land on exactly zero.

### `d += h`

Advance along the ray by the returned amount.

### `d > FAR`

Stop if travel exceeds the selected maximum distance.

### `return STEPS`

If no earlier hit returned, report the maximum step count.

## 16.9 What the function returns—and what it does not

It returns the number of iterations, not:

- hit position;
- traveled distance;
- surface normal;
- material ID;
- physical light level.

That is an artistic design choice. Step count becomes image structure.

## 16.10 Step-count shading

```glsl
float c = pow(steps / float(STEPS), 1.6) * 1.8;
```

First normalize:

```text
steps / maximum steps
```

Then shape contrast with `pow`.

Then increase intensity.

Rays that require more steps receive more brightness. Grazing rays often converge slowly, producing bright contours and granular forms.

This is not conventional lighting. It is visualization of algorithmic effort.

That is a useful artistic insight:

> an internal computational measurement can become the visual material.

You can similarly visualize:

- distance traveled;
- normal direction;
- iteration count;
- field value;
- error amount;
- escape time;
- particle age;
- feedback accumulation.

---
# 17. Rebuilding the dunes shader in programmer order

A productive programmer does not begin by typing the entire finished shader from memory. They establish a working output, add one subsystem, and verify each subsystem before continuing.

This section reconstructs the shader through checkpoints. The code uses modern TouchDesigner-style fragment output so each checkpoint can later be pasted into a GLSL TOP. During the conceptual stages, assume these uniforms exist:

```glsl
uniform float uTime;
uniform float uLfo;
uniform vec2 uMouse;

layout(location = 0) out vec4 fragColor;
```

TouchDesigner provides output resolution through:

```glsl
uTDOutputInfo.res.zw
```

## 17.1 Stage 0: define the visual requirements

Before code, describe the intended system in ordinary language.

### Inputs

- elapsed time;
- one LFO in `-1..1`;
- two-dimensional mouse control in `0..1`;
- output resolution.

### Scene

- a procedural wavy terrain;
- an enclosing spherical boundary;
- an orbiting camera controlled by mouse.

### Rendering

- raymarch up to 20 steps;
- use step count as brightness;
- multiply by animated grain;
- multiply by LFO gate;
- output monochrome or red.

This list becomes the implementation plan.

## 17.2 Stage 1: prove that the shader writes a color

```glsl
layout(location = 0) out vec4 fragColor;

void main()
{
    vec4 color = vec4(1.0, 0.0, 0.0, 1.0);
    fragColor = TDOutputSwizzle(color);
}
```

Expected result: solid red.

If this fails, do not add terrain. Fix the GLSL TOP connection and compiler error first.

### Concepts introduced

- output declaration;
- `main()`;
- `vec4` RGBA value;
- TouchDesigner output swizzle.

## 17.3 Stage 2: visualize normalized screen coordinates

```glsl
layout(location = 0) out vec4 fragColor;

void main()
{
    vec2 resolution = uTDOutputInfo.res.zw;
    vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;

    vec3 color = vec3(uv.x + 0.5, uv.y + 0.5, 0.0);
    fragColor = TDOutputSwizzle(vec4(color, 1.0));
}
```

Expected result:

- red changes horizontally;
- green changes vertically;
- center is approximately `(0.5, 0.5, 0)`.

Why add `0.5`? Centered `uv` contains negative values. Adding `0.5` shifts much of the visible range into standard display values.

### Diagnostic variation

Show the absolute coordinate magnitude:

```glsl
float distanceFromCenter = length(uv);
fragColor = TDOutputSwizzle(vec4(vec3(distanceFromCenter), 1.0));
```

This creates circular distance bands or a radial gradient. It proves `length()` is operating geometrically.

## 17.4 Stage 3: verify time

```glsl
uniform float uTime;
layout(location = 0) out vec4 fragColor;

void main()
{
    float pulse = 0.5 + 0.5 * sin(uTime);
    fragColor = TDOutputSwizzle(vec4(vec3(pulse), 1.0));
}
```

Expected result: whole image fades smoothly between black and white.

Breakdown:

```text
sin(uTime)      → -1..1
0.5 * sin(...)  → -0.5..0.5
+ 0.5           → 0..1
```

If it is static, the problem is uniform binding, not raymarching.

## 17.5 Stage 4: verify mouse uniform

```glsl
uniform vec2 uMouse;
layout(location = 0) out vec4 fragColor;

void main()
{
    fragColor = TDOutputSwizzle(
        vec4(uMouse.x, uMouse.y, 0.0, 1.0)
    );
}
```

Expected result:

- moving X changes red;
- moving Y changes green.

If values are outside `0..1`, correct the CHOP mapping before proceeding.

## 17.6 Stage 5: build one sine terrain component

```glsl
float terrain(vec3 p)
{
    return sin(p.x * 1.7);
}
```

To see it directly in 2D:

```glsl
void main()
{
    vec2 resolution = uTDOutputInfo.res.zw;
    vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;

    float value = terrain(vec3(uv.x * 5.0, 0.0, uv.y * 5.0));
    value = 0.5 + 0.5 * value;

    fragColor = TDOutputSwizzle(vec4(vec3(value), 1.0));
}
```

Expected result: vertical sine bands.

### Why multiply `uv` by 5?

The visible coordinate span is relatively small. Multiplication samples a broader region of the mathematical terrain and reveals more cycles.

## 17.7 Stage 6: nest a sine inside another sine

```glsl
float terrain(vec3 p)
{
    return sin(p.x * 1.7 + sin(p.z * 0.6) * 1.5);
}
```

Read from the inside outward:

1. `p.z * 0.6`: slow variation along Z;
2. `sin(...)`: value from `-1..1`;
3. `* 1.5`: phase deviation amount;
4. add to `p.x * 1.7`;
5. outer sine creates X waves whose phase bends according to Z.

Audio analogy: phase modulation. The Z-dependent sine modulates the phase of the X-dependent sine.

## 17.8 Stage 7: add layers

```glsl
float terrain(vec3 p)
{
    float waveA = sin(p.x * 1.7 + sin(p.z * 0.6) * 1.5);
    float waveB = 0.5 * sin(p.z * 2.3 + 11.0);
    float waveC = 0.3 * sin((p.x + p.z) * 4.1 + 3.0);

    return waveA + waveB + waveC;
}
```

Each layer has a different:

- direction;
- spatial frequency;
- amplitude;
- phase offset.

This resembles additive synthesis, except the independent variable is spatial position rather than time.

### Layer roles

`waveA`:

- strongest layer;
- X-oriented;
- bent by low-frequency Z modulation.

`waveB`:

- half amplitude;
- Z-oriented;
- phase shifted by 11 radians.

`waveC`:

- smaller amplitude;
- diagonal because it uses `x + z`;
- higher spatial frequency.

## 17.9 Stage 8: fold and scale terrain

```glsl
return abs(waveA + waveB + waveC) * 0.4;
```

`abs()` folds negative valleys upward. Multiplication by `0.4` reduces total range.

Diagnostic display should remap carefully. Because the output is now nonnegative, try:

```glsl
float value = terrain(...);
fragColor = TDOutputSwizzle(vec4(vec3(value), 1.0));
```

Do not assume all values fit `0..1`; use a floating-point TOP format or clamp for diagnostics:

```glsl
value = clamp(value, 0.0, 1.0);
```

## 17.10 Stage 9: add time to the terrain input

Do not initially animate every expression. Add time in one controlled location:

```glsl
vec3 samplePosition = vec3(
    uv.x * 5.0,
    0.0,
    uv.y * 5.0 + uTime * 0.5
);
```

The field appears to travel in Z.

Important distinction:

- stored points are not moving;
- the sampling address moves through a static mathematical function.

This is analogous to scanning through a wavetable with changing phase.

## 17.11 Stage 10: write the scene `map()`

```glsl
uniform float uTime;
uniform vec2 uMouse;

float mapScene(vec3 p)
{
    float my = 1.0 - uMouse.y;
    float amp = 0.5 + 2.5 * my;
    float freq = 0.35 + 1.6 * uMouse.x;

    float terrainValue = terrain(vec3(
        p.x * freq,
        0.0,
        p.z * freq + uTime * 0.50
    ));

    float ground = p.y + 2.2 + terrainValue * amp;
    float dome = 14.0 - length(p);

    return min(ground, dome);
}
```

The name `mapScene` is used here to avoid confusion with generic mapping functions. The supplied shader calls it `map`.

### Test `mapScene()` without raymarching

You can display a 2D slice through the 3D field:

```glsl
void main()
{
    vec2 resolution = uTDOutputInfo.res.zw;
    vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;

    vec3 p = vec3(uv.x * 15.0, uv.y * 15.0, 0.0);
    float field = mapScene(p);

    float edge = 1.0 - smoothstep(0.0, 0.05, abs(field));
    fragColor = TDOutputSwizzle(vec4(vec3(edge), 1.0));
}
```

This shows the zero boundary of a planar slice. It is a powerful debugging method for implicit fields.

## 17.12 Stage 11: establish a fixed camera

Start with no mouse orbit:

```glsl
vec3 ro = vec3(0.0, 1.2, 8.0);
vec3 fwd = normalize(-ro);
vec3 rgt = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
vec3 up = cross(rgt, fwd);
vec3 rd = normalize(uv.x * rgt + uv.y * up + 0.7 * fwd);
```

Before raymarching, visualize direction as color:

```glsl
vec3 debugDirection = 0.5 + 0.5 * rd;
fragColor = TDOutputSwizzle(vec4(debugDirection, 1.0));
```

Direction components are approximately `-1..1`, so map them to `0..1`.

Expected:

- center shows forward direction color;
- horizontal and vertical gradients reveal changing ray directions;
- image is smooth and stable.

## 17.13 Stage 12: add the marcher

```glsl
const int STEPS = 20;
const float FAR = 50.0;

float marchSteps(vec3 ro, vec3 rd)
{
    float d = 0.0;

    for (int i = 0; i < STEPS; i++)
    {
        vec3 p = ro + rd * d;
        float h = mapScene(p);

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
```

This expanded version stores `p` explicitly for readability. The supplied shader compresses it into:

```glsl
float h = map(ro + rd * d);
```

Both describe the same operation.

## 17.14 Stage 13: display raw step count

```glsl
float steps = marchSteps(ro, rd);
float normalizedSteps = steps / float(STEPS);
fragColor = TDOutputSwizzle(vec4(vec3(normalizedSteps), 1.0));
```

Do not add grain yet. You need to see whether the raymarch structure itself works.

Questions to ask:

- Is there a coherent landscape-like form?
- Does the camera appear to face the origin?
- Are most pixels stuck at exactly one value?
- Does changing `STEPS` change detail?
- Does changing `FAR` alter the boundary?

## 17.15 Stage 14: shape step-count contrast

```glsl
float c = pow(normalizedSteps, 1.6) * 1.8;
```

Display `c` alone:

```glsl
fragColor = TDOutputSwizzle(vec4(vec3(c), 1.0));
```

Temporarily clamp if needed:

```glsl
c = clamp(c, 0.0, 1.0);
```

Then remove the clamp if your intended output format and downstream chain can use values above one.

## 17.16 Stage 15: build and test the hash

```glsl
float hash(float n)
{
    return fract(sin(n) * 43758.5453123);
}
```

This is pseudorandom, not cryptographically random. It maps one float input to a repeatable irregular float pattern.

Display it:

```glsl
vec2 g = gl_FragCoord.xy / resolution;
float noiseValue = hash(g.x * 127.1 + g.y * 311.7);
fragColor = TDOutputSwizzle(vec4(vec3(noiseValue), 1.0));
```

Expected result: fine static noise-like structure.

### Why combine X and Y with different constants?

If X and Y entered identically, many positions could collapse onto the same input pattern. Different coefficients mix the coordinates into a scalar with less obvious alignment.

The constants are not sacred. They are chosen to produce visually irregular variation with this inexpensive formula.

## 17.17 Stage 16: animate the grain

```glsl
float grain = hash(
    g.x * 127.1 +
    g.y * 311.7 +
    fract(uTime) * 17.0
) * 0.5 + 0.5;
```

The raw hash is approximately `0..1`.

Then:

```text
hash × 0.5 + 0.5
```

maps it approximately to `0.5..1.0`.

This means grain only darkens intensity by up to half; it does not normally increase intensity above the ungrained value.

Display grain alone before multiplying it by terrain.

## 17.18 Stage 17: multiply structure by grain

```glsl
float intensity = c * grain;
```

This modulation is similar to ring multiplication or amplitude modulation:

```text
structured image × noisy control field
```

Because the grain changes per fragment and over time, the smooth step-count structure breaks into flickering granular texture.

This is where the image begins to resemble particles. There are still no stored particle objects.

## 17.19 Stage 18: add the LFO gate

```glsl
float gate = 0.12 + 0.88 * max(uLfo, 0.0);
```

Test gate alone:

```glsl
fragColor = TDOutputSwizzle(vec4(vec3(gate), 1.0));
```

Then combine:

```glsl
float intensity = c * grain * gate;
```

## 17.20 Stage 19: choose color

### Grayscale

```glsl
vec3 finalColor = vec3(intensity);
```

### Pure red

```glsl
vec3 finalColor = vec3(intensity, 0.0, 0.0);
```

### Tinted red

```glsl
vec3 redTint = vec3(1.0, 0.03, 0.01);
vec3 finalColor = redTint * intensity;
```

### Uniform-controlled color

```glsl
uniform vec4 uColor;
vec3 finalColor = uColor.rgb * intensity;
```

Then output:

```glsl
fragColor = TDOutputSwizzle(vec4(finalColor, 1.0));
```

## 17.21 Stage 20: add mouse orbit only after fixed camera works

```glsl
float my = 1.0 - uMouse.y;
float ang = (uMouse.x - 0.5) * 3.0;

vec3 ro = vec3(
    sin(ang) * 8.0,
    1.2 + (my - 0.5) * 3.0,
    cos(ang) * 8.0
);
```

Mouse X is used twice:

1. in `mapScene`, it changes terrain frequency;
2. in camera setup, it changes orbit angle.

This coupling means one control changes both scene texture and viewpoint. That can feel organic, but it also makes debugging harder.

For a production TouchDesigner system, consider separating them:

```glsl
uniform float uTerrainFrequencyControl;
uniform float uCameraOrbit;
```

Then you can intentionally recouple them with CHOP routing when desired.

## 17.22 Final TouchDesigner-style shader

```glsl
uniform float uTime;
uniform float uLfo;
uniform vec2 uMouse;
uniform vec4 uColor;

layout(location = 0) out vec4 fragColor;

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

float mapScene(vec3 p)
{
    float my = 1.0 - uMouse.y;
    float amp = 0.5 + 2.5 * my;
    float freq = 0.35 + 1.6 * uMouse.x;

    float ground = p.y + 2.2
        + terrain(vec3(
            p.x * freq,
            0.0,
            p.z * freq + uTime * 0.50
        )) * amp;

    float dome = 14.0 - length(p);
    return min(ground, dome);
}

float marchSteps(vec3 ro, vec3 rd)
{
    float d = 0.0;

    for (int i = 0; i < STEPS; i++)
    {
        float h = mapScene(ro + rd * d);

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
    vec2 resolution = uTDOutputInfo.res.zw;
    vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;

    float my = 1.0 - uMouse.y;
    float ang = (uMouse.x - 0.5) * 3.0;

    vec3 ro = vec3(
        sin(ang) * 8.0,
        1.2 + (my - 0.5) * 3.0,
        cos(ang) * 8.0
    );

    vec3 fwd = normalize(-ro);
    vec3 rgt = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(rgt, fwd);
    vec3 rd = normalize(uv.x * rgt + uv.y * up + 0.7 * fwd);

    float steps = marchSteps(ro, rd);
    float c = pow(steps / float(STEPS), 1.6) * 1.8;

    vec2 g = gl_FragCoord.xy / resolution;
    float grain = hash(
        g.x * 127.1
        + g.y * 311.7
        + fract(uTime) * 17.0
    ) * 0.5 + 0.5;

    float gate = 0.12 + 0.88 * max(uLfo, 0.0);
    float intensity = c * grain * gate;

    vec3 finalColor = uColor.rgb * intensity;
    fragColor = TDOutputSwizzle(vec4(finalColor, 1.0));
}
```

The repository includes this as `examples/glsl/08_dunes_touchdesigner.frag`.

---

# 18. Complete line-by-line analysis of the dunes shader

This section returns to the exact conceptual organization of the supplied browser shader.

## 18.1 Header comments

```glsl
// example-dunes.glsl - an ORIGINAL raymarcher...
```

Comments communicate authorship, intent, license, and host expectations. They do not affect shader output.

For project code, comments should explain:

- why a non-obvious choice exists;
- expected input ranges;
- coordinate conventions;
- host-specific requirements;
- artistic meaning of unusual calculations.

Avoid comments that only restate syntax:

```glsl
float d = 0.0; // set d to zero
```

Prefer:

```glsl
float d = 0.0; // accumulated travel distance along the ray
```

## 18.2 Precision compatibility block

```glsl
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
```

### Preprocessor condition

`#ifdef` asks whether a preprocessor symbol is defined.

### High precision path

```glsl
precision highp float;
```

sets default floating-point precision to high.

### Fallback

```glsl
precision mediump float;
```

uses medium precision if high precision is unavailable in the target environment.

### TouchDesigner port

Remove this block for the modern GLSL TOP version in this guide.

## 18.3 Uniforms

```glsl
uniform float time;
uniform float lfoJs;
uniform vec2 mouse;
uniform vec2 resolution;
```

These are interfaces from host to shader.

### `time`

Continuous elapsed seconds.

### `lfoJs`

A JavaScript-generated sine wave in `-1..1`. The comment establishes a cross-media relationship: the same value drives audio and image.

### `mouse`

Two normalized control values. The host’s Y axis points downward.

### `resolution`

Canvas dimensions in pixels.

### TouchDesigner substitutions

```text
time       → uTime custom uniform
lfoJs      → uLfo custom uniform
mouse      → uMouse custom uniform
resolution → uTDOutputInfo.res.zw built-in data
```

## 18.4 Constants

```glsl
const int STEPS = 20;
const float FAR = 50.0;
```

### `STEPS`

Maximum loop iterations per ray.

Higher values can improve convergence/detail but increase cost.

### `FAR`

Maximum accumulated travel distance.

This is distinct from number of iterations. A ray can take a few large steps and exceed `FAR`, or many small steps without doing so.

## 18.5 Hash function

```glsl
float hash(float n)
{
    return fract(sin(n) * 43758.5453123);
}
```

### Input

One scalar `n`.

### `sin(n)`

Produces deterministic oscillation.

### large multiplication

The large constant spreads tiny sine differences across many integer and fractional ranges.

### `fract(...)`

Discards the integer part and retains an irregular-looking fractional value.

### Limitations

- deterministic;
- can show correlation;
- not high-quality randomness;
- dependent on floating-point behavior;
- useful because it is cheap and visually adequate for grain.

## 18.6 Terrain function declaration

```glsl
float terrain(vec3 p)
```

Maps 3D position `p` to one float.

The function only uses `p.x` and `p.z`. `p.y` is ignored. Passing a `vec3` keeps the interface aligned with world-space position and allows future extension.

## 18.7 First terrain term

```glsl
sin(p.x * 1.7 + sin(p.z * 0.6) * 1.5)
```

Evaluation order:

1. multiply Z by `0.6`;
2. take sine;
3. multiply by `1.5`;
4. multiply X by `1.7`;
5. add modulation to X phase;
6. take outer sine.

This produces a wave primarily across X whose phase curves over Z.

## 18.8 Second terrain term

```glsl
0.5 * sin(p.z * 2.3 + 11.0)
```

- direction: Z;
- frequency: `2.3` radians per coordinate unit;
- phase offset: `11.0`;
- amplitude: `0.5`.

The phase offset does not change frequency. It changes where the cycle begins.

## 18.9 Third terrain term

```glsl
0.3 * sin((p.x + p.z) * 4.1 + 3.0)
```

Using `p.x + p.z` creates diagonal wavefronts. Points with the same X+Z sum share the same phase.

- higher frequency: `4.1`;
- smaller amplitude: `0.3`;
- phase offset: `3.0`.

## 18.10 Terrain sum, absolute value, and scale

```glsl
return abs(termA + termB + termC) * 0.4;
```

The sum may be positive or negative. `abs` folds it positive. Scaling sets overall terrain contribution before mouse-controlled amplitude.

## 18.11 Scene map

```glsl
float map(vec3 p)
```

This is not a key-value map or dictionary. In shader/raymarching code, `map` conventionally means “map a spatial point to a scene field value.”

A clearer beginner name is `mapScene`.

## 18.12 Mouse Y flip

```glsl
float my = 1.0 - mouse.y;
```

The host reports Y downward:

```text
top = 0
bottom = 1
```

The shader wants:

```text
bottom = 0
top = 1
```

Subtracting from one reverses the range.

If TouchDesigner supplies Y upward already, either:

- remove this flip; or
- deliberately convert your CHOP control to downward Y so the original formula remains unchanged.

Do not invert Y twice.

## 18.13 Terrain amplitude mapping

```glsl
float amp = 0.5 + 2.5 * my;
```

Input `my`:

```text
0..1
```

Output `amp`:

```text
0.5..3.0
```

General range mapping formula:

```text
output = outputMin + normalizedInput × (outputMax - outputMin)
```

Here:

```text
0.5 + my × (3.0 - 0.5)
= 0.5 + my × 2.5
```

## 18.14 Terrain frequency mapping

```glsl
float freq = 0.35 + 1.6 * mouse.x;
```

Input:

```text
0..1
```

Output:

```text
0.35..1.95
```

Higher frequency compresses more terrain variation into the same world-space distance.

## 18.15 Ground expression

```glsl
float ground = p.y + 2.2
             + terrain(vec3(
                   p.x * freq,
                   0.0,
                   p.z * freq + time * 0.50
               )) * amp;
```

### `p.y + 2.2`

Creates a horizontal plane zero at `p.y = -2.2` before terrain displacement.

### X and Z multiplied by frequency

Changes spatial density.

### `time * 0.50` added to Z

Moves the procedural sampling position at half a world-coordinate unit per second.

### terrain multiplied by amp

Controls relief amount.

## 18.16 Dome expression

```glsl
float dome = 14.0 - length(p);
```

Zero on a sphere radius 14.

Because the sign is reversed from a conventional outward sphere SDF, it represents an inside-oriented field for this scene logic.

## 18.17 Scene combination

```glsl
return min(ground, dome);
```

The marcher uses the smaller value as its next step estimate and hit test value.

## 18.18 March function declaration

```glsl
float marchSteps(vec3 ro, vec3 rd)
```

Inputs:

- ray origin;
- ray direction.

Output:

- iteration count as a float.

## 18.19 Accumulated distance

```glsl
float d = 0.0;
```

`d` is not a local distance field value. It is total travel along the ray.

Naming alternatives:

```glsl
float travel = 0.0;
float rayDistance = 0.0;
```

## 18.20 For loop

```glsl
for (int i = 0; i < STEPS; i++)
```

`i` is the current iteration number.

At first iteration:

```text
i = 0
```

After each iteration:

```text
i = i + 1
```

## 18.21 Sample position and field query

```glsl
float h = map(ro + rd * d);
```

Expanded:

```glsl
vec3 currentPosition = ro + rd * d;
float h = map(currentPosition);
```

`h` is the current scene field value.

## 18.22 Hit threshold

```glsl
if (h < 0.001)
    return float(i);
```

A small or negative value is considered a hit.

Because the field is approximate, this threshold is part of the visual tuning.

Larger threshold:

- earlier hit;
- potentially thicker or less precise surfaces;
- fewer iterations.

Smaller threshold:

- more precision;
- potentially more iterations;
- greater chance of missing due to numerical behavior or limited steps.

## 18.23 Advance distance

```glsl
d += h;
```

Equivalent:

```glsl
d = d + h;
```

This is feedback inside the loop: the next sample position depends on the accumulated result of previous steps.

Pd/Max conceptual patch:

```text
previous d → [+ h] → store as new d → next iteration
```

In a patch, you would need an iterative structure, feedback register, Gen loop, or JavaScript/code object. Text code makes the iteration concise.

## 18.24 Far-distance exit

```glsl
if (d > FAR)
    break;
```

`break` exits the loop but not the function. Execution continues after the loop.

The function then returns `STEPS`.

## 18.25 Main coordinate setup

```glsl
vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;
```

This gives aspect-preserving centered coordinates.

## 18.26 Camera angle

```glsl
float ang = (mouse.x - 0.5) * 3.0;
```

Mouse X `0..1` becomes:

```text
-0.5..0.5
```

then:

```text
-1.5..1.5 radians
```

This is an orbit range of about 172 degrees total.

## 18.27 Camera position

```glsl
vec3 ro = vec3(
    sin(ang) * 8.0,
    1.2 + (my - 0.5) * 3.0,
    cos(ang) * 8.0
);
```

### X/Z orbit

Sine and cosine parameterize a circle.

### Y position

`my - 0.5` maps `0..1` to `-0.5..0.5`.

Multiply by 3:

```text
-1.5..1.5
```

Add 1.2:

```text
-0.3..2.7
```

## 18.28 Forward vector

```glsl
vec3 fwd = normalize(-ro);
```

Camera points at world origin.

## 18.29 Right vector

```glsl
vec3 rgt = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
```

Creates camera-right perpendicular to forward and world-up.

Potential edge case: if forward becomes parallel or nearly parallel to world-up, the cross product approaches zero and normalization becomes unstable. The current camera orbit avoids looking exactly straight up/down.

## 18.30 Up vector

```glsl
vec3 up = cross(rgt, fwd);
```

Completes the camera basis.

## 18.31 Per-fragment ray direction

```glsl
vec3 rd = normalize(uv.x * rgt + uv.y * up + 0.7 * fwd);
```

This is a pinhole-style camera construction.

The screen coordinate chooses offsets in the camera’s right/up plane, and `0.7*fwd` points through an image plane in front of the camera.

## 18.32 Marching result

```glsl
float steps = marchSteps(ro, rd);
```

One scalar iteration count for this fragment’s ray.

## 18.33 Brightness

```glsl
float c = pow(steps / float(STEPS), 1.6) * 1.8;
```

The normalization is essential. Without it, changing `STEPS` would radically change the numeric brightness scale.

## 18.34 Grain coordinates

```glsl
vec2 g = gl_FragCoord.xy / resolution;
```

This produces normalized corner-based coordinates approximately `0..1`.

Unlike `uv`, `g` is not centered and does not use height-only normalization. It is used only to seed grain, so the distinct coordinate convention is acceptable.

## 18.35 Grain expression

```glsl
float grain = hash(
    g.x * 127.1
    + g.y * 311.7
    + fract(time) * 17.0
) * 0.5 + 0.5;
```

One scalar seed combines X, Y, and repeating time.

Because `fract(time)` resets once per second, the exact grain-driving phase has a discontinuity at integer seconds. The hash already flickers strongly frame to frame, so this may be visually acceptable or desirable.

If you want non-resetting time, use:

```glsl
uTime * 17.0
```

If precision degrades after very long runtime, wrap at a larger period:

```glsl
mod(uTime, 1000.0) * 17.0
```

## 18.36 LFO gate

```glsl
float gate = 0.12 + 0.88 * max(lfoJs, 0.0);
```

Cases:

```text
lfoJs <= 0 → gate = 0.12
lfoJs = 0.5 → gate = 0.56
lfoJs = 1.0 → gate = 1.0
```

The negative half-cycle is flattened to the floor rather than mirrored.

Alternative full-wave behavior:

```glsl
float gate = 0.12 + 0.88 * abs(lfoJs);
```

Alternative bipolar-to-unipolar behavior:

```glsl
float gate = 0.12 + 0.88 * (0.5 + 0.5 * lfoJs);
```

Each mapping has a different rhythm.

## 18.37 Final color

```glsl
gl_FragColor = vec4(vec3(c * grain * gate), 1.0);
```

Breakdown:

```glsl
float intensity = c * grain * gate;
```

Then:

```glsl
vec3(intensity)
```

copies intensity into R, G, and B.

Then:

```glsl
vec4(rgb, 1.0)
```

adds opaque alpha.

Red version:

```glsl
float intensity = c * grain * gate;
gl_FragColor = vec4(intensity, 0.0, 0.0, 1.0);
```

TouchDesigner modern version:

```glsl
float intensity = c * grain * gate;
vec4 color = vec4(intensity, 0.0, 0.0, 1.0);
fragColor = TDOutputSwizzle(color);
```

---
# 19. Porting the Shader to TouchDesigner

This chapter takes the conceptual work from the previous chapters and places it inside a real TouchDesigner network. The goal is not merely to obtain an image. The goal is to understand what every operator contributes, where the code lives, which processor performs which part of the work, and how values travel from TouchDesigner into the shader.

## 19.1 The complete system at a glance

A useful first approximation is:

```text
TouchDesigner timeline / CHOP controls
                │
                ▼
       uniform values on CPU
                │
       uploaded to the GPU
                │
                ▼
     GLSL TOP runs fragment shader
     once for each output fragment
                │
                ▼
         output GPU texture
                │
                ▼
       Null TOP / Composite / Out
```

The important parts are:

- The shader source is stored as text, normally in a Text DAT.
- TouchDesigner asks the graphics driver to compile that source.
- The compiled shader runs on the GPU.
- The GLSL TOP creates an output texture.
- CHOPs, parameters, and Python expressions provide changing control values.
- Those control values become uniforms available to every shader invocation.

This resembles a Max or Pd patch in which a group of control objects drives a DSP object, but the execution model is different:

```text
Max/Pd message value → object inlet → object changes state
TouchDesigner CHOP value → GLSL uniform → every fragment sees that value
```

A uniform is not a stream of separate per-pixel values. It is one value shared uniformly by all invocations for that draw call. That shared quality is the reason for the name **uniform**.

## 19.2 What TouchDesigner operators represent computationally

| TouchDesigner element | What it looks like in the network | What it means computationally |
|---|---|---|
| Text DAT | A text editor/operator | Source-code characters stored in CPU memory |
| GLSL TOP | A visual operator | A GPU rendering operation that writes a texture |
| TOP | An image operator | Usually a texture or image-processing operation on the GPU |
| CHOP | A channel/sample operator | Numeric samples, commonly evaluated or prepared on the CPU |
| Constant CHOP | Named numeric channels | Persistent control values, comparable to number boxes in Max/Pd |
| LFO CHOP | Oscillating channel | A generated control signal sampled by the network as it cooks |
| Math CHOP | Range/scaling operation | Numerical transformation, comparable to `scale`, multiplication, addition, or expression objects |
| Null CHOP/TOP | Stable endpoint | A named handoff point; often used to isolate downstream references |
| Parameter expression | Python expression in a parameter | CPU-side dependency that reads another operator/value |
| Uniform | Variable declared in GLSL | Data uploaded for the shader and shared by its invocations |
| Fragment | One candidate output sample/pixel | One parallel execution of the fragment shader |
| Texture | GPU image memory | A two-dimensional array of texels, often displayed as an image |

The word **cook** in TouchDesigner means that an operator evaluates because its output is needed or one of its dependencies changed. It is analogous to evaluation in a dataflow patch, though TouchDesigner combines CPU operators, GPU operators, timeline state, and dependency tracking.

## 19.3 Browser shader versus TouchDesigner shader

The supplied shader was written for an HTML/WebGL host. A browser page supplies values named:

```glsl
uniform float time;
uniform float lfoJs;
uniform vec2 mouse;
uniform vec2 resolution;
```

TouchDesigner can supply equivalent values, but its current GLSL TOP environment has several conventions worth adopting.

### Browser-oriented form

```glsl
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 resolution;

void main()
{
    vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;
    gl_FragColor = vec4(1.0);
}
```

### Current TouchDesigner-oriented form

```glsl
layout(location = 0) out vec4 fragColor;

void main()
{
    vec2 resolution = uTDOutputInfo.res.zw;
    vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;
    fragColor = TDOutputSwizzle(vec4(1.0));
}
```

Main differences:

1. Do not manually add a `#version` line to the GLSL TOP shader. TouchDesigner inserts the appropriate version declaration.
2. Desktop GLSL does not need the WebGL precision block shown above.
3. `uTDOutputInfo.res.zw` provides output width and height.
4. A declared output such as `fragColor` replaces the older `gl_FragColor` style.
5. `TDOutputSwizzle()` lets TouchDesigner apply the correct output-channel ordering for the active graphics API and texture format.

## 19.4 Create a dedicated component

In the network editor:

1. Create a **Base COMP**.
2. Name it:

```text
dunes_system
```

3. Enter that component.

A Base COMP gives the project a boundary. The shader, controls, diagnostics, and output can live together rather than becoming scattered throughout the larger performance patch.

This resembles making an abstraction in Pd or a subpatcher/abstraction in Max:

```text
Pd:  [pd dunes_system] or dunes_system.pd
Max: [p dunes_system] or dunes_system.maxpat
TD:  Base COMP named dunes_system
```

The purpose is not only visual tidiness. It gives the subsystem:

- a stable path;
- a place for custom parameters later;
- a clear input/output contract;
- an easier route for reuse in other projects;
- a place to disable cooking when not in use.

## 19.5 Create the shader source DAT

Inside `dunes_system`:

1. Create a **Text DAT**.
2. Name it:

```text
dunes_pixel
```

3. Open its text editor.
4. Paste the TouchDesigner version of the shader from Section 17 or from:

```text
examples/glsl/08_dunes_touchdesigner.frag
```

The DAT itself does not execute the visual algorithm. It is a container for source text. The GLSL TOP reads it and asks the graphics system to compile it.

A close Max/Pd analogy would be a codebox or embedded source object, except the compiled result is a GPU shader rather than an ordinary message object.

## 19.6 Create the GLSL TOP

1. Create a **GLSL TOP**.
2. Name it:

```text
dunes_glsl
```

3. On its shader parameters, assign `dunes_pixel` as the **Pixel Shader** DAT.
4. Use the vertex/pixel shader mode.
5. Set the output resolution explicitly while learning, for example:

```text
1280 × 720
```

6. Add a **Null TOP** after it and name the Null:

```text
out_dunes
```

The basic image chain is now:

```text
[dunes_glsl] → [out_dunes]
```

The Null TOP is not required by GLSL. It is a project-management device. Downstream operators can always connect to `out_dunes`, even if you later insert a Level TOP, Blur TOP, Feedback TOP, or other processing between the shader and the endpoint.

## 19.7 Why the GLSL TOP can work without an input image

Many TOPs process input textures. This shader generates an image procedurally, so it does not need a source image.

For each output fragment, the shader obtains:

- its current screen position through `gl_FragCoord`;
- the output resolution through `uTDOutputInfo`;
- time, mouse, LFO, and color through uniforms;
- the remainder of the scene from mathematical functions.

Conceptually:

```text
No photographed input image
        │
        ▼
coordinates + time + controls + math
        │
        ▼
new pixel color
```

This is similar to an oscillator in audio. An oscillator does not need an incoming sound file to produce a waveform. It generates values from phase, frequency, amplitude, and a waveform function. A procedural shader similarly generates image values from coordinates, time, controls, and functions.

## 19.8 Use modern shader output syntax

Near the beginning of the TouchDesigner shader, declare:

```glsl
layout(location = 0) out vec4 fragColor;
```

At the end, assign:

```glsl
fragColor = TDOutputSwizzle(finalColor);
```

For example:

```glsl
float intensity = c * grain * gate;
vec4 finalColor = vec4(uColor.rgb * intensity, 1.0);
fragColor = TDOutputSwizzle(finalColor);
```

`location = 0` says that this output writes to the first color attachment. A shader can have multiple outputs, but this project only needs one.

`TDOutputSwizzle` should be considered part of the TouchDesigner-facing output layer. Your artistic color math happens before it. The function ensures the result is written correctly for TouchDesigner’s active rendering backend.

## 19.9 Obtain resolution from TouchDesigner

Replace:

```glsl
uniform vec2 resolution;
```

with:

```glsl
vec2 resolution = uTDOutputInfo.res.zw;
```

TouchDesigner’s built-in output information contains:

```text
uTDOutputInfo.res.x = 1 / width
uTDOutputInfo.res.y = 1 / height
uTDOutputInfo.res.z = width
uTDOutputInfo.res.w = height
```

Therefore:

```glsl
vec2 resolution = uTDOutputInfo.res.zw;
```

extracts the width and height as a `vec2`.

The `.zw` syntax is called **swizzling**. It selects components from a vector. For a vector:

```glsl
vec4 data = vec4(a, b, c, d);
```

then:

```glsl
data.xy  // vec2(a, b)
data.zw  // vec2(c, d)
data.xzw // vec3(a, c, d)
```

Swizzling is a compact rearrangement or selection syntax. It does not imply movement in space by itself.

## 19.10 Declare custom uniforms

Use these declarations:

```glsl
uniform float uTime;
uniform float uLfo;
uniform vec2  uMouse;
uniform vec4  uColor;
```

The `u` prefix is a naming convention meaning “uniform.” GLSL does not require it, but the prefix helps distinguish external controls from local variables.

The values mean:

| Uniform | Type | Meaning |
|---|---|---|
| `uTime` | `float` | Elapsed or absolute time in seconds |
| `uLfo` | `float` | A shared modulation value, expected here in `-1..1` |
| `uMouse` | `vec2` | Two normalized controls, expected here in `0..1` |
| `uColor` | `vec4` | RGB color plus alpha/control component |

Every fragment invocation can read the same values during a render operation.

## 19.11 Ask TouchDesigner to discover the uniforms

After assigning the pixel shader DAT:

1. Open the GLSL TOP’s uniform parameter pages.
2. Use **Load Uniform Names**.
3. TouchDesigner should create or populate entries for active uniforms.

A compiler can remove a uniform that is declared but never used. Therefore, a uniform may not appear if the shader does not actually reference it. This is called **optimization**: unused work and data are omitted from the compiled program.

A useful diagnostic is to temporarily use a missing uniform in the output:

```glsl
fragColor = TDOutputSwizzle(vec4(vec3(uTime * 0.01), 1.0));
```

Compile again, then reload uniform names.

## 19.12 Bind time

For `uTime`, use a parameter expression such as:

```python
absTime.seconds
```

This expression is evaluated on the TouchDesigner side. The resulting number is passed to the uniform.

At approximately ten seconds after application start:

```text
uTime ≈ 10.0
```

The GPU does not independently know the application’s timeline. TouchDesigner computes or obtains the time value and uploads it.

The data route is:

```text
TouchDesigner clock on CPU
        │
        ▼
Python expression absTime.seconds
        │
        ▼
float uniform uTime
        │
        ▼
all fragment invocations read it
```

For deterministic cues in a performance, you may prefer a Timer CHOP or a timeline-relative value rather than application-absolute time. Absolute time keeps advancing regardless of whether a specific scene is active. A Timer CHOP can be initialized, started, paused, and reset as part of show logic.

## 19.13 Create a manual mouse/control CHOP

For a stable learning setup, begin without the physical mouse.

1. Create a **Constant CHOP**.
2. Name it:

```text
mouse_controls
```

3. Create two channels:

```text
mousex
mousey
```

4. Give each a starting value of:

```text
0.5
```

5. Create a **Null CHOP** after it named:

```text
null_mouse
```

The chain is:

```text
[mouse_controls] → [null_mouse]
```

Bind `uMouse.x` to:

```python
op('null_mouse')['mousex']
```

Bind `uMouse.y` to:

```python
op('null_mouse')['mousey']
```

This is directly comparable to two number boxes or sliders connected to an abstraction in Max/Pd.

The expressions mean:

- `op('null_mouse')`: find the operator named `null_mouse` relative to the GLSL TOP;
- `['mousex']`: select the channel named `mousex`;
- use the current channel value for the uniform component.

## 19.14 Create the LFO control

1. Create an **LFO CHOP**.
2. Name it:

```text
lfo_gate
```

3. Select a sine waveform.
4. Configure or remap the output to approximately:

```text
-1 to 1
```

5. Add a **Null CHOP** named:

```text
null_lfo
```

The chain is:

```text
[lfo_gate] → [null_lfo]
```

Bind `uLfo` to:

```python
op('null_lfo')[0]
```

`[0]` means the first channel/sample value exposed by that operator reference in this parameter context. A named channel is generally clearer when the network becomes larger:

```python
op('null_lfo')['chan1']
```

Rename the channel to something descriptive, such as `gate`, if appropriate.

The conceptual comparison is:

```text
Max: [cycle~ 0.2] or [line]/[function]
Pd:  [osc~ 0.2] or [line]
TD:  [lfo_gate] CHOP
```

However, this TouchDesigner control is being sampled as a uniform during visual cooking. It is not automatically supplying every audio-rate sample to the shader.

## 19.15 Set the red color

Use `uColor` as a uniform and set it to a red such as:

```text
R = 1.00
G = 0.03
B = 0.01
A = 1.00
```

Then the shader uses:

```glsl
vec3 coloredIntensity = uColor.rgb * intensity;
```

This multiplication works component by component:

```text
red output   = uColor.r × intensity
green output = uColor.g × intensity
blue output  = uColor.b × intensity
```

If intensity is `0.5`, then:

```text
(1.00, 0.03, 0.01) × 0.5
= (0.50, 0.015, 0.005)
```

The shape and brightness calculation remain unchanged; only the hue weighting changes.

## 19.16 The completed control network

A minimal component can look like:

```text
                         ┌──────────────────┐
                         │ Text DAT         │
                         │ dunes_pixel      │
                         └────────┬─────────┘
                                  │ shader source
                                  ▼
[mouse_controls] → [null_mouse] ─┐
                                 │ uniforms
[lfo_gate]       → [null_lfo] ───┼──→ [dunes_glsl] → [out_dunes]
                                 │
absTime.seconds ─────────────────┘
```

`uColor` may be entered directly on the GLSL TOP’s color-uniform page or driven by a Constant CHOP/custom parameter.

## 19.17 Coordinate-system diagnostic: do this before artistic debugging

Coordinate orientation is one of the most common causes of confusion when moving shader code between browser/WebGL, desktop OpenGL, Vulkan-backed systems, and host applications.

Before trusting the dunes image, temporarily use this output:

```glsl
layout(location = 0) out vec4 fragColor;

void main()
{
    vec2 resolution = uTDOutputInfo.res.zw;
    vec2 uv01 = gl_FragCoord.xy / resolution;
    fragColor = TDOutputSwizzle(vec4(uv01.x, uv01.y, 0.0, 1.0));
}
```

Expected visual interpretation:

- red should change from one horizontal side to the other;
- green should change from one vertical side to the other;
- black should occur where both values are near zero;
- yellow should occur where red and green are both high.

Do not memorize an orientation without testing the current host/backend. Observe it.

If the result is vertically opposite the intended image, transform the centered coordinate once:

```glsl
uv.y *= -1.0;
```

Do not add multiple compensating flips in several locations. Maintain one explicit orientation decision near coordinate construction.

## 19.18 Mouse Y: avoid the double-flip problem

The original browser host says that `mouse.y` points downward. Its shader compensates with:

```glsl
float my = 1.0 - mouse.y;
```

A TouchDesigner mouse channel may be supplied in a different convention, depending on the Mouse In CHOP channel and how you normalize it. Therefore, choose one of these two contracts.

### Contract A: send Y-up to the shader

TouchDesigner control:

```text
bottom = 0
top    = 1
```

Shader:

```glsl
float my = uMouse.y;
```

### Contract B: preserve the original browser contract

TouchDesigner control:

```text
top    = 0
bottom = 1
```

Shader:

```glsl
float my = 1.0 - uMouse.y;
```

Both work. The error occurs when the CHOP is flipped and the shader also flips it unintentionally.

While learning, Contract A is easier because the normalized value itself reads naturally: higher screen location means a higher value.

## 19.19 Replace manual controls with the physical mouse

After the manual Constant CHOP version works:

1. Create a **Mouse In CHOP**.
2. Inspect its channels.
3. Choose normalized or absolute-position channels appropriate to your target monitor/window.
4. Use a **Select CHOP** to isolate X and Y.
5. Use a **Math CHOP** to map each channel to `0..1`.
6. Flip Y in either the CHOP network or shader, but not both.
7. Rename the final channels `mousex` and `mousey`.
8. End the chain with `null_mouse`.

Possible network:

```text
[mousein1]
    ↓
[select_mouse_xy]
    ↓
[math_normalize_01]
    ↓
[rename_mouse]
    ↓
[null_mouse]
```

This is a dataflow translation of a small formula. The Math CHOP is doing algebra on incoming values in the same way that `scale`, `*`, `+`, or an expression object would in Max/Pd.

## 19.20 Browser-to-TouchDesigner conversion checklist

When moving another fragment shader into a GLSL TOP, check these items in order:

1. **Shader stage:** confirm that the code is a fragment/pixel shader.
2. **Version line:** remove a manually supplied `#version` unless current TouchDesigner documentation specifically requires otherwise for the context.
3. **Precision declarations:** remove WebGL-only precision boilerplate when using desktop GLSL.
4. **Output declaration:** replace legacy `gl_FragColor` with a declared output.
5. **Output swizzle:** pass the final color through `TDOutputSwizzle`.
6. **Resolution:** replace host-specific resolution uniforms with `uTDOutputInfo.res.zw`, or bind your own intentionally.
7. **Time:** rename/bind the time uniform.
8. **Mouse/input controls:** define an explicit coordinate contract.
9. **Texture sampling:** replace WebGL texture conventions with TouchDesigner sampler conventions when inputs are used.
10. **Compilation log:** read the GLSL TOP’s info/error output rather than guessing.
11. **Visual diagnostics:** output coordinates or intermediate values directly.
12. **Performance:** begin at a modest resolution and increase only after correctness.

---

# 20. Building the TouchDesigner Control Network

The shader is only one layer of an audiovisual system. This chapter develops controls that are legible, reusable, and appropriate for performance.

## 20.1 Control-rate versus audio-rate thinking

Max and Pd make a strong distinction between messages and signals:

```text
Max: ordinary objects versus MSP objects ending in ~
Pd:  control messages versus signal objects ending in ~
```

A signal object processes blocks of audio samples. At 48 kHz, one second contains 48,000 samples per channel.

A TouchDesigner CHOP may contain many time samples, but a simple GLSL uniform binding usually gives the shader one current numeric value when the TOP renders. It does not cause the fragment shader to process all 48,000 audio samples as separate time steps.

Therefore:

```text
Audio waveform samples
        │
        ▼
analysis / smoothing / reduction
        │
        ▼
one or several control values
        │
        ▼
GLSL uniforms for the current visual frame
```

This is similar to taking an audio signal in Max/Pd, measuring its amplitude with an envelope follower, converting that to a slower control value, and using that value to animate a visual parameter.

## 20.2 Build an audio-reactive gate

A basic network can be:

```text
[Audio Device In CHOP]
          ↓
[Analyze CHOP: RMS or maximum]
          ↓
[Math CHOP: fit expected range to 0..1]
          ↓
[Lag CHOP: smooth attack/release]
          ↓
[Null CHOP: null_audio_gate]
```

Then bind:

```python
op('null_audio_gate')[0]
```

to a uniform such as:

```glsl
uniform float uAudioGate;
```

Use it in the shader:

```glsl
float gate = mix(0.12, 1.0, clamp(uAudioGate, 0.0, 1.0));
```

`mix(a, b, t)` performs linear interpolation:

```text
when t = 0 → a
when t = 1 → b
between 0 and 1 → proportional value between a and b
```

In this case:

```text
uAudioGate = 0.0 → gate = 0.12
uAudioGate = 1.0 → gate = 1.00
```

This is algebraically equivalent to:

```glsl
gate = 0.12 + (1.0 - 0.12) * uAudioGate;
```

## 20.3 Why smoothing matters

Raw amplitude measurements can fluctuate rapidly. Directly applying them to brightness may create unstable flicker.

A Lag CHOP acts conceptually like a low-pass filter on the control value:

```text
sudden input change → gradual output change
```

This has a direct Max/Pd analogy:

```text
Max: [line], [line~], [slide~], [rampsmooth~]
Pd:  [line], [line~], [lop~]
```

The exact object differs, but the computational principle is similar: limit how quickly a value may change or attenuate high-frequency variation in the control signal.

Separate rise and fall behavior can create an envelope:

- fast rise, slow fall: responsive attack with lingering decay;
- slow rise, fast fall: restrained onset with abrupt disappearance;
- slow both ways: breathing motion;
- fast both ways: detailed, nervous reaction.

## 20.4 Combine LFO and audio deliberately

There is no single correct combination. Each formula encodes a behavior.

### Multiply

```glsl
float gate = lfoGate * audioGate;
```

Both must be high for maximum brightness. Audio is constrained by the LFO rhythm.

### Add and clamp

```glsl
float gate = clamp(lfoGate + audioGate, 0.0, 1.0);
```

Either source can increase brightness. Saturation may occur easily.

### Weighted blend

```glsl
float gate = mix(lfoGate, audioGate, 0.35);
```

This gives 65% weight to `lfoGate` and 35% to `audioGate`.

### Audio changes LFO depth

```glsl
float gate = 0.12 + audioGate * 0.88 * max(uLfo, 0.0);
```

The LFO defines timing while audio determines the strength of the visible pulse.

### Audio changes terrain, not brightness

```glsl
float amp = baseAmp + uAudioGate * 2.0;
```

This can be more structurally interesting because the sound alters the scene rather than merely functioning as a dimmer.

When designing mappings, state the causal sentence first:

> “The amplitude of this sound should determine how tall the terrain becomes.”

Then encode that sentence:

```glsl
float amp = mix(0.5, 3.0, uAudioGate);
```

This process resembles deciding what a control message should mean before connecting patch cords in Max/Pd.

## 20.5 Use custom parameters on the Base COMP

Once the system works, promote frequently used controls to custom parameters on `dunes_system`.

Useful parameters include:

```text
Speed
Terrain Height
Terrain Frequency
Camera Orbit
Camera Height
Grain Amount
LFO Amount
Brightness Floor
Color
Maximum Distance
Step Count preset
```

The shader can receive these as uniforms:

```glsl
uniform float uSpeed;
uniform float uTerrainHeight;
uniform float uTerrainFrequency;
uniform float uGrainAmount;
uniform float uBrightnessFloor;
```

Then replace embedded constants.

Original:

```glsl
p.z * freq + uTime * 0.50
```

Parameter-driven:

```glsl
p.z * freq + uTime * uSpeed
```

Original:

```glsl
float grain = hash(...) * 0.5 + 0.5;
```

More controllable:

```glsl
float rawGrain = hash(...);
float grain = mix(1.0, rawGrain, uGrainAmount);
```

Here:

```text
uGrainAmount = 0 → grain multiplier is always 1; no grain modulation
uGrainAmount = 1 → full raw grain modulation
```

Custom parameters turn implementation constants into an instrument interface.

## 20.6 Constants are design decisions, not magic numbers

The original shader contains values such as:

```glsl
1.7
0.6
1.5
2.3
11.0
4.1
3.0
0.4
2.2
14.0
0.50
```

A number written directly into code is often called a **literal**. An unexplained literal may be called a **magic number** because its meaning is hidden.

During exploration, literals are normal. During instrument-building, name important ones:

```glsl
const float BASE_GROUND_OFFSET = 2.2;
const float DOME_RADIUS = 14.0;
```

or expose them as uniforms:

```glsl
uniform float uGroundOffset;
uniform float uDomeRadius;
```

Naming a value converts an accidental-looking number into an explicit concept.

Compare:

```glsl
float ground = p.y + 2.2 + terrain(...) * amp;
```

with:

```glsl
float ground = p.y + uGroundOffset
             + terrain(...) * amp;
```

The second version communicates intent and is easier to perform with.

## 20.7 Make control ranges meaningful

A MIDI controller commonly supplies values in `0..127`. A normalized CHOP may use `0..1`. The shader may require another interval.

Example mapping:

```text
MIDI 0..127
    ↓ normalize
0..1
    ↓ map
terrain frequency 0.35..1.95
```

GLSL formula:

```glsl
float freq = mix(0.35, 1.95, normalizedControl);
```

TouchDesigner Math CHOP equivalent:

```text
From Range: 0 to 127
To Range:   0 to 1
```

then the shader handles the artistic range.

Or the Math CHOP can map directly to `0.35..1.95`, and the uniform receives the final value.

Choose one location for each mapping. Avoid remapping the same value repeatedly in multiple operators and shader expressions, because the final range becomes difficult to reason about.

## 20.8 Separate raw, normalized, and artistic values

A robust naming system is:

```text
midi_knob_raw       0..127
midi_knob_norm      0..1
terrain_freq        0.35..1.95
```

This is comparable to typed stages in a program:

```cpp
int rawMidi = 64;
float normalized = rawMidi / 127.0f;
float terrainFrequency = 0.35f + normalized * 1.60f;
```

The network makes those stages visible as operators. Code makes them visible as variables.

## 20.9 Create a diagnostic control panel

Inside `dunes_system`, create a Table DAT or organize comments that document:

| Control | Expected range | Current source | Shader destination |
|---|---:|---|---|
| Time | seconds | `absTime.seconds` or Timer CHOP | `uTime` |
| Mouse X | `0..1` | Constant/Mouse In CHOP | `uMouse.x` |
| Mouse Y | `0..1` | Constant/Mouse In CHOP | `uMouse.y` |
| LFO | `-1..1` | LFO CHOP | `uLfo` |
| Audio envelope | `0..1` | Analyze → Math → Lag | `uAudioGate` |
| Color | `0..1` RGBA | custom color parameter | `uColor` |

This is the visual-programming counterpart of API documentation. It answers: what enters this subsystem, in what form, and what does it mean?

## 20.10 Frame-rate behavior

Suppose the project renders at 60 frames per second. A new visual frame is requested approximately every:

```text
1 / 60 second ≈ 0.01667 seconds
```

At each frame:

1. dependency values are updated as needed;
2. uniforms are prepared;
3. the GLSL TOP renders its output;
4. the fragment shader runs across the output;
5. the texture becomes available downstream.

If the project drops to 30 FPS, `uTime` can still advance by real seconds. The animation may move farther between frames, but its nominal speed remains based on elapsed time.

This is why time-based motion is usually better than “add a fixed amount every frame” motion.

Frame-dependent approach:

```text
position += 0.01 each frame
```

At 60 FPS, that moves twice as fast as at 30 FPS.

Time-based approach:

```glsl
position = start + speed * uTime;
```

The intended speed is independent of frame count, within the limits of visible sampling and performance.

## 20.11 State: what this shader does and does not remember

The dunes shader is mostly **stateless**.

At a given moment, its output is determined by:

```text
pixel coordinate
current time
current controls
fixed formulas
```

It does not need the previous frame to calculate the current one.

This contrasts with a feedback system:

```text
previous texture → transformation → blend → next texture
```

A feedback system stores visual history. In TouchDesigner, this may use a Feedback TOP or a feedback-capable GLSL arrangement.

Max/Pd analogy:

```text
stateless arithmetic: output follows current inputs
stateful delay: output depends partly on stored earlier samples/messages
```

The terrain appears animated because `time` changes the formula, not because particles are stored and moved from frame to frame.

## 20.12 Add explicit parameter contracts to the shader

Comment each uniform with its expected range:

```glsl
uniform float uTime;       // seconds, normally >= 0
uniform float uLfo;        // expected -1..1
uniform vec2  uMouse;      // expected 0..1 in both components
uniform vec4  uColor;      // expected 0..1 RGBA
uniform float uAudioGate;  // expected 0..1
```

These comments do not enforce the ranges. They document the contract.

You can enforce or protect a range with:

```glsl
float audioGate = clamp(uAudioGate, 0.0, 1.0);
```

`clamp(x, minimum, maximum)` prevents values outside the chosen interval.

## 20.13 Build a bypass and comparison path

Create a Switch TOP after the shader with inputs such as:

```text
input 0: diagnostic coordinate shader
input 1: terrain field shader
input 2: final dunes shader
```

Or duplicate the GLSL TOP with different diagnostic DATs.

This creates visual checkpoints and avoids repeatedly replacing the only working shader.

A similar strategy in Max/Pd is to keep several branches and choose between them with `selector~`, `gate`, `switch~`, `spigot`, or a matrix router.

## 20.14 Recommended final subsystem layout

```text
/dunes_system
    dunes_pixel                 Text DAT
    dunes_glsl                  GLSL TOP
    out_dunes                   Null TOP

    mouse_controls              Constant CHOP
    null_mouse                  Null CHOP

    lfo_gate                    LFO CHOP
    null_lfo                    Null CHOP

    audio_in                    Audio Device In CHOP
    audio_level                 Analyze CHOP
    audio_fit                   Math CHOP
    audio_smooth                Lag CHOP
    null_audio_gate             Null CHOP

    timer_scene                 Timer CHOP, optional
    controls_documentation      Table DAT, optional
```

Operator names are part of the program. Descriptive naming reduces the amount of context you must hold mentally.

---

# 21. Debugging the Shader Systematically

Debugging means identifying the earliest point at which actual behavior differs from expected behavior. It is not random parameter adjustment.

## 21.1 The four main failure categories

1. **Source/compile failure**: the shader is not valid GLSL for the current context.
2. **Binding failure**: the shader compiles, but uniforms or inputs are missing or incorrect.
3. **mathematical/logical failure**: the code runs but computes the wrong values.
4. **performance failure**: the code is correct but too expensive for the target resolution/hardware.

Determine the category before changing the artistic logic.

## 21.2 Read the compiler message literally

A shader compiler often reports:

```text
line number
error category
unexpected token or type mismatch
```

Examples:

```text
undeclared identifier
```

means a name is not visible in the current scope or is misspelled.

```text
cannot convert from vec3 to float
```

means an expression yields three components where one scalar is required.

```text
no matching overloaded function
```

means the function name exists, but the provided argument types do not match an available form.

Do not begin by rewriting unrelated parts. Go to the reported line and inspect names, punctuation, and types.

## 21.3 Syntax versus semantics

**Syntax** concerns whether code follows grammatical rules.

Example syntax error:

```glsl
float x = 1.0
```

Missing semicolon.

**Semantics** concerns what valid code means.

Example semantic/logic problem:

```glsl
float gate = max(uLfo, 1.0);
```

This compiles, but the result can never be below `1.0`, which is probably not the intended gate.

## 21.4 Replace the shader with a constant color first

When nothing appears, use the smallest possible shader:

```glsl
layout(location = 0) out vec4 fragColor;

void main()
{
    fragColor = TDOutputSwizzle(vec4(1.0, 0.0, 0.0, 1.0));
}
```

If this does not produce red, the issue is not the terrain math. Investigate:

- pixel shader DAT assignment;
- GLSL TOP errors;
- output resolution;
- downstream visibility;
- viewer/display path;
- operator bypass/cook state.

## 21.5 Test one uniform at a time

Time:

```glsl
float v = fract(uTime * 0.2);
fragColor = TDOutputSwizzle(vec4(v, v, v, 1.0));
```

Mouse:

```glsl
fragColor = TDOutputSwizzle(vec4(uMouse.x, uMouse.y, 0.0, 1.0));
```

LFO:

```glsl
float v = 0.5 + 0.5 * uLfo;
fragColor = TDOutputSwizzle(vec4(v, v, v, 1.0));
```

Color:

```glsl
fragColor = TDOutputSwizzle(uColor);
```

Each test asks one question. A complex final image asks many questions at once.

## 21.6 Visualize scalar values

A scalar can be shown as grayscale:

```glsl
float v = someValue;
fragColor = TDOutputSwizzle(vec4(vec3(v), 1.0));
```

If the expected range is not `0..1`, map it.

Expected `-1..1`:

```glsl
float visible = 0.5 + 0.5 * v;
```

Expected `0..20`:

```glsl
float visible = v / 20.0;
```

Use `clamp` when over-range values would obscure the display:

```glsl
float visible = clamp(v, 0.0, 1.0);
```

## 21.7 Visualize vectors as colors

For a normalized direction `rd`, components are in approximately `-1..1`. Convert to `0..1`:

```glsl
vec3 visible = 0.5 + 0.5 * rd;
fragColor = TDOutputSwizzle(vec4(visible, 1.0));
```

The RGB channels encode X, Y, and Z. This is not an aesthetically meaningful color by default; it is a diagnostic representation of data.

## 21.8 Detect NaN and infinity symptoms

A division by zero, invalid square root, or unstable normalization can produce non-finite values.

Common sources:

```glsl
1.0 / 0.0
sqrt(-1.0)
normalize(vec3(0.0))
```

GPU behavior and resulting images can vary. Protect denominators:

```glsl
float safeDenominator = max(abs(x), 0.00001);
float result = y / safeDenominator;
```

Protect vector normalization when needed:

```glsl
float len = length(v);
vec3 safeDirection = (len > 0.00001) ? v / len : vec3(0.0, 0.0, 1.0);
```

The ternary operator:

```glsl
condition ? valueIfTrue : valueIfFalse
```

is a compact conditional expression.

## 21.9 Understand black output

Black may mean several different things:

- correct output is numerically zero;
- negative values were clamped by the image format/display;
- the gate is at its minimum;
- color channels are zero;
- coordinates place the camera outside useful geometry;
- a raymarch immediately terminates or never reaches useful values;
- a shader compile failure caused an error texture or no valid output;
- the output is hidden downstream.

Temporarily force a constant color to separate pipeline problems from math problems.

## 21.10 Understand white or clipped output

Shader calculations are not automatically limited to `0..1`. The dunes brightness can exceed `1.0`:

```glsl
float c = pow(...) * 1.8;
```

If the output texture/display path clamps values, high values become flat white or saturated color.

Visualize with deliberate exposure:

```glsl
float visible = c * 0.25;
```

or tone mapping:

```glsl
float visible = c / (1.0 + c);
```

The latter maps nonnegative values toward, but not above, 1.

## 21.11 Check uniform ranges in TouchDesigner

Open the CHOP viewer or middle-click the relevant operator and verify actual values.

Do not assume that a control is `0..1` because you intended it to be. It may be:

```text
0..127
-1..1
pixel coordinates
screen coordinates
an empty channel
NaN
```

Document and inspect ranges at every boundary.

## 21.12 Debug operator paths

An expression such as:

```python
op('null_lfo')[0]
```

is relative to the operator containing the expression.

If components move, the path may stop resolving. Stable strategies include:

- keep controls and GLSL TOP in the same Base COMP;
- reference a stable Null CHOP;
- use relative paths deliberately;
- avoid reaching through many parent levels unless necessary;
- inspect the parameter expression result.

A missing `op()` can produce `None`, leading to Python errors such as attempts to index a nonexistent object. In ordinary programming terms, the reference does not point to a valid operator.

## 21.13 Binary search through a shader

When a long shader breaks after editing:

1. preserve the last working version;
2. disable or replace approximately half of the new logic;
3. test;
4. determine which half contains the failure;
5. repeat.

This is analogous to finding a faulty patch-cord branch by bypassing sections of a Max/Pd patch.

## 21.14 Use staged files, not one continually overwritten file

Keep checkpoints such as:

```text
01_solid_red_touchdesigner.frag
02_uv_debug_touchdesigner.frag
03_time_test_touchdesigner.frag
04_terrain_debug_touchdesigner.frag
05_ray_direction_debug_touchdesigner.frag
06_step_count_debug_touchdesigner.frag
08_dunes_touchdesigner.frag
```

This repository includes those stages. They let you return to a known working layer.

## 21.15 Make a debugging order habitual

Use this order:

```text
1. Can the GLSL TOP output a constant color?
2. Are coordinates correct?
3. Does time change?
4. Do external uniforms show expected values?
5. Does the terrain function produce a useful field?
6. Are camera vectors valid?
7. Does marching produce variation?
8. Does shading map the result visibly?
9. Does grain behave independently?
10. Does final modulation/color behave?
```

This order follows dependencies. There is no reason to tune grain if the camera ray is invalid.

---

# 22. Performance, Resolution, and GPU Cost

## 22.1 Estimate the work

At `1920 × 1080`, the shader runs for roughly:

```text
2,073,600 fragments per frame
```

At 60 FPS:

```text
about 124 million fragment invocations per second
```

Each invocation may run up to 20 march iterations, so the theoretical upper bound is roughly:

```text
2,073,600 × 60 × 20
≈ 2.49 billion map evaluations per second
```

This is a simplified upper-bound estimate, not a direct measurement of GPU instructions. It demonstrates why a seemingly small loop matters when repeated for every pixel.

At vertical 4K, `2160 × 3840` contains:

```text
8,294,400 pixels
```

That is four times the pixel count of `1920 × 1080`. If other conditions remain equal, fragment workload can rise by approximately four times.

## 22.2 Resolution is an artistic and computational parameter

For development, use:

```text
640 × 360
960 × 540
1280 × 720
```

Then test the final performance resolution.

A lower-resolution shader can be scaled afterward with a Resolution TOP. This changes texture detail and grain character, so it is not visually identical, but it may be an acceptable intentional aesthetic.

## 22.3 Step count is a quality/cost control

```glsl
const int STEPS = 20;
```

Increasing `STEPS` allows more iterations and can reveal finer marching behavior, but costs more.

Test values such as:

```text
12
20
32
48
```

Do not assume more steps always produce a better image. This shader uses step count as shading, so changing the maximum also changes the visual language, not only accuracy.

## 22.4 Early exits save work

The marching loop exits when:

```glsl
if (h < 0.001) return float(i);
```

or:

```glsl
if (d > FAR) break;
```

Without these conditions, every fragment would perform every iteration.

This resembles a C++ loop that returns as soon as the answer is known.

## 22.5 Branches on a GPU

A CPU usually runs one instruction stream per core/thread with sophisticated branch prediction. A GPU executes groups of invocations together. When nearby invocations take different branches, the hardware may need to execute multiple paths for the group and mask results.

This does not mean “never use `if`.” It means:

- branches are normal and often necessary;
- coherent branches, where neighboring fragments make similar choices, are generally easier for the hardware;
- measure before rewriting clear code into obscure branchless formulas.

The early-exit branches in raymarching are central to the algorithm.

## 22.6 Avoid unnecessary repeated calculations

If a value is the same for all iterations, compute it outside the loop.

Less efficient pattern:

```glsl
for (...)
{
    float my = 1.0 - uMouse.y;
    ...
}
```

Better:

```glsl
float my = 1.0 - uMouse.y;
for (...)
{
    ...
}
```

A competent compiler may optimize some repetition, but clear expression of invariants helps both the reader and optimizer.

## 22.7 Precision and long-running time

A 32-bit floating-point value has limited precision. As its magnitude grows, the spacing between representable values grows.

For long-running installations, periodic components may use wrapped time:

```glsl
float localTime = mod(uTime, 1000.0);
```

For a repeating sine:

```glsl
float phase = mod(uTime, 6.28318530718);
float lfo = sin(phase);
```

Do not wrap time if the exact discontinuity would be visible in a nonperiodic formula. Wrap only at a period compatible with the motion or reset intentionally.

## 22.8 Texture format and dynamic range

An 8-bit normalized texture stores a limited range and precision. Floating-point TOP formats preserve values beyond `0..1` and finer gradations, at greater memory/bandwidth cost.

For this shader:

- an 8-bit output may be sufficient for display;
- a floating-point format is useful if later TOPs need HDR values or precise feedback;
- output clipping should be understood rather than accidental.

## 22.9 Profile the real network

Theoretical reasoning identifies likely costs. TouchDesigner’s performance tools identify actual bottlenecks.

Check:

- GLSL TOP cook time;
- project FPS;
- GPU memory use;
- resolution of intermediate TOPs;
- whether hidden branches continue cooking;
- downstream effects such as blur and feedback;
- output/window/display synchronization.

Optimization order:

```text
measure → identify largest cost → simplify that cost → measure again
```

Do not optimize based only on the length of the source code. A single expensive operation repeated millions of times can matter more than many simple lines.

---
# 23. Project-Based Exercises

The sequence below is designed for project work rather than abstract coverage of every feature in C++ or GLSL. Each project isolates one conceptual layer and produces something usable.

## 23.1 How to work through the projects

For every exercise:

1. Begin from the supplied checkpoint file.
2. Change one concept at a time.
3. Write down what you expect before running it.
4. Observe what actually happens.
5. Explain the difference in plain language.
6. Save a new checkpoint rather than overwriting the last working version.
7. Add a short comment describing the artistic behavior, not only the formula.

A useful project log entry is:

```text
Change:
Mapped kick envelope to terrain height from 0.5..3.0.

Expectation:
Louder kicks should produce taller ridges without changing camera position.

Result:
Height changed, but the camera entered the surface at maximum values.

Correction:
Reduced maximum height to 2.2 and raised camera Y by 0.4.
```

This develops programming judgment: prediction, test, diagnosis, revision.

## 23.2 Project 1: C++ value translator

Goal: understand values, variables, functions, and range mapping.

Write a command-line program that accepts or defines a MIDI value in `0..127`, normalizes it to `0..1`, and maps it to a terrain height range.

Core formula:

```cpp
float normalized = static_cast<float>(midiValue) / 127.0f;
float terrainHeight = 0.5f + normalized * (3.0f - 0.5f);
```

Questions to answer:

- Why is `midiValue` an integer?
- Why is the normalized value a floating-point number?
- What happens if integer division is used accidentally?
- What algebra maps one interval onto another?
- Which values should be clamped?

Repository starting point:

```text
examples/cpp/01_values.cpp
```

## 23.3 Project 2: C++ terrain sampler

Goal: understand functions, coordinates, trigonometry, and repeated evaluation.

Implement the terrain function in C++ and print values at several `(x, z)` positions.

```cpp
float terrain(float x, float z)
{
    return std::abs(
        std::sin(x * 1.7f + std::sin(z * 0.6f) * 1.5f)
        + 0.5f * std::sin(z * 2.3f + 11.0f)
        + 0.3f * std::sin((x + z) * 4.1f + 3.0f)
    ) * 0.4f;
}
```

This is nearly the same math as GLSL. The important difference is where and how often it runs.

Repository starting point:

```text
examples/cpp/02_terrain_function.cpp
```

## 23.4 Project 3: ASCII terrain field

Goal: connect a two-dimensional loop to image generation.

Write nested loops:

```cpp
for each row
    for each column
        convert column/row to coordinates
        evaluate terrain
        convert value to a text character
```

Possible character ramp:

```text
 .:-=+*#%@
```

Low values use characters near the left; high values use characters near the right.

This is conceptually close to a fragment shader:

```text
C++ nested loops explicitly visit cells
GLSL fragment processing implicitly invokes code across output fragments
```

Repository starting point:

```text
examples/cpp/03_ascii_field.cpp
```

## 23.5 Project 4: GLSL coordinate instrument

Goal: make coordinates visible and controllable.

Start with:

```glsl
vec2 uv01 = gl_FragCoord.xy / resolution;
fragColor = TDOutputSwizzle(vec4(uv01, 0.0, 1.0));
```

Then add:

- centered coordinates;
- aspect-ratio correction;
- zoom;
- rotation;
- mouse-controlled center;
- a visible grid made with `fract` and `step` or `smoothstep`.

Do not proceed until you can explain where `(0,0)` is and what range the visible coordinates occupy.

## 23.6 Project 5: Oscillation study

Goal: connect musical periodicity to visual periodicity.

Create separate bands showing:

```glsl
sin(uTime)
sin(uTime * 2.0)
abs(sin(uTime))
0.5 + 0.5 * sin(uTime)
step(0.0, sin(uTime))
```

Relate them to:

- bipolar oscillator;
- rectification;
- unipolar remapping;
- square-wave thresholding;
- frequency multiplication.

Max/Pd analogies:

```text
[cycle~]/[osc~]
[abs~]
[*~ 0.5] then [+~ 0.5]
[>~ 0]
```

This exercise makes shader modulation feel less foreign by connecting it to signal-processing structures you already use.

## 23.7 Project 6: Terrain field without camera

Goal: understand the terrain function before raymarching.

Use centered screen coordinates as `x` and `z`:

```glsl
float h = terrain(vec3(uv.x * scale, 0.0, uv.y * scale));
```

Display `h` as grayscale or red.

Add controls for:

- spatial scale;
- time motion;
- each sine-wave amplitude;
- each sine-wave frequency;
- final `abs` and gain.

Mute one term at a time to hear/see its contribution, much as you would mute oscillators or modulation branches in a synthesizer.

## 23.8 Project 7: Camera-ray visualizer

Goal: understand the virtual camera before scene intersection.

Build `ro`, `fwd`, `rgt`, `up`, and `rd`, but do not march.

Display:

```glsl
0.5 + 0.5 * rd
```

Then change:

- camera orbit angle;
- camera height;
- forward coefficient (`0.7` in the original);
- UV scale.

Write down how each changes field of view or orientation.

## 23.9 Project 8: March-step sculpture

Goal: build the supplied visual logic without grain or LFO.

Use:

```glsl
float steps = marchSteps(ro, rd);
float normalizedSteps = steps / float(STEPS);
```

Display only `normalizedSteps`.

Then test:

- `STEPS = 10, 20, 40`;
- smaller/larger hit epsilon;
- smaller/larger `FAR`;
- ground only;
- dome only;
- both combined.

Record which changes alter geometry, which alter marching behavior, and which alter only visualization.

## 23.10 Project 9: Grain as a separate signal

Goal: understand pseudorandom fields.

Display only:

```glsl
float grain = hash(...);
```

Then compare:

- static grain without time;
- frame-changing grain;
- slowly drifting grain;
- spatially larger grain by quantizing coordinates;
- grain multiplied with brightness;
- grain used as a threshold.

Threshold example:

```glsl
float particles = step(0.75, grain);
```

This still does not create stored particle objects. It creates a binary speckle mask. The distinction should now be visible and concrete.

## 23.11 Project 10: Audio-mapped dunes

Goal: design one coherent audiovisual relationship.

Use a kick envelope to control one parameter only at first.

Recommended first mapping:

```glsl
float amp = mix(0.5, 2.2, uKickEnvelope);
```

Do not simultaneously map the kick to brightness, frequency, camera, grain, and color. Multiple mappings can conceal cause and effect.

After the first mapping is stable, try a second independent sound feature:

```text
kick envelope      → terrain height
high-frequency RMS → grain amount
long LFO           → global brightness gate
```

This division assigns different formal roles to different sonic information.

## 23.12 Project 11: Performance controls

Goal: turn the study into an instrument.

Map physical controls to:

```text
Knob 1 → terrain height
Knob 2 → terrain frequency
Knob 3 → grain amount
Knob 4 → camera orbit
Fader  → brightness floor or master intensity
Button → reset Timer CHOP
Button → switch diagnostic/final output
```

Normalize and label every control. Add a table documenting raw MIDI range, normalized range, and artistic range.

## 23.13 Project 12: Red is not one color

Goal: study color as a vector rather than a label.

Compare:

```glsl
vec3(1.0, 0.0, 0.0)
vec3(1.0, 0.03, 0.01)
vec3(0.7, 0.0, 0.0)
vec3(1.0, 0.12, 0.02)
```

Then make intensity influence hue slightly:

```glsl
vec3 darkRed   = vec3(0.15, 0.0, 0.0);
vec3 brightRed = vec3(1.0, 0.08, 0.02);
vec3 color = mix(darkRed, brightRed, clamp(intensity, 0.0, 1.0));
```

This treats color as three related numerical dimensions.

## 23.14 Project 13: Replace visual flicker with structural change

Goal: move beyond brightness-only audio reaction.

Try mappings such as:

```text
sound envelope → terrain amplitude
spectral centroid → terrain spatial frequency
onset trigger → camera-angle impulse with decay
slow phrase envelope → dome radius
```

For every mapping, write one sentence explaining the perceptual relation.

## 23.15 Project 14: Build a version with actual particles

Goal: understand the difference established earlier.

In TouchDesigner, create a POP-based or point-based particle system with stored attributes:

```text
P or position
velocity
age/life
color
point scale
```

Then compare it directly with the grain shader.

Questions:

- Can one point be tracked between frames?
- Does the system contain persistent state?
- Can each point have a separate velocity?
- Is the image made from geometry/points or only fragment colors?
- Where is particle data stored?

This comparison turns the conceptual distinction into a practical one.

## 23.16 Suggested twelve-week sequence

| Week | Focus | Deliverable |
|---:|---|---|
| 1 | CPU, instructions, compilation | Annotated C++ hello/value program |
| 2 | Types, variables, functions, algebra | MIDI-to-parameter mapper |
| 3 | Loops, 2D fields, trig | ASCII terrain field |
| 4 | GPU and fragment model | Solid color + coordinate shaders |
| 5 | Time and periodic functions | Oscillation study |
| 6 | Terrain function | Flat terrain-field study |
| 7 | Vectors and camera basis | Ray-direction visualizer |
| 8 | Distance fields and marching | Step-count image |
| 9 | Grain and modulation | Reconstructed dunes shader |
| 10 | TouchDesigner controls | Manual control subsystem |
| 11 | Audio analysis and mapping | Audio-reactive version |
| 12 | Performance instrument | Documented, controller-mapped component |

This schedule is not a requirement. Its purpose is to keep concepts cumulative and project-centered.

## 23.17 What not to learn yet

You do not need to master all of the following before continuing:

- advanced C++ templates;
- manual memory allocation;
- complex object-oriented architecture;
- full OpenGL application setup;
- vertex-buffer management;
- every GLSL shader stage;
- physically based rendering;
- advanced GPU synchronization;
- compute shaders;
- Vulkan API programming.

Those topics become relevant for particular projects. Your immediate foundation is:

```text
values → functions → coordinates → vectors → per-fragment execution
→ fields → camera rays → marching → shading → host integration
```

---

# 24. Glossary

## Algorithm

A finite procedure for transforming inputs into outputs. The dunes shader’s marching loop is an algorithm: sample the field, test for a hit, advance, and repeat.

## Algebra

The use of symbols and operations to describe relationships among quantities. Range mapping and coordinate transformations are algebraic operations.

## ALU

Arithmetic Logic Unit. CPU/GPU circuitry that performs arithmetic and logical operations such as addition, subtraction, comparison, and bitwise logic.

## API

Application Programming Interface. A defined way for one software layer to use another. TouchDesigner’s GLSL environment and built-in uniforms are part of the interface it provides to shader code.

## Array

An ordered collection of same-type values stored under one name and indexed by number. Textures can be understood loosely as multidimensional arrays with specialized GPU access and filtering.

## Assembly language

A human-readable notation for processor instructions. An assembler translates assembly into machine-code bytes.

## Attribute

Data associated with a vertex, point, particle, or other element. In TouchDesigner POP work, position, velocity, color, and point scale may be attributes. Attributes differ from uniforms because they can vary per element.

## Binary

A numerical representation using two digits, 0 and 1. Machine code, text, images, and floating-point values are ultimately represented as bit patterns in memory.

## Bit

A binary digit. It has one of two states, represented abstractly as 0 or 1.

## Branch

A change in control flow based on a condition, commonly expressed with `if`, loops, or conditional operators.

## Byte

A group of eight bits on modern general-purpose systems. Memory sizes and addresses are commonly described in bytes.

## Camera basis

Three direction vectors describing a camera’s local coordinate axes: usually right, up, and forward.

## CHOP

Channel Operator in TouchDesigner. CHOPs store and transform channels of numeric samples. They are commonly used for control, audio, motion data, analysis, and parameter driving.

## Clamp

Restrict a value to an interval:

```glsl
clamp(x, minimum, maximum)
```

## Code

Human-authored symbolic instructions or descriptions used to build executable behavior. Source code is not identical to CPU machine code.

## Compiler

A program that translates source code into another representation, commonly object code, machine code, or an intermediate form. A GLSL compiler translates shader source for GPU execution through the graphics driver/toolchain.

## Component

A grouped subsystem. In TouchDesigner, COMPs contain operators and interface/state. In vector terminology, a component is also one scalar part of a vector, such as `.x` or `.r`.

## Constant

A value intended not to change within a defined context. In code, `const` communicates and may enforce that intent. A Constant CHOP is an operator that supplies user-defined channel values, though those parameters can still be changed.

## Control flow

The order in which statements execute, including sequential statements, conditionals, loops, function calls, and returns.

## Coordinate

A number or tuple locating a point within a chosen reference system. A pixel coordinate, UV coordinate, world coordinate, and camera coordinate are different representations with different origins and scales.

## CPU

Central Processing Unit. A general-purpose processor optimized for a wide range of sequential and moderately parallel tasks, operating-system work, application logic, and control flow.

## Cross product

A vector operation in three dimensions that produces a vector perpendicular to two input vectors. It is used in the shader to construct camera right/up directions.

## DAT

Data Operator in TouchDesigner. DATs hold text, tables, scripts, and other structured data. A Text DAT can store GLSL source.

## Dataflow

A programming model in which operations are arranged as a graph and values flow through connections. Max, Pd, and TouchDesigner all use dataflow interfaces, though their scheduling and data domains differ.

## Distance field

A function that assigns a number to each point in space based on distance or distance-like relation to a surface. A signed distance field uses sign to distinguish sides of a surface.

## Driver

Software that connects applications and operating systems to hardware. The graphics driver participates in compiling and executing GLSL for the GPU.

## Epsilon

A small threshold used when exact equality is impractical. The raymarcher treats `h < 0.001` as reaching a surface.

## Expression

A combination of literals, variables, function calls, and operators that produces a value.

```glsl
0.5 + 2.5 * my
```

is an expression.

## Field

A function assigning a value to every position in a domain. The terrain function defines a scalar field over spatial coordinates.

## Float

A floating-point number type used for approximate real-number computation. GLSL visual math relies heavily on floats.

## Fragment

A candidate output sample generated during rasterization. A fragment shader computes outputs for fragments; the term is often simplified to “pixel shader,” although fragments and stored pixels are not conceptually identical in every rendering situation.

## Fragment shader

A GPU program invoked for fragments to compute color and possibly other outputs.

## Frame

One complete image in a time sequence. Frame rate measures frames produced/displayed per second.

## Function

A named reusable computation with parameters and a return value or side effects.

## GPU

Graphics Processing Unit. A processor designed for high-throughput parallel work, particularly vector, matrix, texture, and graphics operations.

## Hash function, shader-style

A deterministic function used to transform an input into an irregular-looking pseudorandom value. The small sine/fract hash in the dunes shader is inexpensive but not cryptographically random.

## Heap

A region of memory used for dynamically allocated data in ordinary CPU programs. Beginner GLSL fragment code generally does not expose manual heap allocation.

## Instruction

A machine-level operation encoded in a processor’s instruction set, such as loading data, adding values, comparing values, or jumping to another instruction address.

## Integer

A whole-number type without a fractional component. Loop counters and discrete indices commonly use integers.

## Invocation

One execution instance of a shader stage. A fragment shader has many invocations, typically one for each fragment being processed.

## Linker

A build tool that combines object files and libraries, resolves references among them, and creates an executable or library.

## Literal

A value written directly in source code, such as `20`, `0.5`, or `vec3(1.0, 0.0, 0.0)`.

## LFO

Low-Frequency Oscillator. A periodic signal used for modulation rather than direct audible pitch, though the boundary depends on frequency and context.

## Machine code

Processor instruction bytes in the encoding understood by a particular instruction-set architecture. Machine code is binary data; assembly is a readable notation for it.

## Map function

In this guide, `map(vec3 p)` is the user-defined function that evaluates the scene field at a 3D point. This is unrelated to the broader programming operation sometimes called map, which applies a function across a collection.

## Memory address

A numerical identifier for a location in memory. CPU instructions use addresses, registers, and addressing modes to locate data.

## Normalization, range

Converting a value from its original range into a standard range, commonly `0..1`.

## Normalize, vector

Scale a nonzero vector so its length becomes 1 while preserving direction:

```glsl
normalize(v)
```

## Object file

Compiler output containing machine code and metadata that is not yet a final executable. A linker combines object files and libraries.

## Operator

A symbol or construct that performs an operation, such as `+`, `*`, `<`, or assignment. In TouchDesigner, “operator” also means a network node.

## Parallelism

Performing multiple operations concurrently. GPUs exploit large-scale data parallelism by running similar shader work over many elements/fragments.

## Parameter

In a function declaration, a named input placeholder. In TouchDesigner, a parameter is also a configurable field on an operator.

## Pd

Pure Data, a dataflow programming environment for audio, control, media, and interactive systems.

## Pixel

A stored/displayed picture element in a raster image. In casual shader discussion, “the fragment shader runs once per pixel” is useful shorthand, but the precise graphics pipeline operates on fragments that write to image samples/texels.

## Pointer

A value that refers to a memory address in C/C++. Pointers support indirect access to data. GLSL intentionally exposes a different, more constrained memory model and does not use ordinary C++ pointer syntax in fragment shaders.

## Precision

The amount of numerical detail a representation can maintain. Floating-point precision is finite, so calculations are approximate.

## Pseudorandom

Deterministically generated values that appear irregular. The same inputs reproduce the same outputs.

## Rasterization

The graphics-pipeline process that converts geometric primitives into fragments over a raster grid. A full-screen primitive is commonly rasterized so a fragment shader can generate/process an image.

## Ray

A half-line beginning at an origin and extending in a direction:

```text
point(distance) = origin + direction × distance
```

## Raymarching

An iterative method that advances along a ray using values from a scene field until a surface threshold, maximum distance, or iteration limit is reached.

## Register

Small, fast storage inside a processor used for active operands, addresses, and intermediate values.

## Resolution

The dimensions of a raster image, usually width × height. Resolution directly affects the number of fragment invocations needed for a full-screen shader.

## Return value

The value produced by a function and sent back to its caller.

## Scalar

A single numerical value. A `float` is a scalar; a `vec3` contains three scalar components.

## Scope

The region of source code in which a name is visible and valid.

## Shader

A program executed by a graphics or compute pipeline stage on the GPU. This guide focuses on fragment shaders.

## Signed distance field (SDF)

A field whose magnitude gives distance to a surface and whose sign distinguishes sides of the surface, under the mathematical conditions of a proper SDF. Many creative raymarchers use approximate or distance-like fields rather than exact SDFs.

## Stack

A memory region and execution structure used for function calls, local variables, and return information in ordinary CPU programs. GPU implementations also manage per-invocation local state, but their hardware/compiler model should not be assumed identical to a CPU process stack.

## State

Information retained across operations or time. A feedback texture has state because the next frame depends on the previous frame. The supplied dunes formula is mostly stateless because it recomputes from current coordinates/time/controls.

## Statement

A complete executable unit in source code, often ending with a semicolon in C++/GLSL.

## Swizzle

Selection/reordering of vector components:

```glsl
color.rgb
resolution.zw
v.yxz
```

## Texel

One element of a texture. It is analogous to a pixel in a stored texture, though “texel” emphasizes texture data rather than screen display.

## Texture

An image-like data resource stored for GPU access. Textures may contain color, positions, velocities, masks, depth, or arbitrary numerical data.

## Thread

An execution sequence scheduled by a CPU or GPU system. GPU terminology varies by vendor/API; shader invocation is the safest high-level term for one logical shader execution.

## Time complexity

A description of how computation grows with input size or iteration count. For this shader, work grows with output pixel count and up to the chosen march-step count.

## TOP

Texture Operator in TouchDesigner. TOPs generate, transform, combine, and output texture/image data, commonly on the GPU.

## Trigonometry

The mathematics of angles and periodic relationships. `sin` and `cos` generate periodic values and circular/orbital coordinates.

## Type

A classification that determines a value’s representation and valid operations, such as `int`, `float`, `vec2`, or `vec3`.

## Uniform

A shader variable supplied externally and shared across invocations for a render operation. It is suitable for time, controls, color, and global parameters.

## UV coordinates

Two-dimensional coordinates commonly used to address images or surfaces. They are often normalized to `0..1`, but shader authors may recenter or rescale them.

## Variable

A named storage location or symbolic value whose contents may change.

## Vector

An ordered group of numbers that can represent direction, position, color, or arbitrary related values. In GLSL: `vec2`, `vec3`, and `vec4`.

## Vertex shader

A shader stage that processes vertices. Even a full-screen fragment operation usually has some vertex-stage mechanism that provides a primitive for rasterization, though TouchDesigner supplies much of this setup for a GLSL TOP.

## World space

A coordinate system used to place objects and cameras within a shared virtual scene.

---

# 25. References and Learning Resources

The resources below are selected to support this guide’s specific path: computing foundations, C++ translation, GLSL, raymarching, TouchDesigner, and dataflow analogies.

## 25.1 C++ and CPU foundations

- C++ translation phases, cppreference: <https://en.cppreference.com/w/cpp/language/translation_phases>
- Microsoft C++ build process overview: <https://learn.microsoft.com/en-us/cpp/build/reference/c-cpp-building-reference>
- Microsoft compiler and linker overview: <https://learn.microsoft.com/en-us/cpp/build/reference/compiler-options>
- Intel software developer manuals: <https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html>
- Compiler Explorer, useful for comparing C++ with generated assembly: <https://godbolt.org/>

Compiler Explorer is especially useful for the question “what machine-oriented instructions might this C++ produce?” Enter a small function, choose a compiler and optimization level, and compare the source with generated assembly. Remember that assembly varies by processor architecture, compiler, options, and context.

## 25.2 GLSL and graphics foundations

- Khronos OpenGL Shading Language specification: <https://registry.khronos.org/OpenGL/specs/gl/GLSLangSpec.4.60.pdf>
- Khronos OpenGL reference pages: <https://registry.khronos.org/OpenGL-Refpages/gl4/>
- The Book of Shaders: <https://thebookofshaders.com/>
- The Book of Shaders examples: <https://thebookofshaders.com/examples/>
- LearnOpenGL shader introduction: <https://learnopengl.com/Getting-started/Shaders>

The GLSL specification is authoritative but not intended as a first tutorial. Use it to confirm exact language behavior after gaining a practical model from smaller examples.

## 25.3 Raymarching and distance fields

- Jamie Wong, Ray Marching and Signed Distance Functions: <https://jamie-wong.com/2016/07/15/ray-marching-signed-distance-functions/>
- Inigo Quilez, distance functions: <https://iquilezles.org/articles/distfunctions/>
- Inigo Quilez, useful shader articles: <https://iquilezles.org/articles/>
- Shadertoy: <https://www.shadertoy.com/>

When studying Shadertoy code, identify the host-specific inputs first. Shadertoy commonly uses names such as `iTime`, `iResolution`, `iMouse`, and `fragCoord`. These must be mapped to TouchDesigner equivalents rather than copied without adaptation.

## 25.4 TouchDesigner GLSL resources

- Derivative GLSL TOP documentation: <https://docs.derivative.ca/GLSL_TOP>
- Derivative GLSL category/documentation: <https://docs.derivative.ca/Category:GLSL>
- Derivative write-a-GLSL-TOP guide: <https://docs.derivative.ca/Write_a_GLSL_TOP>
- Derivative built-in uniforms: <https://docs.derivative.ca/Built-in_Uniforms>
- Derivative Mouse In CHOP documentation: <https://docs.derivative.ca/Mouse_In_CHOP>
- Derivative Timer CHOP documentation: <https://docs.derivative.ca/Timer_CHOP>
- Derivative Absolute Time documentation: <https://docs.derivative.ca/AbsTime_Class>

TouchDesigner evolves. When syntax or parameter names differ from this guide, prefer the documentation matching your installed build and inspect the GLSL TOP’s generated errors/info.

## 25.5 Max and Pure Data references

- Cycling ’74 Max message documentation: <https://docs.cycling74.com/max8/vignettes/messages>
- Cycling ’74 Gen overview: <https://docs.cycling74.com/userguide/gen_index/>
- Pure Data documentation: <https://msp.ucsd.edu/Pd_documentation/>

Gen is a particularly useful conceptual bridge because a graph of small operations can be compiled into a lower-level processing unit. It demonstrates that visual patching and textual code are not opposites; both can describe operations that a compiler/runtime schedules and executes.

## 25.6 Recommended order of external study

1. Work through the first coordinate and shape chapters of The Book of Shaders.
2. Rebuild each example inside TouchDesigner rather than only in a browser.
3. Use this repository’s staged files to reconstruct the dunes shader.
4. Read the Jamie Wong raymarching article after the camera-ray exercise.
5. Consult the GLSL specification only for exact questions about types, built-ins, and language rules.
6. Use Compiler Explorer with the tiny C++ examples to connect source code to assembly.
7. Return to TouchDesigner’s built-in-uniform documentation while building reusable components.

## 25.7 Repository file map

```text
glsl-touchdesigner-foundations/
│
├── README.md
│
├── examples/
│   ├── cpp/
│   │   ├── 01_values.cpp
│   │   ├── 02_terrain_function.cpp
│   │   └── 03_ascii_field.cpp
│   │
│   └── glsl/
│       ├── 01_solid_red_touchdesigner.frag
│       ├── 02_uv_debug_touchdesigner.frag
│       ├── 03_time_test_touchdesigner.frag
│       ├── 04_terrain_debug_touchdesigner.frag
│       ├── 05_ray_direction_debug_touchdesigner.frag
│       ├── 06_step_count_debug_touchdesigner.frag
│       ├── 07_dunes_webgl_original.frag
│       └── 08_dunes_touchdesigner.frag
│
└── touchdesigner/
    ├── BUILD_CHECKLIST.md
    └── UNIFORM_MAP.md
```

## 25.8 Final working mental model

When you open the final project, understand it in this order:

```text
1. The computer stores source text as encoded bytes.
2. A compiler translates the text into an executable GPU program.
3. TouchDesigner schedules the GLSL TOP as part of its dependency graph.
4. CPU-side controls produce current values.
5. TouchDesigner uploads those values as uniforms.
6. A full-screen graphics operation creates fragments over the output texture.
7. Each fragment invocation receives its coordinate and shared uniforms.
8. The shader constructs a virtual camera ray for that coordinate.
9. The raymarcher repeatedly evaluates a mathematical scene field.
10. The number of steps becomes an image intensity.
11. Grain and modulation transform that intensity.
12. RGB multiplication gives the intensity a red color.
13. The GLSL TOP writes the result into a GPU texture.
14. Downstream TOPs display, process, route, or record that texture.
```

That chain is the foundation. As projects become more complex, each new technique modifies or adds one layer: textures add input data, feedback adds state, particles add persistent per-element data, vertex shaders alter geometry, and compute shaders enable more general GPU processing.
