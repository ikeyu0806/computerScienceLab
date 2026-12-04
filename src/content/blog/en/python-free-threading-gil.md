---
title: 'Free-threaded Python (no-GIL): how the GIL works and when to use it'
description: Free-threaded CPython disables the GIL so threads can use multiple cores. Based on PEP 703 and PEP 779, we cover the GIL's role, how it works, the costs, and threads vs multiprocessing vs asyncio.
category: systems
tags: [languages]
publishedAt: 2026-12-04
---

# Free-threaded Python (no-GIL): how the GIL works and when to use it

**Free-threaded CPython is a build with the Global Interpreter Lock (GIL) disabled, so several threads can execute Python code at the same time.** It was added as experimental in Python 3.13, and in 3.14 PEP 779 made it an officially supported, but still optional, build.

This article explains what the GIL protected, why threads did not speed up CPU-bound Python, how the free-threaded build works, what it costs, and how to choose between threads, multiprocessing and asyncio. The primary sources are [PEP 703](https://peps.python.org/pep-0703/), [PEP 779](https://peps.python.org/pep-0779/), the official [free-threading HOWTO](https://docs.python.org/3/howto/free-threading-python.html) and [What's New in Python 3.14](https://docs.python.org/3/whatsnew/3.14.html).

## What the GIL is and why it existed

PEP 703 describes the GIL as preventing multiple threads from running Python code at once, which limits efficient use of multi-core CPUs. It also notes that the GIL has protected interpreter state, such as reference counts and container internals, from corruption by concurrent access.

CPython keeps a reference count on every object and frees it when the count reaches zero. If several threads update a count with non-atomic operations at the same time, increments and decrements can overwrite each other, leading to leaks or double frees. If only one thread may run inside the interpreter at a time, neither the counts nor the internals of `list` and `dict` need individual locks. C extensions were also easy to write, since they could assume nobody else was running while they held the GIL. That simplicity is my own summary, but it is why the GIL stayed for so long.

## Concurrency vs parallelism, and why threads did not help

- **Concurrency**: making progress on several tasks over overlapping periods of time. It works on a single core.
- **Parallelism**: actually executing several tasks at the same instant. It needs multiple cores.

Threads in a GIL build are concurrent, but Python code does not run in parallel. While a thread waits on network or file I/O the GIL is released, so threads help I/O-heavy programs. For CPU-bound pure Python, such as number crunching, adding threads does not help because only one runs at a time. The usual answer was `multiprocessing`. PEP 703's motivation is largely the overhead and complexity of such workarounds.

## How free-threading works

Without the GIL, everything it protected needs another mechanism. The main design points from PEP 703:

| Problem | PEP 703's approach |
| --- | --- |
| Reference count updates | **Biased reference counting**: each object has an owner thread that updates a local count without atomic operations; other threads update a shared count atomically |
| Widely shared objects | **Immortal objects** (`None`, `True`/`False`, small ints, interned strings and so on) make count operations no-ops; **deferred reference counting** is used for frequently shared objects such as functions and code objects |
| Memory allocation | The thread-safe **mimalloc** replaces pymalloc |
| Consistency of `list` / `dict` / `set` | A lightweight per-object lock; some reads (such as `list[idx]`) avoid locking |
| Cycle garbage collection | Threads are paused (stop the world) during collection so counts are stable; the collector is non-generational |

At the C API level, the build defines `Py_GIL_DISABLED` and the ABI tag gets a `t` suffix. These builds are not ABI-compatible with normal ones, so C extensions must be rebuilt.

## The costs: single-thread speed and C extension compatibility

- **Single-thread performance**: PEP 703's original measurements showed about 5-8% overhead on pyperformance, mostly from biased reference counting and then per-object locking. What's New in 3.14 says the specializing adaptive interpreter (PEP 659) is now enabled in free-threaded mode and that the single-thread penalty is **roughly 5-10%**, depending on platform and compiler. The HOWTO gives an average from about 1% (macOS aarch64) to about 8% (x86-64 Linux). Numbers depend on the workload, so measure your own.
- **Memory**: per the HOWTO, non-GC objects have a larger header (`None` is 32 bytes instead of 16 on AMD64), all interned strings become immortal, and some memory is freed later than in the GIL build.
- **C extensions**: importing an extension that is not marked free-threading-safe re-enables the GIL and prints a warning. Package status is tracked at [py-free-threading](https://py-free-threading.github.io/tracking/), which the HOWTO links to.
- **Thread safety**: built-in types have internal locks, but the HOWTO recommends using `threading.Lock` or other primitives. Sharing one iterator across threads can produce duplicate or missing elements.

## Trying it

The python.org macOS and Windows installers can optionally install the free-threaded build (3.13 and later), per the HOWTO. The executable name varies; names like `python3.14t`, with the ABI tag's `t`, are common, but the HOWTO does not state this name, so check your own install.

```python
import sys
import sysconfig

# Build type (True on a free-threaded build)
print(sysconfig.get_config_var("Py_GIL_DISABLED") == 1)
# Whether the GIL is actually active in this process
print(sys._is_gil_enabled())
```

You can control the GIL at runtime with the `PYTHON_GIL=1` environment variable (enable it) or the `-X gil` option.

Here is a simple CPU-bound comparison using threads.

```python
import sys
import time
from concurrent.futures import ThreadPoolExecutor

def burn(n: int) -> int:
    total = 0
    for i in range(n):
        total += i * i % 7
    return total

def run(workers: int, n: int = 5_000_000) -> float:
    start = time.perf_counter()
    with ThreadPoolExecutor(max_workers=workers) as pool:
        list(pool.map(burn, [n] * 4))  # four identical jobs
    return time.perf_counter() - start

print("GIL enabled:", sys._is_gil_enabled())
for w in (1, 4):
    print(f"workers={w}: {run(w):.2f}s")
```

The expected pattern (I give no numbers, since they depend on the machine) is this. With the GIL enabled, `workers=4` takes about as long as `workers=1`. On a free-threaded build with enough free cores, `workers=4` should be faster. Note that a single thread may run somewhat slower on the free-threaded build.

## Choosing between them

| Tool | Good for | Watch out for |
| --- | --- | --- |
| `asyncio` | Lots of I/O waiting (network, sockets) | Long CPU work blocks the event loop |
| Threads (GIL build) | Concurrent I/O, blocking APIs | CPU-bound work does not speed up |
| Threads (free-threaded) | CPU-bound work on shared memory | You must prevent races yourself; check extension support |
| `multiprocessing` | CPU-bound work where process isolation is fine | Serialization and startup costs |

Python 3.14 also adds `concurrent.interpreters` for multiple interpreters. What's New says it gives true multi-core parallelism but lists limits: startup is not yet optimized, there are few ways to share objects, and many extension modules are not compatible.

## Status as of December 2026

- The Steering Council accepted PEP 779 on 16 June 2025. In 3.14 the free-threaded build stopped being experimental and entered phase II (officially supported, still optional). Python 3.14 was released on 7 October 2025.
- Phase III (free-threading as the default or only build) is undecided. The 3.14 What's New calls it a decision for the future, and PEP 779 leaves it to a future PEP.
- According to the [python.org downloads page](https://www.python.org/downloads/), Python 3.15 was released on 9 October 2026. The 3.15 What's New I read mentions a stable ABI for free-threaded builds (`abi3t`, PEP 803) and that official macOS binaries now install free-threading support by default. I found no move to phase III in the parts I read, though I did not read that long page in full.

## Summary

- The GIL was a simple way to protect interpreter internals such as reference counts, but it blocked parallel CPU-bound execution.
- The free-threaded build keeps things consistent without it using biased reference counting, immortal objects, mimalloc and per-object locks.
- It is officially supported but optional since 3.14, with costs in single-thread speed, memory and C extension compatibility.
- Use asyncio or threads for I/O; for CPU work, choose free-threaded threads or multiprocessing depending on your constraints.

## References

- [PEP 703: Making the Global Interpreter Lock Optional in CPython](https://peps.python.org/pep-0703/)
- [PEP 779: Criteria for supported status for free-threaded Python](https://peps.python.org/pep-0779/)
- [Python support for free threading (HOWTO)](https://docs.python.org/3/howto/free-threading-python.html)
- [What's New In Python 3.14](https://docs.python.org/3/whatsnew/3.14.html)
- [What's New In Python 3.15](https://docs.python.org/3.15/whatsnew/3.15.html)
- [Download Python](https://www.python.org/downloads/)
